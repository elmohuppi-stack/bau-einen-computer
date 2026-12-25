import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { compile, countGates, describeParts, failedCompiled } from '../engine/compile';
import { formatValue } from '../engine/format';
import { Simulation } from '../engine/simulate';
import {
  cloneCircuit,
  maskOf,
  MAX_WIDTH,
  type Circuit,
  type CNode,
  type ComponentDef,
  type Library,
  type NodeKind,
} from '../engine/types';
import { truthTable } from '../engine/validate';
import { inId, startCircuit } from '../levels/builder';
import { nandCountOf, nandDepthOf, runLevel, type LevelReport } from '../levels/check';
import type { Level } from '../levels/levels';
import { compareRuns, countChanges } from '../levels/debug';
import { levelTitleFor } from '../levels/loan';
import { methodById } from '../levels/methods';
import { isSolutionCircuit } from '../levels/solution';
import { Canvas, type CanvasHandle, type Sel } from './Canvas';
import { DebugGuide } from './DebugGuide';
import { HelpPanel } from './HelpPanel';
import { PredictionQuestion, PredictionResult } from './Prediction';
import { MethodCard, Toolbox } from './Toolbox';
import { SeqTable } from './SeqTable';
import { Timeline, TIMELINE_LENGTH } from './Timeline';
import { TruthGrid } from './TruthGrid';
import { TruthTable } from './TruthTable';

interface Props {
  lib: Library;
  level?: Level;
  initial: Circuit;
  completed: boolean;
  /** Die Aufgabe wurde mit geladener Musterlösung gelöst bzw. die Lösung ist geladen. */
  assisted?: boolean;
  /** Die aktuelle Schaltung beruht auf der geladenen Musterlösung (bleibt auch nach Verlassen der Aufgabe wahr). */
  solutionLoaded?: boolean;
  onSolutionLoaded?: () => void;
  onRestart?: () => void;
  /** Gewählte Antwort auf die Vorhersagefrage. */
  prediction?: number;
  onPredict?: (choice: number) => void;
  nextLevel?: Level;
  onPersist: (c: Circuit) => void;
  /** `independent` ist true, wenn die Lösung ohne geladene Musterlösung bestanden wurde. */
  onSolved: (c: Circuit, independent: boolean) => void;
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

/** Schlüssel der Struktur einer Schaltung: ohne Positionen, damit Verschieben nichts neu berechnet oder zurücksetzt. */
const structureKey = (c: Circuit) =>
  JSON.stringify([c.wires, c.nodes.map((n) => [n.id, n.kind, n.type, n.label, n.width, n.value])]);

const MAX_TABLE_ROWS = 24;

export function Workspace(props: Props) {
  const { lib, level } = props;
  const [circuit, setCircuitState] = useState<Circuit>(() => cloneCircuit(props.initial));
  const undo = useRef<Circuit[]>([]);
  const redo = useRef<Circuit[]>([]);
  const circuitRef = useRef(circuit);
  const [inputs, setInputs] = useState<Record<string, number>>({});
  const [drill, setDrill] = useState<string[]>([]);
  const [signalView, setSignalView] = useState(false);
  const [signed, setSigned] = useState(level?.signed ?? false);
  /** Letzte Prüfung samt Schaltung; bleibt beim Umbauen stehen (für die Fehlersuche). */
  const [lastCheck, setLastCheck] = useState<{
    report: LevelReport;
    circuit: Circuit;
    delta: { fixed: number; broken: number } | null;
  } | null>(null);
  const [toolboxOpen, setToolboxOpen] = useState(false);
  const [causeShown, setCauseShown] = useState(false);
  const [grid, setGrid] = useState(level?.method === 'compare');
  const [helpTier, setHelpTier] = useState(0);
  const [attempted, setAttempted] = useState(false);
  const [checked, setChecked] = useState<LevelReport | null>(null);
  const [success, setSuccess] = useState(false);
  const [introOpen, setIntroOpen] = useState(!props.completed && !!level);
  const [toast, setToast] = useState<string | null>(null);
  const [selection, setSelection] = useState<Sel>(null);
  const [, bump] = useReducer((x: number) => x + 1, 0);
  const canvas = useRef<CanvasHandle>(null);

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
    setChecked(null);
    setSuccess(false);
  }, []);
  const doRedo = useCallback(() => {
    const next = redo.current.pop();
    if (!next) return;
    undo.current.push(circuitRef.current);
    circuitRef.current = next;
    setCircuitState(next);
    setChecked(null);
    setSuccess(false);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIntroOpen(false);
        return;
      }
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z') return;
      if ((e.target as HTMLElement).tagName === 'INPUT') return;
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
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  // --- Übersetzen und Simulieren ---
  const structure = useMemo(() => structureKey(circuit), [circuit]);
  // Für Tests: vollständige Schaltung mit abgekürzten Bausteinen.
  const testCompiled = useMemo(() => {
    try {
      return compile(circuit, lib);
    } catch (e) {
      return failedCompiled(
        `Die Schaltung konnte nicht übersetzt werden: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  }, [structure, lib]); // eslint-disable-line react-hooks/exhaustive-deps
  // Für die Anzeige: der Baustein, in den man hineinschaut, wird vollständig zerlegt.
  const compiled = useMemo(() => {
    if (!drill.length) return testCompiled;
    try {
      return compile(circuit, lib, { drill });
    } catch (e) {
      return failedCompiled(
        `Die Schaltung konnte nicht übersetzt werden: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  }, [structure, lib, drill, testCompiled]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Zuletzt berechnete Simulation: Beim Umbauen und Hineinschauen wird ihr Zustand übernommen. */
  const lastSim = useRef<Simulation | null>(null);
  const [powerCycle, setPowerCycle] = useState(0);
  const sim = useMemo(() => {
    const next = new Simulation(compiled);
    if (lastSim.current) next.adopt(lastSim.current);
    return next;
  }, [compiled, powerCycle]); // eslint-disable-line react-hooks/exhaustive-deps
  useMemo(() => {
    sim.settle(new Map(Object.entries(inputs)));
    lastSim.current = sim;
  }, [sim, inputs]);

  const valueOf = useCallback((key: string) => sim.valueOf(key), [sim]);

  const report = useMemo(
    () => (level ? runLevel(circuit, lib, level, testCompiled) : null),
    [testCompiled, level], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const freeTable = useMemo(() => {
    if (level) return null;
    try {
      return truthTable(testCompiled);
    } catch {
      return null;
    }
  }, [testCompiled, level]);
  const hasClock = testCompiled.dffs.length > 0 || testCompiled.inputs.some((i) => i.label.toLowerCase() === 'clk');

  // --- Zeitverlauf und laufender Takt ---
  const [history, setHistory] = useState<{ key: string; samples: number[][] }>({ key: '', samples: [] });
  const [running, setRunning] = useState(false);
  const signals = [
    ...compiled.inputs.map((i) => ({ name: i.label, width: i.width, net: i.net })),
    ...compiled.outputs.map((o) => ({ name: o.label, width: o.width, net: o.net })),
  ];
  const signalKey = signals.map((s) => s.name).join(',');
  const record = () => {
    const sample = signals.map((s) => sim.values[s.net]);
    setHistory((h) => {
      const samples = h.key === signalKey ? h.samples : [];
      const last = samples[samples.length - 1];
      if (last && last.every((v, i) => v === sample[i])) return h.key === signalKey ? h : { key: signalKey, samples };
      return { key: signalKey, samples: [...samples, sample].slice(-TIMELINE_LENGTH) };
    });
  };
  const hasMemory =
    level?.spec.type === 'seq' || testCompiled.dffs.length > 0 || testCompiled.schedule.some((s) => s.cyclic);
  // Zustand beim Zeichnen nachführen: nur wenn sich wirklich etwas geändert hat.
  const latest = history.key === signalKey ? history.samples[history.samples.length - 1] : undefined;
  if (hasMemory && signals.length && (!latest || signals.some((s, i) => latest[i] !== sim.values[s.net]))) record();

  const pulseClock = () => {
    const clks = compiled.inputs.filter((i) => i.label.toLowerCase() === 'clk');
    if (!clks.length) return;
    const map = new Map(Object.entries(inputs));
    clks.forEach((i) => map.set(i.nodeId, 1));
    sim.settle(map);
    record();
    clks.forEach((i) => map.set(i.nodeId, 0));
    sim.settle(map);
    setInputs((s) => ({ ...s, ...Object.fromEntries(clks.map((i) => [i.nodeId, 0])) }));
    bump();
  };

  useEffect(() => {
    if (!running) return;
    const t = setTimeout(pulseClock, 600);
    return () => clearTimeout(t);
  });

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
  }, [circuit, drill, level, lib]);
  const readonly = drill.length > 0;

  const openNode = (nodeId: string) => {
    const node = view.circuit.nodes.find((n) => n.id === nodeId);
    const def = node && lib[node.type ?? ''];
    if (!def) return;
    if (def.loaned) {
      // Das Innenleben ist die Musterlösung der übersprungenen Aufgabe und bleibt deshalb verborgen.
      setToast(
        `${def.name} ist nur geliehen. Baue ihn in der Aufgabe „${levelTitleFor(def.id)}“ selbst, dann kannst du hineinschauen.`,
      );
      return;
    }
    if (def.primitive && !def.circuit) {
      setToast(`${def.name} ist ein elementarer Baustein: ${def.description}`);
      return;
    }
    setDrill([...drill, nodeId]);
  };

  const inputNode = (nodeId: string) => circuit.nodes.find((n) => n.id === nodeId);
  const toggleInput = (nodeId: string, delta: number) => {
    const w = inputNode(nodeId)?.width ?? 1;
    setInputs((s) => {
      const cur = s[nodeId] ?? 0;
      return { ...s, [nodeId]: w === 1 ? (cur ? 0 : 1) : (cur + delta) & maskOf(w) };
    });
  };
  const promptInput = (nodeId: string) => {
    const n = inputNode(nodeId);
    const w = n?.width ?? 1;
    const answer = window.prompt(
      `Wert für ${n?.label ?? ''} (${signed ? `−${2 ** (w - 1)} bis ${2 ** (w - 1) - 1}` : `0 bis ${maskOf(w)}`})`,
      formatValue(inputs[nodeId] ?? 0, w, signed),
    );
    if (answer === null) return;
    const v = Number.parseInt(answer.replace('−', '-'), 10);
    if (Number.isFinite(v)) setInputs((s) => ({ ...s, [nodeId]: v & maskOf(w) }));
  };

  const setRow = (row: number[]) => {
    const next: Record<string, number> = {};
    if (level) level.inputs.forEach((p, i) => (next[inId(p.name)] = row[i]));
    else compiled.inputs.forEach((inp, i) => (next[inp.nodeId] = row[i]));
    setInputs(next);
  };

  const currentRow = level
    ? level.inputs.map((p) => inputs[inId(p.name)] ?? 0)
    : testCompiled.inputs.map((i) => inputs[i.nodeId] ?? 0);

  const nandNow = useMemo(() => {
    if (level?.maxNand === undefined) return 0;
    try {
      return nandCountOf(circuit, lib);
    } catch {
      return 0;
    }
  }, [structure, lib, level]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Tiefe in NAND-Stufen, nur wenn die Aufgabe sie zeigt. */
  const depthNow = useMemo(() => {
    if (level?.maxDepth === undefined && !level?.showDepth) return 0;
    try {
      return nandDepthOf(circuit, lib);
    } catch {
      return 0;
    }
  }, [structure, lib, level]); // eslint-disable-line react-hooks/exhaustive-deps

  const restart = () => {
    if (!level) return;
    setCircuit(cloneCircuit(level.start ?? startCircuit(level)), true);
    if (props.solutionLoaded) {
      // Die Musterlösung darf nach dem Neuanfang nicht per Undo zurückkommen. Eigene Schaltungen schon.
      undo.current = [];
      redo.current = [];
    }
    props.onRestart?.();
    setDrill([]);
    setInputs({});
    lastSim.current = null;
    setPowerCycle((n) => n + 1);
    setHistory({ key: '', samples: [] });
    setRunning(false);
    setChecked(null);
    setLastCheck(null);
    setSuccess(false);
    setAttempted(false);
    setHelpTier(0);
    // Die Markierung „mit Lösung“ bleibt bestehen, bis die Aufgabe nachweislich eigenständig gelöst wurde.
    setTimeout(() => canvas.current?.fit(), 0);
  };

  // --- Prüfen ---
  const check = () => {
    if (!report) return;
    setAttempted(true);
    setChecked(report);
    setCauseShown(false);
    setLastCheck({ report, circuit, delta: lastCheck ? compareRuns(lastCheck.report, report) : null });
    if (report.passed) {
      const solution = level ? isSolutionCircuit(circuit, level.solution) : false;
      props.onSolved(circuit, !solution && !props.solutionLoaded);
      setSuccess(true);
      setHelpTier(0);
    } else if (helpTier === 0) {
      setHelpTier(1);
    }
  };

  // --- Bauteilleiste ---
  const palette: PaletteItem[] = useMemo(() => {
    const comp = (d: ComponentDef): PaletteItem => ({
      key: d.id,
      kind: 'COMP',
      type: d.id,
      name: d.name,
      hint: `${d.description ?? ''}${d.primitive ? '' : ` Besteht aus ${describeParts(d.id, lib)}.`}`,
    });
    const constItem: PaletteItem = {
      key: 'CONST',
      kind: 'CONST',
      name: 'Konstante',
      hint: 'Ein fester Wert, z. B. dauerhaft 1',
    };
    if (level)
      return level.palette
        .map((id) => (id === 'CONST' ? constItem : lib[id] ? comp(lib[id]) : null))
        .filter((x): x is PaletteItem => !!x);
    return [
      { key: 'IN', kind: 'INPUT', name: 'Schalter', hint: 'Eingang der Schaltung (Breite einstellbar)' },
      { key: 'OUT', kind: 'OUTPUT', name: 'Lampe', hint: 'Ausgang der Schaltung (Breite einstellbar)' },
      { key: 'CONST', kind: 'CONST', name: 'Konstante', hint: 'Ein fester Wert, z. B. dauerhaft 1' },
      ...Object.values(lib)
        .filter((d) => !d.hidden && !d.loaned)
        .map(comp),
    ];
  }, [level, lib]);

  const loanedNames = palette.filter((p) => lib[p.type ?? '']?.loaned).map((p) => p.name);

  const highlight = useMemo(() => {
    const set = new Set<string>();
    const r = checked ?? report;
    if (helpTier < 1 || readonly || !r || r.passed) return set;
    for (const n of circuit.nodes) {
      if (n.kind === 'COMP') {
        const def = lib[n.type ?? ''];
        def?.inputs.forEach((_, i) => {
          if (!circuit.wires.some((w) => w.to.node === n.id && w.to.pin === i)) set.add(n.id);
        });
      }
    }
    // Welcher Ausgang falsch ist, verrät erst das Prüfen.
    const fail = checked?.rows.find((row) => !row.ok);
    if (fail && level) {
      level.outputs.forEach((p, i) => {
        if (fail.expected[i] !== null && fail.expected[i] !== fail.actual[i]) set.add(`out_${p.name}`);
      });
    }
    return set;
  }, [helpTier, checked, report, circuit, lib, level, readonly]);

  // --- Eigenschaften des ausgewählten Schalters / der Lampe / Konstante ---
  const selectedNode: CNode | undefined =
    !readonly && selection?.type === 'node' ? circuit.nodes.find((n) => n.id === selection.id) : undefined;
  const editable =
    selectedNode && (selectedNode.kind === 'CONST' || (selectedNode.kind !== 'COMP' && !selectedNode.fixed));
  const patchNode = (id: string, patch: Partial<CNode>, record: boolean) =>
    setCircuit({ ...circuit, nodes: circuit.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)) }, record);
  const duplicateLabel =
    selectedNode && selectedNode.kind !== 'CONST'
      ? circuit.nodes.some(
          (n) => n.id !== selectedNode.id && n.kind === selectedNode.kind && n.label === selectedNode.label,
        )
      : false;

  const saveAsComponent = () => {
    if (!props.onSaveComponent) return;
    const ins = circuit.nodes.filter((n) => n.kind === 'INPUT');
    const outs = circuit.nodes.filter((n) => n.kind === 'OUTPUT');
    if (!ins.length || !outs.length) {
      setToast('Ein Baustein braucht mindestens einen Schalter (Eingang) und eine Lampe (Ausgang).');
      return;
    }
    const labels = [...ins, ...outs].map((n) => `${n.kind}:${n.label}`);
    if (new Set(labels).size !== labels.length) {
      setToast('Jeder Schalter und jede Lampe braucht einen eigenen Namen.');
      return;
    }
    if (testCompiled.errors.length) {
      setToast(`Die Schaltung hat noch einen Fehler: ${testCompiled.errors[0]}`);
      return;
    }
    const name = window.prompt('Name des neuen Bausteins', 'MEIN');
    if (!name) return;
    const err = props.onSaveComponent(name.trim(), circuit);
    setToast(err ?? `„${name.trim()}“ ist jetzt in deiner Bibliothek.`);
  };

  const hasBus = testCompiled.inputs.some((p) => p.width > 1) || testCompiled.outputs.some((p) => p.width > 1);
  const formatCell = (v: number, dir: 'i' | 'o', i: number) => {
    const ports = level
      ? dir === 'i'
        ? level.inputs
        : level.outputs
      : dir === 'i'
        ? testCompiled.inputs
        : testCompiled.outputs;
    return formatValue(v, ports[i]?.width ?? 1, signed);
  };
  const improved = level?.improves && props.completed && !props.solutionLoaded ? lib[level.improves] : undefined;

  const gridPorts = level ? level.inputs : freeTable ? testCompiled.inputs : [];
  const outPorts = level ? level.outputs : testCompiled.outputs;
  const canGrid =
    report?.kind !== 'seq' && gridPorts.length === 2 && [...gridPorts, ...outPorts].every((p) => p.width === 1);

  const shown = checked ?? report;
  const tableRows = shown
    ? shown.exhaustive
      ? shown.rows
      : [...shown.rows.filter((r) => !r.ok), ...shown.rows.filter((r) => r.ok)].slice(0, MAX_TABLE_ROWS)
    : [];

  return (
    <div className="workspace">
      <header className="topbar">
        <button className="ghost" onClick={props.onBack}>
          ← Übersicht
        </button>
        <h1>{level ? level.title : 'Freie Werkstatt'}</h1>
        <div className="spacer" />
        {hasClock && (
          <button className="ghost" onClick={pulseClock} title="Taktimpuls: clk geht kurz auf 1 und wieder auf 0">
            ⏱ Takt
          </button>
        )}
        {hasClock && (
          <button
            className={`ghost ${running ? 'pressed' : ''}`}
            aria-pressed={running}
            onClick={() => setRunning(!running)}
          >
            {running ? '⏸ Anhalten' : '▶ Laufen'}
          </button>
        )}
        <button className="ghost" onClick={doUndo} title="Rückgängig (⌘Z)">
          ↶
        </button>
        <button className="ghost" onClick={doRedo} title="Wiederholen (⇧⌘Z)">
          ↷
        </button>
        {hasBus && (
          <button
            className={`ghost ${signed ? 'pressed' : ''}`}
            aria-pressed={signed}
            onClick={() => setSigned(!signed)}
            title="Buswerte mit Vorzeichen lesen (Zweierkomplement). Die Bits bleiben gleich."
          >
            ± Vorzeichen
          </button>
        )}
        <div className="segmented" role="group" aria-label="Ansicht">
          <button className={!signalView ? 'active' : ''} onClick={() => setSignalView(false)}>
            Bausteinansicht
          </button>
          <button className={signalView ? 'active' : ''} onClick={() => setSignalView(true)}>
            Signalansicht
          </button>
        </div>
        <button className="ghost" onClick={() => setToolboxOpen(true)}>
          Werkzeuge
        </button>
        {level && (
          <button className="ghost" onClick={() => setIntroOpen(true)}>
            Aufgabe
          </button>
        )}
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
              {p.type && !lib[p.type]?.primitive && (
                <span className="part-count">
                  {lib[p.type]?.loaned ? 'geliehen' : `${countGates(p.type, lib)}×NAND`}
                </span>
              )}
            </div>
          ))}
          {loanedNames.length > 0 && (
            <p className="muted small">
              Geliehene Bausteine hast du noch nicht selbst gebaut. Du kannst sie hier trotzdem ganz normal verwenden.
            </p>
          )}

          {editable && selectedNode && (
            <div className="card inspector">
              <h3>
                {selectedNode.kind === 'INPUT' ? 'Schalter' : selectedNode.kind === 'OUTPUT' ? 'Lampe' : 'Konstante'}
              </h3>
              {selectedNode.kind !== 'CONST' && (
                <label>
                  Name
                  <input
                    value={selectedNode.label ?? ''}
                    onChange={(e) => patchNode(selectedNode.id, { label: e.target.value.trim() }, false)}
                    spellCheck={false}
                  />
                </label>
              )}
              <label>
                Breite
                <select
                  value={selectedNode.width ?? 1}
                  onChange={(e) => {
                    const width = Number(e.target.value);
                    patchNode(selectedNode.id, { width: width > 1 ? width : undefined }, true);
                    setInputs((s) => ({ ...s, [selectedNode.id]: (s[selectedNode.id] ?? 0) & maskOf(width) }));
                  }}
                >
                  {[1, 2, 4, 8, MAX_WIDTH].map((w) => (
                    <option key={w} value={w}>
                      {w === 1 ? '1 Bit' : `${w} Bit (Bus)`}
                    </option>
                  ))}
                </select>
              </label>
              {selectedNode.kind === 'CONST' && (
                <label>
                  Wert
                  <input
                    type="number"
                    min={0}
                    max={maskOf(selectedNode.width ?? 1)}
                    value={selectedNode.value ?? 0}
                    onChange={(e) =>
                      patchNode(
                        selectedNode.id,
                        { value: (Number(e.target.value) || 0) & maskOf(selectedNode.width ?? 1) },
                        false,
                      )
                    }
                  />
                </label>
              )}
              {duplicateLabel && <p className="fail small">Dieser Name ist schon vergeben.</p>}
            </div>
          )}

          <div className="palette-help muted small">
            <p>
              <b>Ziehen</b> oder <b>klicken</b> fügt Bauteile hinzu.
            </p>
            <p>
              Leitung: von einem Anschluss zum anderen ziehen, oder beide nacheinander antippen. Ungefähr treffen
              reicht. Dicke Leitungen sind Busse mit mehreren Bit.
            </p>
            <p>
              Anschlüsse umsortieren: Baustein antippen, dann <b>⇅ Anschlüsse</b>.
            </p>
            <p>
              <b>Entf</b> oder der Knopf <b>Löschen</b> entfernt die Auswahl.
            </p>
            <p>
              <b>Doppelklick</b> auf einen Baustein öffnet die Schaltungsansicht.
            </p>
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
                  <button
                    className="link"
                    onClick={() => setDrill(drill.slice(0, c.depth))}
                    disabled={i === view.crumbs.length - 1}
                  >
                    {c.name}
                  </button>
                </span>
              ))}
              <span className="muted small"> (nur ansehen – Signale sind live)</span>
            </div>
          )}
          <Canvas
            key={view.path}
            ref={canvas}
            circuit={view.circuit}
            lib={lib}
            path={view.path}
            readonly={readonly}
            valueOf={valueOf}
            signalView={signalView}
            signed={signed}
            highlight={highlight}
            badWires={compiled.badWires}
            onChange={setCircuit}
            onToggleInput={toggleInput}
            onPromptInput={promptInput}
            onOpen={openNode}
            onSelect={setSelection}
          />
          {!sim.stable && (
            <div className="banner warn">
              Die Schaltung kommt nicht zur Ruhe – irgendwo schwingt ein Signal hin und her.
            </div>
          )}
          {compiled.errors.length > 0 && sim.stable && <div className="banner warn">{compiled.errors[0]}</div>}
          {toast && <div className="toast">{toast}</div>}
        </section>

        <aside className="side">
          {level && (
            <div className="card goal">
              <h3>Ziel</h3>
              <p>{level.goal}</p>
              {level.maxNand !== undefined && (
                <p className={`small ${nandNow > level.maxNand ? 'fail' : 'muted'}`}>
                  NAND-Gatter: {nandNow} von höchstens {level.maxNand}
                </p>
              )}
              {level.maxDepth !== undefined && (
                <p className={`small ${depthNow > level.maxDepth ? 'fail' : 'muted'}`}>
                  NAND-Stufen bis zum Ausgang: {depthNow} von höchstens {level.maxDepth}
                </p>
              )}
              <button className="primary wide" onClick={check}>
                Schaltung prüfen
              </button>
              <button className="ghost wide" onClick={restart} title="Beginne die Aufgabe noch einmal von vorn">
                {props.solutionLoaded ? 'Neu beginnen (ohne Lösung)' : 'Neu beginnen'}
              </button>
              {checked && !checked.passed && (
                <p className="fail">
                  {level.hideExpected
                    ? 'Deine Schaltung verhält sich noch nicht wie der geheime Baustein.'
                    : `${checked.rows.filter((r) => !r.ok).length} von ${checked.rows.length} Tests fehlgeschlagen.`}
                </p>
              )}
              {checked && !checked.passed && checked.problems.length > 0 && (
                <p className="fail small">{checked.problems[0]}</p>
              )}
              {props.completed && !checked && (
                <p className="ok small">{props.assisted ? '✓ Gelöst (mit Musterlösung)' : '✓ Bereits gelöst'}</p>
              )}
            </div>
          )}

          {level && props.completed && (
            <div className="card">
              <h3>Das Prinzip</h3>
              <p>{level.principle}</p>
              {level.cause && !success && <p className="muted">Die Ursache: {level.cause}</p>}
            </div>
          )}

          <div className={`card table-card ${introOpen ? 'covered' : ''}`}>
            <h3>{report?.kind === 'seq' ? 'Testablauf' : 'Wahrheitstabelle'}</h3>
            {canGrid && (
              <div className="segmented" role="group" aria-label="Darstellung der Tabelle">
                <button className={!grid ? 'active' : ''} onClick={() => setGrid(false)}>
                  Liste
                </button>
                <button className={grid ? 'active' : ''} onClick={() => setGrid(true)}>
                  2×2-Tafel
                </button>
              </div>
            )}
            {level && report?.kind === 'seq' ? (
              <>
                <SeqTable
                  inputs={level.inputs.map((p) => p.name)}
                  outputs={level.outputs.map((p) => p.name)}
                  rows={tableRows}
                  showActual={!!checked}
                  format={formatCell}
                />
                <p className="muted small">Die Zeilen gelten nacheinander: Jede baut auf der vorigen auf.</p>
              </>
            ) : canGrid && grid ? (
              <TruthGrid
                inputs={level ? level.inputs.map((p) => p.name) : testCompiled.inputs.map((i) => i.label)}
                outputs={level ? level.outputs.map((p) => p.name) : testCompiled.outputs.map((o) => o.label)}
                rows={
                  level
                    ? tableRows.map((r) => ({ inputs: r.inputs, expected: r.expected, actual: r.actual }))
                    : freeTable!.map((r) => ({ inputs: r.inputs, actual: r.outputs }))
                }
                current={currentRow}
                onPick={setRow}
                showActual={level ? !!checked : true}
                hideExpected={level?.hideExpected}
              />
            ) : level && report ? (
              <>
                <TruthTable
                  inputs={level.inputs.map((p) => p.name)}
                  outputs={level.outputs.map((p) => p.name)}
                  rows={tableRows.map((r) => ({ inputs: r.inputs, expected: r.expected, actual: r.actual, ok: r.ok }))}
                  current={currentRow}
                  onPick={setRow}
                  showActual={!!checked}
                  hideExpected={level.hideExpected}
                  format={formatCell}
                />
                {!report.exhaustive && (
                  <p className="muted small">
                    Zu viele Kombinationen für eine vollständige Tabelle. Geprüft werden {report.rows.length} Randfälle
                    und Stichproben, gezeigt sind die ersten {MAX_TABLE_ROWS}.
                  </p>
                )}
              </>
            ) : freeTable ? (
              <TruthTable
                inputs={testCompiled.inputs.map((i) => i.label)}
                outputs={testCompiled.outputs.map((o) => o.label)}
                rows={freeTable.map((r) => ({ inputs: r.inputs, actual: r.outputs }))}
                current={currentRow}
                onPick={setRow}
                showActual
                format={formatCell}
              />
            ) : (
              <p className="muted small">
                Für diese Schaltung gibt es keine vollständige Tabelle (zu viele Eingänge oder sie enthält ein
                Gedächtnis). Probiere sie mit den Schaltern und dem Takt aus.
              </p>
            )}
          </div>

          {hasMemory && history.samples.length > 0 && (
            <div className="card">
              <h3>Zeitverlauf</h3>
              <Timeline
                signals={signals}
                samples={history.samples}
                format={(v, width) => formatValue(v, width, signed)}
              />
              <p className="muted small">Von links nach rechts: jede Änderung beim Ausprobieren.</p>
            </div>
          )}

          {level && !success && (level.tag === 'Reparatur' || (lastCheck && !lastCheck.report.passed)) && (
            <DebugGuide
              level={level}
              report={lastCheck?.report}
              delta={lastCheck?.delta}
              changes={lastCheck ? countChanges(lastCheck.circuit, circuit) : 0}
              signed={signed}
              onPickRow={setRow}
              onShowSignals={() => setSignalView(true)}
            />
          )}

          {level && (
            <HelpPanel
              level={level}
              tier={helpTier}
              setTier={setHelpTier}
              report={checked ?? report!}
              circuit={circuit}
              lib={lib}
              stable={sim.stable}
              attempted={attempted}
              checked={!!checked}
              completed={props.completed}
              signed={signed}
              solvedAlone={props.completed && !props.assisted}
              onPickRow={setRow}
              onLoadSolution={() => {
                // Die Hilfestufe 4 ist nur nach einem Versuch erreichbar; die Markierung bleibt trotzdem ehrlich.
                setAttempted(true);
                props.onSolutionLoaded?.();
                setCircuit(cloneCircuit(level.solution), true);
                setChecked(null);
                setLastCheck(null);
                setSuccess(false);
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
            {level.tag && (
              <p>
                <span className="badge">{level.tag}</span>
              </p>
            )}
            {level.story.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
            <p className="goal-line">
              <b>Ziel:</b> {level.goal}
            </p>
            {level.method && methodById(level.method) && <MethodCard method={methodById(level.method)!} />}
            {level.prediction && !props.completed && (
              <PredictionQuestion
                prediction={level.prediction}
                choice={props.prediction}
                onChoose={(c) => props.onPredict?.(c)}
              />
            )}
            <button className="primary" onClick={() => setIntroOpen(false)}>
              Los geht's
            </button>
          </div>
        </div>
      )}

      {toolboxOpen && <Toolbox onClose={() => setToolboxOpen(false)} />}

      {success && level && (
        <div className="modal-backdrop">
          <div className="modal success">
            <h2>Geschafft!</h2>
            <p>
              Deine Schaltung besteht alle {checked?.rows.length} Tests
              {checked && !checked.exhaustive ? ' (Randfälle und Stichproben)' : ''}.
            </p>
            {checked?.depth !== undefined && (
              <p className="muted">
                Die längste Kette hat {checked.depth} NAND-Stufen, bis das Ergebnis am Ausgang steht.
              </p>
            )}
            <div className="principle">
              <span className="badge">Das steckt dahinter</span>
              <p>{level.principle}</p>
            </div>
            {level.tag === 'Reparatur' && level.cause && (
              <div className="principle">
                <span className="badge">Erklären</span>
                <p>Was war die Ursache? Sag es erst selbst in einem Satz.</p>
                {causeShown ? <p>{level.cause}</p> : <button onClick={() => setCauseShown(true)}>Vergleichen</button>}
              </div>
            )}
            {level.prediction && <PredictionResult prediction={level.prediction} choice={props.prediction} />}
            {props.assisted && (
              <p className="muted">
                Diese Aufgabe zählt als gelöst, aber du hast die Musterlösung benutzt. Versuche es später noch einmal
                allein: Mit „Neu beginnen“ startest du von vorn.
              </p>
            )}
            {props.solutionLoaded && !props.assisted && (
              <p className="muted">
                Das war die Musterlösung. Du hattest die Aufgabe schon selbst gelöst, dabei bleibt es.
              </p>
            )}
            {level.unlocks && (
              <div className="new-part">
                <span className="badge">Neuer Grundbaustein</span>
                <b>{level.unlocks.name}</b>
                <span className="muted">{level.unlocks.text}</span>
              </div>
            )}
            {improved && (
              <div className="new-part">
                <span className="badge">Sparsamer</span>
                <b>{improved.name}</b>
                <span className="muted">
                  besteht jetzt aus {countGates(improved.id, lib)} NAND-Gattern. Deine Bausteine, in denen er steckt,
                  werden mit kleiner.
                </span>
              </div>
            )}
            {level.produces && !(props.solutionLoaded && !props.assisted) && (
              <div className="new-part">
                <span className="badge">Neuer Baustein</span>
                <b>{level.produces.name}</b>
                <span className="muted">
                  besteht aus {describeParts(level.produces.id, lib)} und steht dir ab jetzt zur Verfügung.
                </span>
              </div>
            )}
            <div className="row">
              <button className="ghost" onClick={() => setSuccess(false)}>
                Hier bleiben
              </button>
              {props.nextLevel ? (
                <button className="primary" onClick={props.onNext}>
                  Weiter: {props.nextLevel.title} →
                </button>
              ) : (
                <button className="primary" onClick={props.onBack}>
                  Zur Übersicht
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
