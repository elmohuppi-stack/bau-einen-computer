import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { describeParts } from './engine/compile';
import type { Circuit, Library } from './engine/types';
import { startCircuit } from './levels/builder';
import { CHAPTERS, LEVELS, levelById } from './levels/levels';
import { withLoans } from './levels/loan';
import { applySolved, defFromCircuit, markRestarted, markSolutionLoaded } from './levels/progress';
import { emptySave, exportSave, importSave, loadBackup, loadSave, writeSave, type SaveState } from './storage/db';
import { Toolbox } from './ui/Toolbox';
import { Workspace } from './ui/Workspace';

type Screen = { kind: 'map' } | { kind: 'level'; id: string } | { kind: 'sandbox' };

export function App() {
  const [save, setSave] = useState<SaveState | null>(null);
  const [screen, setScreen] = useState<Screen>({ kind: 'map' });
  const [loadNotice, setLoadNotice] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  /** Unlesbarer Spielstand, der als Datei gerettet werden kann. */
  const [backup, setBackup] = useState<unknown>(undefined);
  const [toolboxOpen, setToolboxOpen] = useState(false);
  const saveRef = useRef<SaveState | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const result = await loadSave();
      const unreadable = result.unreadable ?? (await loadBackup());
      if (!alive) return;
      setBackup(unreadable);
      saveRef.current = result.state;
      setSave(result.state);
      setLoadNotice(result.warnings.length ? result.warnings.join(' ') : null);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const persist = useCallback(async (state: SaveState) => {
    const ok = await writeSave(state);
    setSaveNotice(ok ? null : 'Der Spielstand konnte nicht gespeichert werden. Bitte exportiere ihn als Datei.');
  }, []);

  // Spielstand verzögert speichern
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!save) return;
    saveRef.current = save;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void persist(save), 400);
    return () => window.clearTimeout(timer.current);
  }, [save, persist]);

  // Beim Verlassen/Verstecken sofort spiegeln (localStorage synchron, IndexedDB best effort).
  useEffect(() => {
    const flush = () => {
      const state = saveRef.current;
      if (state) void writeSave(state);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const lib: Library = useMemo(() => withLoans(save?.library), [save?.library]);

  const persistLevel = useCallback(
    (id: string) => (c: Circuit) => setSave((s) => (s ? { ...s, drafts: { ...s.drafts, [id]: c } } : s)),
    [],
  );
  const levelPersist = useMemo(
    () => (screen.kind === 'level' ? persistLevel(screen.id) : () => {}),
    [screen, persistLevel],
  );
  const sandboxPersist = useCallback((c: Circuit) => setSave((s) => (s ? { ...s, sandbox: c } : s)), []);

  const fileInput = useRef<HTMLInputElement>(null);

  if (!save) return <div className="loading">Lade Werkstatt …</div>;

  const notice = saveNotice ?? loadNotice;
  const noticeBar = notice ? (
    <div className="app-notice" role="status" aria-live="polite">
      <span>{notice}</span>
      <span className="app-notice-actions">
        <button className="ghost small" onClick={() => exportSave(save)}>
          Exportieren
        </button>
        <button
          className="ghost small"
          onClick={() => {
            setSaveNotice(null);
            setLoadNotice(null);
          }}
        >
          OK
        </button>
      </span>
    </div>
  ) : null;

  if (screen.kind === 'level') {
    const level = levelById(screen.id)!;
    const idx = LEVELS.indexOf(level);
    const next = LEVELS[idx + 1];
    return (
      <>
        {noticeBar}
        <Workspace
          key={level.id}
          lib={lib}
          level={level}
          initial={save.drafts[level.id] ?? level.start ?? startCircuit(level)}
          completed={save.completed.includes(level.id)}
          assisted={save.assisted.includes(level.id)}
          solutionLoaded={save.solutionLoaded.includes(level.id)}
          onSolutionLoaded={() => setSave((s) => s && markSolutionLoaded(s, level.id))}
          onRestart={() => setSave((s) => s && markRestarted(s, level.id))}
          nextLevel={next}
          onPersist={levelPersist}
          onSolved={(c, independent) =>
            setSave((s) => s && applySolved(s, level, c, independent, withLoans(s.library)))
          }
          prediction={save.predictions[level.id]}
          onPredict={(choice) => setSave((s) => s && { ...s, predictions: { ...s.predictions, [level.id]: choice } })}
          onBack={() => setScreen({ kind: 'map' })}
          onNext={() => next && setScreen({ kind: 'level', id: next.id })}
        />
      </>
    );
  }

  if (screen.kind === 'sandbox') {
    return (
      <>
        {noticeBar}
        <Workspace
          key="sandbox"
          lib={lib}
          initial={save.sandbox ?? { nodes: [], wires: [] }}
          completed={false}
          onPersist={sandboxPersist}
          onSolved={() => {}}
          onSaveComponent={(name, c) => {
            if (!name) return 'Bitte einen Namen angeben.';
            const id = `U_${name.toUpperCase().replace(/[^A-Z0-9]+/g, '_')}`;
            if (id === 'U_') return 'Bitte einen Namen mit Buchstaben oder Zahlen angeben.';
            if (save.library[id]) return 'Diesen Namen gibt es schon. Wähle einen anderen.';
            if (JSON.stringify(c).includes(`"type":"${id}"`)) return 'Ein Baustein kann sich nicht selbst enthalten.';
            setSave((s) => (s ? { ...s, library: { ...s.library, [id]: defFromCircuit(id, name, c) } } : s));
            return null;
          }}
          onBack={() => setScreen({ kind: 'map' })}
        />
      </>
    );
  }

  const built = Object.values(save.library);
  const doneCount = LEVELS.filter((l) => save.completed.includes(l.id)).length;
  const producers = LEVELS.filter((l) => l.produces);
  /** Bausteine, deren Aufgabe nur mit Musterlösung bestanden wurde. */
  const fromSolution = new Set(producers.filter((l) => save.assisted.includes(l.id)).map((l) => l.produces!.id));
  const selfBuilt = built.filter((d) => !fromSolution.has(d.id));
  const loanedLevels = producers.filter((l) => lib[l.produces!.id]?.loaned);
  /** Den Namen eines Rätselbausteins verrät erst das gelöste Rätsel. */
  const partName = (id: string) => {
    const source = producers.find((l) => l.produces!.id === id);
    return source?.hideExpected && !save.completed.includes(source.id) ? 'Geheimer Baustein' : (lib[id]?.name ?? id);
  };

  return (
    <>
      {noticeBar}
      <div className="overview">
        <header className="hero">
          <div>
            <h1>Logic Factory</h1>
            <p className="tagline">Vom einzelnen Bit zum eigenen Computer. Vom Schalter zum Programm.</p>
            <p className="tagline legal-links">
              <a href="../../index.html">← Science &amp; Fun</a> · <a href="../../datenschutz.html">Datenschutz</a>
            </p>
          </div>
          <div className="progress">
            <span className="big">{doneCount}</span>
            <span className="muted">
              / {LEVELS.length} Aufgaben gelöst
              <br />
              {producers.filter((l) => save.library[l.produces!.id] && !save.assisted.includes(l.id)).length} von{' '}
              {producers.length} Bausteinen selbst gebaut
            </span>
          </div>
        </header>

        <div className="overview-grid">
          <main className="path">
            <p className="muted path-hint">
              Die Reihenfolge ist nur eine Empfehlung: Du kannst jede Aufgabe jederzeit machen. Bausteine, die du noch
              nicht selbst gebaut hast, bekommst du dort geliehen.
            </p>
            {CHAPTERS.map((ch, ci) => {
              const levels = LEVELS.filter((l) => l.chapter === ch.id);
              return (
                <section key={ch.id} className={`chapter ${ch.comingSoon ? 'soon' : ''}`}>
                  <div className="chapter-head">
                    <span className="chapter-no">{ci + 1}</span>
                    <div>
                      <h2>{ch.title}</h2>
                      <p className="muted">
                        {ch.subtitle}
                        {ch.comingSoon ? ' · in Vorbereitung' : ''}
                      </p>
                    </div>
                  </div>
                  {levels.length > 0 && (
                    <div className="level-cards">
                      {levels.map((l) => {
                        const done = save.completed.includes(l.id);
                        const borrowed = l.palette.filter((id) => lib[id]?.loaned).map(partName);
                        return (
                          <button
                            key={l.id}
                            className={`level-card ${done ? 'done' : 'open'}`}
                            onClick={() => setScreen({ kind: 'level', id: l.id })}
                          >
                            <span className="lv-status">{done ? '✓' : '▶'}</span>
                            <span className="lv-title">{l.title}</span>
                            {l.tag && (
                              <span className="lv-tag">
                                {l.tag}
                                {l.optional ? ' · Zusatz' : ''}
                              </span>
                            )}
                            {!l.tag && l.optional && <span className="lv-tag">Zusatz</span>}
                            {done && save.assisted.includes(l.id) && (
                              <span className="lv-tag assisted">mit Lösung</span>
                            )}
                            {l.produces && (!l.hideExpected || done) && (
                              <span className="lv-produces">
                                → {l.produces.name}
                                {done && !save.assisted.includes(l.id) ? ' (selbst gebaut)' : ''}
                              </span>
                            )}
                            {borrowed.length > 0 && <span className="lv-loaned">geliehen: {borrowed.join(', ')}</span>}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </main>

          <aside className="sidebar">
            <div className="card">
              <h3>Freie Werkstatt</h3>
              <p className="muted small">
                Baue eigene Schaltungen mit den Grundbausteinen und deinen selbst gebauten Bausteinen und speichere sie
                als neue Bausteine.
              </p>
              <button className="primary wide" onClick={() => setScreen({ kind: 'sandbox' })}>
                Werkstatt öffnen
              </button>
            </div>
            <div className="card">
              <h3>Werkzeugkasten</h3>
              <p className="muted small">Methoden zum Nachdenken und Fehlersuchen.</p>
              <button className="wide" onClick={() => setToolboxOpen(true)}>
                Werkzeugkasten öffnen
              </button>
            </div>
            {toolboxOpen && <Toolbox onClose={() => setToolboxOpen(false)} />}
            <div className="card">
              <h3>Deine Bibliothek</h3>
              <ul className="library">
                <li>
                  <b>NAND</b> <span className="muted small">Grundbaustein (aus Relais)</span>
                </li>
              </ul>
              <h4>Selbst gebaut</h4>
              <ul className="library">
                {selfBuilt.map((d) => (
                  <li key={d.id}>
                    <b>{d.name}</b>{' '}
                    <span className="muted small">{describeParts(d.id, lib).replace(' NAND-Gattern', ' × NAND')}</span>
                  </li>
                ))}
              </ul>
              {selfBuilt.length === 0 && (
                <p className="muted small">Gelöste Aufgaben mit eigenem Baustein landen hier.</p>
              )}
              {built.length > selfBuilt.length && (
                <>
                  <h4>Aus der Musterlösung</h4>
                  <p className="muted small">
                    {built
                      .filter((d) => fromSolution.has(d.id))
                      .map((d) => d.name)
                      .join(', ')}
                  </p>
                </>
              )}
              {loanedLevels.length > 0 && (
                <>
                  <h4>Noch geliehen</h4>
                  <p className="muted small">{loanedLevels.map((l) => partName(l.produces!.id)).join(', ')}</p>
                </>
              )}
            </div>
            <div className="card">
              <h3>Sicherung</h3>
              <p className="muted small">
                Dein Fortschritt liegt nur in diesem Browser. Sichere ihn als Datei, bevor du Browserdaten löschst oder
                das Gerät wechselst.
              </p>
              <div className="row-buttons">
                <button onClick={() => exportSave(save)}>Exportieren</button>
                <button onClick={() => fileInput.current?.click()}>Importieren</button>
              </div>
              {backup !== undefined && (
                <>
                  <p className="muted small">
                    Es gibt einen gesicherten Spielstand, den diese Version nicht lesen kann. Du kannst ihn als Datei
                    aufheben.
                  </p>
                  <button className="wide" onClick={() => exportSave(backup)}>
                    Gesicherten Spielstand herunterladen
                  </button>
                </>
              )}
              <input
                ref={fileInput}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  const imported = await importSave(file);
                  if (!imported) {
                    window.alert('Diese Datei ist kein gültiger Spielstand.');
                  } else if (window.confirm('Den aktuellen Fortschritt durch den Spielstand aus der Datei ersetzen?')) {
                    setSave(imported.state);
                    setLoadNotice(imported.warnings.length ? imported.warnings.join(' ') : null);
                    void writeSave(imported.state);
                  }
                }}
              />
            </div>
            <button
              className="ghost small"
              onClick={() => {
                if (window.confirm('Gesamten Fortschritt löschen? Das kann nicht rückgängig gemacht werden.')) {
                  const fresh = emptySave();
                  setSave(fresh);
                  setLoadNotice(null);
                  void writeSave(fresh);
                }
              }}
            >
              Fortschritt zurücksetzen
            </button>
          </aside>
        </div>
      </div>
    </>
  );
}
