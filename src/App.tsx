import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { describeParts } from './engine/compile';
import type { Circuit, Library } from './engine/types';
import { getLang, setLang, t, type Lang } from './i18n';
import { startCircuit } from './levels/builder';
import { CHAPTERS, LEVELS, levelById } from './levels/levels';
import { withLoans } from './levels/loan';
import { localizeChapter, localizeLevel, localizeLib } from './levels/localize';
import { applySolved, defFromCircuit, markRestarted, markSolutionLoaded } from './levels/progress';
import { emptySave, exportSave, importSave, loadBackup, loadSave, writeSave, type SaveState } from './storage/db';
import { MainMenu } from './ui/MainMenu';
import { Toolbox } from './ui/Toolbox';
import { Workspace } from './ui/Workspace';

type Screen = { kind: 'menu' } | { kind: 'map' } | { kind: 'level'; id: string } | { kind: 'sandbox' };

export function App() {
  const [save, setSave] = useState<SaveState | null>(null);
  const [screen, setScreen] = useState<Screen>({ kind: 'menu' });
  const [lang, setLangState] = useState<Lang>(getLang);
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
    setSaveNotice(
      ok
        ? null
        : t(
            'Der Spielstand konnte nicht gespeichert werden. Bitte exportiere ihn als Datei.',
            'The game could not be saved. Please export it as a file.',
          ),
    );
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

  // `lang` gehört in die Abhängigkeiten: localizeLib liest die Sprache selbst.
  const lib: Library = useMemo(
    () => (lang === 'de' ? withLoans(save?.library) : localizeLib(withLoans(save?.library))),
    [save?.library, lang],
  );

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

  if (!save) return <div className="loading">{t('Lade Werkstatt …', 'Loading workshop …')}</div>;

  const notice = saveNotice ?? loadNotice;
  const noticeBar = notice ? (
    <div className="app-notice" role="status" aria-live="polite">
      <span>{notice}</span>
      <span className="app-notice-actions">
        <button className="ghost small" onClick={() => exportSave(save)}>
          {t('Exportieren', 'Export')}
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
    const original = levelById(screen.id)!;
    const level = localizeLevel(original);
    const following = LEVELS[LEVELS.indexOf(original) + 1];
    const next = following && localizeLevel(following);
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
            setSave((s) => s && applySolved(s, original, c, independent, withLoans(s.library)))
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
            if (!name) return t('Bitte einen Namen angeben.', 'Please enter a name.');
            const id = `U_${name.toUpperCase().replace(/[^A-Z0-9]+/g, '_')}`;
            if (id === 'U_')
              return t(
                'Bitte einen Namen mit Buchstaben oder Zahlen angeben.',
                'Please use letters or numbers in the name.',
              );
            if (save.library[id])
              return t('Diesen Namen gibt es schon. Wähle einen anderen.', 'This name already exists. Choose another.');
            if (JSON.stringify(c).includes(`"type":"${id}"`))
              return t('Ein Baustein kann sich nicht selbst enthalten.', 'A part cannot contain itself.');
            setSave((s) => (s ? { ...s, library: { ...s.library, [id]: defFromCircuit(id, name, c) } } : s));
            return null;
          }}
          onBack={() => setScreen({ kind: 'menu' })}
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
    return source?.hideExpected && !save.completed.includes(source.id)
      ? t('Geheimer Baustein', 'Secret part')
      : (lib[id]?.name ?? id);
  };

  if (screen.kind === 'menu') {
    const upNext = LEVELS.find((l) => !save.completed.includes(l.id));
    return (
      <>
        {noticeBar}
        <MainMenu
          lang={lang}
          onLang={(value) => {
            setLang(value);
            setLangState(value);
          }}
          done={doneCount}
          total={LEVELS.length}
          upNext={upNext && localizeLevel(upNext).title}
          onPlay={() => upNext && setScreen({ kind: 'level', id: upNext.id })}
          onLevels={() => setScreen({ kind: 'map' })}
          onSandbox={() => setScreen({ kind: 'sandbox' })}
          onToolbox={() => setToolboxOpen(true)}
        />
        {toolboxOpen && <Toolbox onClose={() => setToolboxOpen(false)} />}
      </>
    );
  }

  return (
    <>
      {noticeBar}
      <div className="overview">
        <header className="hero">
          <div>
            <button className="ghost" onClick={() => setScreen({ kind: 'menu' })}>
              {t('← Hauptmenü', '← Main menu')}
            </button>
            <h1>Logic Factory</h1>
          </div>
          <div className="progress">
            <span className="big">{doneCount}</span>
            <span className="muted">
              / {LEVELS.length} {t('Aufgaben gelöst', 'tasks solved')}
              <br />
              {producers.filter((l) => save.library[l.produces!.id] && !save.assisted.includes(l.id)).length}{' '}
              {t('von', 'of')} {producers.length} {t('Bausteinen selbst gebaut', 'parts built yourself')}
            </span>
          </div>
        </header>

        <div className="overview-grid">
          <main className="path">
            <p className="muted path-hint">
              {t(
                'Die Reihenfolge ist nur eine Empfehlung: Du kannst jede Aufgabe jederzeit machen. Bausteine, die du noch nicht selbst gebaut hast, bekommst du dort geliehen.',
                'The order is only a suggestion: you can do any task at any time. Parts you have not built yet are lent to you there.',
              )}
            </p>
            {CHAPTERS.map(localizeChapter).map((ch, ci) => {
              const levels = LEVELS.filter((l) => l.chapter === ch.id).map(localizeLevel);
              return (
                <section key={ch.id} className={`chapter ${ch.comingSoon ? 'soon' : ''}`}>
                  <div className="chapter-head">
                    <span className="chapter-no">{ci + 1}</span>
                    <div>
                      <h2>{ch.title}</h2>
                      <p className="muted">
                        {ch.subtitle}
                        {ch.comingSoon ? t(' · in Vorbereitung', ' · coming soon') : ''}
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
                                {l.optional ? t(' · Zusatz', ' · bonus') : ''}
                              </span>
                            )}
                            {!l.tag && l.optional && <span className="lv-tag">{t('Zusatz', 'bonus')}</span>}
                            {done && save.assisted.includes(l.id) && (
                              <span className="lv-tag assisted">{t('mit Lösung', 'with solution')}</span>
                            )}
                            {l.produces && (!l.hideExpected || done) && (
                              <span className="lv-produces">
                                → {l.produces.name}
                                {done && !save.assisted.includes(l.id)
                                  ? t(' (selbst gebaut)', ' (built yourself)')
                                  : ''}
                              </span>
                            )}
                            {borrowed.length > 0 && (
                              <span className="lv-loaned">
                                {t('geliehen', 'borrowed')}: {borrowed.join(', ')}
                              </span>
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
              <h3>{t('Freie Werkstatt', 'Free workshop')}</h3>
              <p className="muted small">
                {t(
                  'Baue eigene Schaltungen mit den Grundbausteinen und deinen selbst gebauten Bausteinen und speichere sie als neue Bausteine.',
                  'Build your own circuits from the basic parts and the parts you built yourself, and save them as new parts.',
                )}
              </p>
              <button className="primary wide" onClick={() => setScreen({ kind: 'sandbox' })}>
                {t('Werkstatt öffnen', 'Open workshop')}
              </button>
            </div>
            <div className="card">
              <h3>{t('Werkzeugkasten', 'Toolbox')}</h3>
              <p className="muted small">
                {t('Methoden zum Nachdenken und Fehlersuchen.', 'Methods for thinking and debugging.')}
              </p>
              <button className="wide" onClick={() => setToolboxOpen(true)}>
                {t('Werkzeugkasten öffnen', 'Open toolbox')}
              </button>
            </div>
            {toolboxOpen && <Toolbox onClose={() => setToolboxOpen(false)} />}
            <div className="card">
              <h3>{t('Deine Bibliothek', 'Your library')}</h3>
              <ul className="library">
                <li>
                  <b>NAND</b>{' '}
                  <span className="muted small">{t('Grundbaustein (aus Relais)', 'Basic part (made of relays)')}</span>
                </li>
              </ul>
              <h4>{t('Selbst gebaut', 'Built yourself')}</h4>
              <ul className="library">
                {selfBuilt.map((d) => (
                  <li key={d.id}>
                    <b>{lib[d.id]?.name ?? d.name}</b>{' '}
                    <span className="muted small">
                      {describeParts(d.id, lib).replace(t(' NAND-Gattern', ' NAND gates'), ' × NAND')}
                    </span>
                  </li>
                ))}
              </ul>
              {selfBuilt.length === 0 && (
                <p className="muted small">
                  {t('Gelöste Aufgaben mit eigenem Baustein landen hier.', 'Parts from solved tasks end up here.')}
                </p>
              )}
              {built.length > selfBuilt.length && (
                <>
                  <h4>{t('Aus der Musterlösung', 'From the sample solution')}</h4>
                  <p className="muted small">
                    {built
                      .filter((d) => fromSolution.has(d.id))
                      .map((d) => lib[d.id]?.name ?? d.name)
                      .join(', ')}
                  </p>
                </>
              )}
              {loanedLevels.length > 0 && (
                <>
                  <h4>{t('Noch geliehen', 'Still on loan')}</h4>
                  <p className="muted small">{loanedLevels.map((l) => partName(l.produces!.id)).join(', ')}</p>
                </>
              )}
            </div>
            <div className="card">
              <h3>{t('Sicherung', 'Backup')}</h3>
              <p className="muted small">
                {t(
                  'Dein Fortschritt liegt nur in diesem Browser. Sichere ihn als Datei, bevor du Browserdaten löschst oder das Gerät wechselst.',
                  'Your progress is stored only in this browser. Save it as a file before you clear browser data or switch devices.',
                )}
              </p>
              <div className="row-buttons">
                <button onClick={() => exportSave(save)}>{t('Exportieren', 'Export')}</button>
                <button onClick={() => fileInput.current?.click()}>{t('Importieren', 'Import')}</button>
              </div>
              {backup !== undefined && (
                <>
                  <p className="muted small">
                    {t(
                      'Es gibt einen gesicherten Spielstand, den diese Version nicht lesen kann. Du kannst ihn als Datei aufheben.',
                      'There is a backed-up saved game this version cannot read. You can keep it as a file.',
                    )}
                  </p>
                  <button className="wide" onClick={() => exportSave(backup)}>
                    {t('Gesicherten Spielstand herunterladen', 'Download backed-up saved game')}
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
                    window.alert(
                      t('Diese Datei ist kein gültiger Spielstand.', 'This file is not a valid saved game.'),
                    );
                  } else if (
                    window.confirm(
                      t(
                        'Den aktuellen Fortschritt durch den Spielstand aus der Datei ersetzen?',
                        'Replace your current progress with the saved game from the file?',
                      ),
                    )
                  ) {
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
                if (
                  window.confirm(
                    t(
                      'Gesamten Fortschritt löschen? Das kann nicht rückgängig gemacht werden.',
                      'Delete all progress? This cannot be undone.',
                    ),
                  )
                ) {
                  const fresh = emptySave();
                  setSave(fresh);
                  setLoadNotice(null);
                  void writeSave(fresh);
                }
              }}
            >
              {t('Fortschritt zurücksetzen', 'Reset progress')}
            </button>
          </aside>
        </div>
      </div>
    </>
  );
}
