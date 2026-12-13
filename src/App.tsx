import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { countGates } from './engine/compile';
import { PRIMITIVE_DEFS } from './engine/primitives';
import type { Circuit, Library } from './engine/types';
import { startCircuit } from './levels/builder';
import { CHAPTERS, LEVELS, isLevelUnlocked, levelById } from './levels/levels';
import { defFromCircuit, defFromLevel } from './levels/progress';
import { emptySave, exportSave, importSave, loadSave, writeSave, type SaveState } from './storage/db';
import { Workspace } from './ui/Workspace';

type Screen = { kind: 'map' } | { kind: 'level'; id: string } | { kind: 'sandbox' };

export function App() {
  const [save, setSave] = useState<SaveState | null>(null);
  const [screen, setScreen] = useState<Screen>({ kind: 'map' });
  const [loadNotice, setLoadNotice] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const saveRef = useRef<SaveState | null>(null);

  useEffect(() => {
    let alive = true;
    loadSave().then((result) => {
      if (!alive) return;
      saveRef.current = result.state;
      setSave(result.state);
      setLoadNotice(result.warnings.length ? result.warnings.join(' ') : null);
    });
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

  // Primitives gewinnen immer: importierte Spielstände können sie nicht überschreiben.
  const lib: Library = useMemo(() => ({ ...save?.library, ...PRIMITIVE_DEFS }), [save?.library]);

  const isUnlocked = (i: number) => isLevelUnlocked(i, save?.completed ?? []);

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
          onAssist={(on, force) =>
            setSave((s) => {
              if (!s) return s;
              const has = s.assisted.includes(level.id);
              if (on === has) return s;
              // Eine ohne Hilfe gelöste Aufgabe wird nicht allein durch das Ansehen der Lösung nachträglich markiert.
              if (on && s.completed.includes(level.id) && !force) return s;
              return { ...s, assisted: on ? [...s.assisted, level.id] : s.assisted.filter((x) => x !== level.id) };
            })
          }
          nextLevel={next}
          onPersist={levelPersist}
          onSolved={(c, independent) =>
            setSave((s) => {
              if (!s) return s;
              const library = level.produces
                ? { ...s.library, [level.produces.id]: defFromLevel(level, c) }
                : s.library;
              const completed = s.completed.includes(level.id) ? s.completed : [...s.completed, level.id];
              // Erst eine nachweislich eigenständige Lösung entfernt die Markierung „mit Lösung“.
              const assisted = independent ? s.assisted.filter((id) => id !== level.id) : s.assisted;
              return { ...s, library, completed, assisted };
            })
          }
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
  const doneCount = save.completed.length;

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
            <span className="muted">/ {LEVELS.length} Aufgaben gelöst</span>
          </div>
        </header>

        <div className="overview-grid">
          <main className="path">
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
                        const i = LEVELS.indexOf(l);
                        const done = save.completed.includes(l.id);
                        const open = isUnlocked(i);
                        return (
                          <button
                            key={l.id}
                            className={`level-card ${done ? 'done' : open ? 'open' : 'locked'}`}
                            disabled={!open}
                            onClick={() => setScreen({ kind: 'level', id: l.id })}
                          >
                            <span className="lv-status">{done ? '✓' : open ? '▶' : '🔒'}</span>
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
                              <span className="lv-produces">→ {l.produces.name}</span>
                            )}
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
              <h3>Deine Bibliothek</h3>
              <ul className="library">
                <li>
                  <b>NAND</b> <span className="muted small">Grundbaustein (aus Relais)</span>
                </li>
                {built.map((d) => (
                  <li key={d.id}>
                    <b>{d.name}</b> <span className="muted small">{countGates(d.id, lib)} × NAND</span>
                  </li>
                ))}
              </ul>
              {built.length === 0 && <p className="muted small">Gelöste Aufgaben mit eigenem Baustein landen hier.</p>}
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
