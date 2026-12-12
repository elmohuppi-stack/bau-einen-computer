import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { compile, countGates, pinKey } from '../engine/compile';
import { evaluate } from '../engine/simulate';
import { cloneCircuit, type Circuit, type ComponentDef, type Library, type NodeKind } from '../engine/types';
import { runTests, truthTable, type TestReport } from '../engine/validate';
import { inId } from '../levels/builder';
import type { Level } from '../levels/levels';
import { Canvas, type CanvasHandle } from './Canvas';
import { HelpPanel } from './HelpPanel';
import { TruthTable } from './TruthTable';

interface Props {
  lib: Library;
  level?: Level;
  initial: Circuit;
  completed: boolean;
  nextLevel?: Level;
  onPersist: (c: Circuit) => void;
  onSolved: (c: Circuit) => void;
  onSaveComponent?: (name: string, c: Circuit) => string | null;
  onBack: () => void;
  onNext?: () => void;
}

interface PaletteItem {
  key: string;
  kind: NodeKind;
  type?: string;
  name: string;
  hint: string;
}

export function Workspace(props: Props) {
  const { lib, level } = props;
  const [circuit, setCircuitState] = useState<Circuit>(() => cloneCircuit(props.initial));
  const undo = useRef<Circuit[]>([]);
  const redo = useRef<Circuit[]>([]);
  const circuitRef = useRef(circuit);
  const [inputs, setInputs] = useState<Record<string, number>>({});
  const [drill, setDrill] = useState<string[]>([]);
  const [signalView, setSignalView] = useState(false);
  const [helpTier, setHelpTier] = useState(0);
  const [checked, setChecked] = useState<TestReport | null>(null);
  const [success, setSuccess] = useState(false);
  const [introOpen, setIntroOpen] = useState(!props.completed && !!level);
  const [toast, setToast] = useState<string | null>(null);
  const canvas = useRef<CanvasHandle>(null);
  const prevValues = useRef<Uint8Array | undefined>(undefined);

  const setCircuit = useCallback((c: Circuit, record: boolean) => {
    // Seiteneffekte bewusst außerhalb der State-Updater (React führt diese im StrictMode doppelt aus).
    if (record) {
      undo.current.push(circuitRef.current);
      if (undo.current.length > 200) undo.current.shift();
      redo.current = [];
    }
    circuitRef.current = c;
    setCircuitState(c);
    setChecked(null);
  }, []);

  const doUndo = useCallback(() => {
    const prev = undo.current.pop();
    if (!prev) return;
    redo.current.push(circuitRef.current);
    circuitRef.current = prev;
    setCircuitState(prev);
  }, []);
  const doRedo = useCallback(() => {
    const next = redo.current.pop();
    if (!next) return;
    undo.current.push(circuitRef.current);
    circuitRef.current = next;
    setCircuitState(next);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIntroOpen(false);
        return;
      }
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z') return;
      e.preventDefault();
      if (e.shiftKey) doRedo();
      else doUndo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [doUndo, doRedo]);

  const { onPersist } = props;
  useEffect(() => onPersist(circuit), [circuit, onPersist]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // --- Simulation ---
  const compiled = useMemo(() => compile(circuit, lib), [circuit, lib]);
  const sim = useMemo(() => {
    const map = new Map(Object.entries(inputs));
    const res = evaluate(compiled, map, prevValues.current);
    return res;
  }, [compiled, inputs]);
  prevValues.current = sim.values;

  const valueOf = useCallback(
    (key: string) => {
      const net = compiled.pinNet.get(key);
      return net === undefined ? undefined : sim.values[net];
    },
    [compiled, sim],
  );

  const report = useMemo(
    () => (level ? runTests(compiled, level.inputs, level.outputs, level.fn) : null),
    [compiled, level],
  );
  const freeTable = useMemo(() => (level ? null : truthTable(compiled)), [compiled, level]);

  // --- Schaltungsansicht (Hineinschauen in Bausteine) ---
  const view = useMemo(() => {
    let c = circuit;
    let path = '';
    const crumbs: { name: string; depth: number }[] = [{ name: level ? level.title : 'Werkstatt', depth: 0 }];
    for (let i = 0; i < drill.length; i++) {
      const node = c.nodes.find((n) => n.id === drill[i]);
      const def = node && lib[node.type ?? ''];
      if (!node || !def?.circuit) break;
      path += `${node.id}/`;
      c = def.circuit;
      crumbs.push({ name: def.name, depth: i + 1 });
    }
    return { circuit: c, path, crumbs };
  }, [circuit, drill, lib]);
  const readonly = drill.length > 0;

  const openNode = (nodeId: string) => {
    const node = view.circuit.nodes.find((n) => n.id === nodeId);
    const def = node && lib[node.type ?? ''];
    if (!def) return;
    if (def.primitive) {
      setToast(`${def.name} ist der elementare Baustein: ${def.description}`);
      return;
    }
    setDrill([...drill, nodeId]);
  };

  const toggleInput = (nodeId: string) => setInputs((s) => ({ ...s, [nodeId]: s[nodeId] ? 0 : 1 }));

  const setRow = (row: number[]) => {
    const next: Record<string, number> = {};
    if (level) level.inputs.forEach((l, i) => (next[inId(l)] = row[i]));
    else compiled.inputs.forEach((inp, i) => (next[inp.nodeId] = row[i]));
    setInputs(next);
  };

  const currentRow = level
    ? level.inputs.map((l) => inputs[inId(l)] ?? 0)
    : compiled.inputs.map((i) => inputs[i.nodeId] ?? 0);

  const rename = (nodeId: string) => {
    const node = circuit.nodes.find((n) => n.id === nodeId);
    if (!node) return;
    const label = window.prompt('Beschriftung', node.label ?? '');
    if (!label) return;
    setCircuit({ ...circuit, nodes: circuit.nodes.map((n) => (n.id === nodeId ? { ...n, label: label.trim() } : n)) }, true);
  };

  // --- Prüfen ---
  const check = () => {
    if (!report) return;
    setChecked(report);
    if (report.passed) {
      props.onSolved(circuit);
      setSuccess(true);
      setHelpTier(0);
    } else if (helpTier === 0) {
      setHelpTier(1);
    }
  };

  // --- Bauteilleiste ---
  const palette: PaletteItem[] = useMemo(() => {
    const comp = (d: ComponentDef): PaletteItem => {
      const n = countGates(d.id, lib);
      return {
        key: d.id,
        kind: 'COMP',
        type: d.id,
        name: d.name,
        hint: `${d.description ?? ''}${d.primitive ? '' : ` Besteht aus ${n} NAND-Gattern.`}`,
      };
    };
    if (level) return level.palette.filter((id) => lib[id]).map((id) => comp(lib[id]));
    return [
      { key: 'IN', kind: 'INPUT', name: 'Schalter', hint: 'Eingang der Schaltung' },
      { key: 'OUT', kind: 'OUTPUT', name: 'Lampe', hint: 'Ausgang der Schaltung' },
      ...Object.values(lib).map(comp),
    ];
  }, [level, lib]);

  const highlight = useMemo(() => {
    const set = new Set<string>();
    const r = checked ?? report;
    if (helpTier < 1 || readonly || !r || r.passed) return set;
    // offene Eingänge
    for (const n of circuit.nodes) {
      if (n.kind === 'COMP') {
        const def = lib[n.type ?? ''];
        def?.inputs.forEach((_, i) => {
          if (!circuit.wires.some((w) => w.to.node === n.id && w.to.pin === i)) set.add(n.id);
        });
      }
    }
    const fail = r.rows.find((row) => !row.ok);
    if (fail && level) {
      level.outputs.forEach((l, i) => {
        if (fail.expected[i] !== fail.actual[i]) set.add(`out_${l}`);
      });
    }
    return set;
  }, [helpTier, checked, report, circuit, lib, level, readonly]);

  const saveAsComponent = () => {
    if (!props.onSaveComponent) return;
    const ins = circuit.nodes.filter((n) => n.kind === 'INPUT').length;
    const outs = circuit.nodes.filter((n) => n.kind === 'OUTPUT').length;
    if (!ins || !outs) {
      setToast('Ein Baustein braucht mindestens einen Schalter (Eingang) und eine Lampe (Ausgang).');
      return;
    }
    const name = window.prompt('Name des neuen Bausteins', 'MEIN');
    if (!name) return;
    const err = props.onSaveComponent(name.trim(), circuit);
    setToast(err ?? `„${name.trim()}“ ist jetzt in deiner Bibliothek.`);
  };

  const outputValues = level?.outputs.map((l) => valueOf(pinKey('', `out_${l}`, 'i', 0)) ?? 0) ?? [];

  return (
    <div className="workspace">
      <header className="topbar">
        <button className="ghost" onClick={props.onBack}>← Übersicht</button>
        <h1>{level ? level.title : 'Freie Werkstatt'}</h1>
        <div className="spacer" />
        <button className="ghost" onClick={doUndo} title="Rückgängig (⌘Z)">↶</button>
        <button className="ghost" onClick={doRedo} title="Wiederholen (⇧⌘Z)">↷</button>
        <div className="segmented" role="group" aria-label="Ansicht">
          <button className={!signalView ? 'active' : ''} onClick={() => setSignalView(false)}>Bausteinansicht</button>
          <button className={signalView ? 'active' : ''} onClick={() => setSignalView(true)}>Signalansicht</button>
        </div>
        {level && <button className="ghost" onClick={() => setIntroOpen(true)}>Aufgabe</button>}
      </header>

      <div className="main">
        <aside className="palette">
          <h3>Bauteile</h3>
          {palette.length === 0 && <p className="muted small">In dieser Aufgabe brauchst du nur Leitungen.</p>}
          {palette.map((p) => (
            <div
              key={p.key}
              className={`part ${p.kind.toLowerCase()} ${lib[p.type ?? '']?.primitive ? 'primitive' : ''}`}
              title={p.hint}
              onPointerDown={(e) => {
                if (e.button !== 0 || readonly) return;
                e.preventDefault();
                canvas.current?.beginPlace(p.kind, p.type, e.clientX, e.clientY);
              }}
            >
              <span className="part-name">{p.name}</span>
              {p.type && !lib[p.type]?.primitive && <span className="part-count">{countGates(p.type, lib)}×NAND</span>}
            </div>
          ))}
          <div className="palette-help muted small">
            <p><b>Ziehen</b> oder <b>klicken</b> fügt Bauteile hinzu.</p>
            <p>Leitung: vom Ausgang (rechts) zum Eingang (links) ziehen.</p>
            <p><b>Entf</b> löscht die Auswahl.</p>
            <p><b>Doppelklick</b> auf einen Baustein öffnet die Schaltungsansicht.</p>
          </div>
          {!level && (
            <div className="palette-actions">
              <button onClick={saveAsComponent}>Als Baustein speichern</button>
              <button
                className="ghost"
                onClick={() => window.confirm('Arbeitsfläche leeren?') && setCircuit({ nodes: [], wires: [] }, true)}
              >
                Leeren
              </button>
            </div>
          )}
        </aside>

        <section className="stage">
          {drill.length > 0 && (
            <div className="breadcrumbs">
              <span className="muted">Schaltungsansicht:</span>
              {view.crumbs.map((c, i) => (
                <span key={i}>
                  {i > 0 && <span className="muted"> › </span>}
                  <button className="link" onClick={() => setDrill(drill.slice(0, c.depth))} disabled={i === view.crumbs.length - 1}>
                    {c.name}
                  </button>
                </span>
              ))}
              <span className="muted small"> (nur ansehen – Signale sind live)</span>
            </div>
          )}
          <Canvas
            ref={canvas}
            circuit={view.circuit}
            lib={lib}
            path={view.path}
            readonly={readonly}
            valueOf={valueOf}
            signalView={signalView}
            highlight={highlight}
            onChange={setCircuit}
            onToggleInput={toggleInput}
            onOpen={openNode}
            onRename={rename}
          />
          {!sim.stable && <div className="banner warn">Die Schaltung kommt nicht zur Ruhe – irgendwo schwingt ein Signal hin und her.</div>}
          {compiled.errors.length > 0 && <div className="banner warn">{compiled.errors.join(' ')}</div>}
          {toast && <div className="toast">{toast}</div>}
        </section>

        <aside className="side">
          {level && (
            <div className="card goal">
              <h3>Ziel</h3>
              <p>{level.goal}</p>
              <button className="primary wide" onClick={check}>Schaltung prüfen</button>
              {checked && !checked.passed && (
                <p className="fail">
                  {checked.rows.filter((r) => !r.ok).length} von {checked.rows.length} Tests fehlgeschlagen.
                </p>
              )}
              {props.completed && !checked && <p className="ok small">✓ Bereits gelöst</p>}
            </div>
          )}

          {level?.numbers && (
            <div className="card numbers">
              {level.numbers.map((nv) => {
                let v = 0;
                nv.pins.forEach((p, i) => {
                  const bit = level.inputs.includes(p)
                    ? inputs[inId(p)] ?? 0
                    : outputValues[level.outputs.indexOf(p)] ?? 0;
                  v |= bit << i;
                });
                return (
                  <div key={nv.label} className="number">
                    <span className="muted">{nv.label}</span>
                    <span className="big">{v}</span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="card table-card">
            <h3>Wahrheitstabelle</h3>
            {level && report ? (
              <TruthTable
                inputs={level.inputs}
                outputs={level.outputs}
                rows={report.rows.map((r) => ({ inputs: r.inputs, expected: r.expected, actual: r.actual, ok: r.ok }))}
                current={currentRow}
                onPick={setRow}
                showActual
              />
            ) : freeTable ? (
              <TruthTable
                inputs={compiled.inputs.map((i) => i.label)}
                outputs={compiled.outputs.map((o) => o.label)}
                rows={freeTable.map((r) => ({ inputs: r.inputs, actual: r.outputs }))}
                current={currentRow}
                onPick={setRow}
                showActual
              />
            ) : (
              <p className="muted small">Zu viele Eingänge für eine vollständige Tabelle.</p>
            )}
          </div>

          {level && (
            <HelpPanel
              level={level}
              tier={helpTier}
              setTier={setHelpTier}
              report={checked ?? report!}
              circuit={circuit}
              lib={lib}
              stable={sim.stable}
              onPickRow={setRow}
              onLoadSolution={() => {
                setCircuit(cloneCircuit(level.solution), true);
                setDrill([]);
                setTimeout(() => canvas.current?.fit(), 0);
              }}
            />
          )}
        </aside>
      </div>

      {introOpen && level && (
        <div className="modal-backdrop" onClick={() => setIntroOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{level.title}</h2>
            {level.story.map((p, i) => <p key={i}>{p}</p>)}
            <p className="goal-line"><b>Ziel:</b> {level.goal}</p>
            <button className="primary" onClick={() => setIntroOpen(false)}>Los geht's</button>
          </div>
        </div>
      )}

      {success && level && (
        <div className="modal-backdrop">
          <div className="modal success">
            <h2>Geschafft!</h2>
            <p>Deine Schaltung besteht alle {checked?.rows.length} Tests.</p>
            {level.produces && (
              <div className="new-part">
                <span className="badge">Neuer Baustein</span>
                <b>{level.produces.name}</b>
                <span className="muted">
                  besteht aus {countGates(level.produces.id, lib)} NAND-Gattern und steht dir ab jetzt zur Verfügung.
                </span>
              </div>
            )}
            <div className="row">
              <button className="ghost" onClick={() => setSuccess(false)}>Hier bleiben</button>
              {props.nextLevel ? (
                <button className="primary" onClick={props.onNext}>Weiter: {props.nextLevel.title} →</button>
              ) : (
                <button className="primary" onClick={props.onBack}>Zur Übersicht</button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
