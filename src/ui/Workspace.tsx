import { portLabel, t } from '../i18n';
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
    const crumbs: { name: string; depth: number }[] = [
      { name: level ? level.title : t('Werkstatt', 'Workshop'), depth: 0 },
    ];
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
        t(
          `${def.name} ist nur geliehen. Baue ihn in der Aufgabe „${levelTitleFor(def.id)}“ selbst, dann kannst du hineinschauen.`,
          `${def.name} is only on loan. Build it yourself in the task “${levelTitleFor(def.id)}”, then you can look inside.`,
        ),
      );
      return;
    }
    if (def.primitive && !def.circuit) {
      setToast(
        t(
          `${def.name} ist ein elementarer Baustein: ${def.description}`,
          `${def.name} is a basic part: ${def.description}`,
        ),
      );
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
      t('Wert für', 'Value for') +
        ` ${n?.label ?? ''} (${signed ? `−${2 ** (w - 1)} … ${2 ** (w - 1) - 1}` : `0 … ${maskOf(w)}`})`,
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
      hint: `${d.description ?? ''}${d.primitive ? '' : t(` Besteht aus ${describeParts(d.id, lib)}.`, ` Made of ${describeParts(d.id, lib)}.`)}`,
    });
    const constItem: PaletteItem = {
      key: 'CONST',
      kind: 'CONST',
      name: t(t('Konstante', 'Constant'), 'Constant'),
      hint: t('Ein fester Wert, z. B. dauerhaft 1', 'A fixed value, e.g. a constant 1'),
    };
    if (level)
      return level.palette
        .map((id) => (id === 'CONST' ? constItem : lib[id] ? comp(lib[id]) : null))
        .filter((x): x is PaletteItem => !!x);
    return [
      {
        key: 'IN',
        kind: 'INPUT',
        name: t('Schalter', 'Switch'),
        hint: t('Eingang der Schaltung (Breite einstellbar)', 'Input of the circuit (width adjustable)'),
      },
      {
        key: 'OUT',
        kind: 'OUTPUT',
        name: t('Lampe', 'Lamp'),
        hint: t('Ausgang der Schaltung (Breite einstellbar)', 'Output of the circuit (width adjustable)'),
      },
      {
        key: 'CONST',
        kind: 'CONST',
        name: t('Konstante', 'Constant'),
        hint: t('Ein fester Wert, z. B. dauerhaft 1', 'A fixed value, e.g. a constant 1'),
      },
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
      setToast(
        t(
          'Ein Baustein braucht mindestens einen Schalter (Eingang) und eine Lampe (Ausgang).',
          'A part needs at least one switch (input) and one lamp (output).',
        ),
      );
      return;
    }
    const labels = [...ins, ...outs].map((n) => `${n.kind}:${n.label}`);
    if (new Set(labels).size !== labels.length) {
      setToast(
        t(
          'Jeder Schalter und jede Lampe braucht einen eigenen Namen.',
          'Every switch and every lamp needs its own name.',
        ),
      );
      return;
    }
    if (testCompiled.errors.length) {
      setToast(
        t('Die Schaltung hat noch einen Fehler', 'The circuit still has an error') + `: ${testCompiled.errors[0]}`,
      );
      return;
    }
    const name = window.prompt(t('Name des neuen Bausteins', 'Name of the new part'), t('MEIN', 'MINE'));
    if (!name) return;
    const err = props.onSaveComponent(name.trim(), circuit);
    setToast(err ?? t(`„${name.trim()}“ ist jetzt in deiner Bibliothek.`, `“${name.trim()}” is now in your library.`));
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
          {level ? t('← Übersicht', '← Overview') : t('← Hauptmenü', '← Main menu')}
        </button>
        <h1>{level ? level.title : t('Freie Werkstatt', 'Free workshop')}</h1>
        <div className="spacer" />
        {hasClock && (
          <button
            className="ghost"
            onClick={pulseClock}
            title={t(
              'Taktimpuls: clk geht kurz auf 1 und wieder auf 0',
              'Clock pulse: clk goes to 1 briefly and back to 0',
            )}
          >
            ⏱ {t('Takt', 'Clock')}
          </button>
        )}
        {hasClock && (
          <button
            className={`ghost ${running ? 'pressed' : ''}`}
            aria-pressed={running}
            onClick={() => setRunning(!running)}
          >
            {running ? t('⏸ Anhalten', '⏸ Pause') : t('▶ Laufen', '▶ Run')}
          </button>
        )}
        <button className="ghost" onClick={doUndo} title={t('Rückgängig (⌘Z)', 'Undo (⌘Z)')}>
          ↶
        </button>
        <button className="ghost" onClick={doRedo} title={t('Wiederholen (⇧⌘Z)', 'Redo (⇧⌘Z)')}>
          ↷
        </button>
        {hasBus && (
          <button
            className={`ghost ${signed ? 'pressed' : ''}`}
            aria-pressed={signed}
            onClick={() => setSigned(!signed)}
            title={t(
              'Buswerte mit Vorzeichen lesen (Zweierkomplement). Die Bits bleiben gleich.',
              'Read bus values as signed (two’s complement). The bits stay the same.',
            )}
          >
            ± {t('Vorzeichen', 'Signed')}
          </button>
        )}
        <div className="segmented" role="group" aria-label={t('Ansicht', 'View')}>
          <button className={!signalView ? 'active' : ''} onClick={() => setSignalView(false)}>
            {t('Bausteinansicht', 'Part view')}
          </button>
          <button className={signalView ? 'active' : ''} onClick={() => setSignalView(true)}>
            {t('Signalansicht', 'Signal view')}
          </button>
        </div>
        <button className="ghost" onClick={() => setToolboxOpen(true)}>
          {t('Werkzeuge', 'Tools')}
        </button>
        {level && (
          <button className="ghost" onClick={() => setIntroOpen(true)}>
            {t('Aufgabe', 'Task')}
          </button>
        )}
      </header>

      <div className="main">
        <aside className="palette">
          <h3>{t('Bauteile', 'Parts')}</h3>
          {palette.length === 0 && (
            <p className="muted small">
              {t('In dieser Aufgabe brauchst du nur Leitungen.', 'This task only needs wires.')}
            </p>
          )}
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
              {t(
                'Geliehene Bausteine hast du noch nicht selbst gebaut. Du kannst sie hier trotzdem ganz normal verwenden.',
                'You have not built the borrowed parts yet. You can still use them here as usual.',
              )}
            </p>
          )}

          {editable && selectedNode && (
            <div className="card inspector">
              <h3>
                {selectedNode.kind === 'INPUT'
                  ? t('Schalter', 'Switch')
                  : selectedNode.kind === 'OUTPUT'
                    ? t('Lampe', 'Lamp')
                    : t('Konstante', 'Constant')}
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
                {t('Breite', 'Width')}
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
                  {t('Wert', 'Value')}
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
              {duplicateLabel && (
                <p className="fail small">{t('Dieser Name ist schon vergeben.', 'This name is already taken.')}</p>
              )}
            </div>
          )}

          <div className="palette-help muted small">
            <p>{t('Ziehen oder klicken fügt Bauteile hinzu.', 'Drag or click to add parts.')}</p>
            <p>
              {t(
                'Leitung: von einem Anschluss zum anderen ziehen, oder beide nacheinander antippen. Ungefähr treffen reicht. Dicke Leitungen sind Busse mit mehreren Bit.',
                'Wires: drag from one terminal to another, or tap both one after the other. Roughly is good enough. Thick wires are buses with several bits.',
              )}
            </p>
            <p>
              {t(
                'Anschlüsse umsortieren: Baustein antippen, dann ⇅ Anschlüsse.',
                'Reorder terminals: tap a part, then ⇅ Terminals.',
              )}
            </p>
            <p>
              {t(
                'Entf oder der Knopf Löschen entfernt die Auswahl.',
                'Del or the Delete button removes the selection.',
              )}
            </p>
            <p>
              {t(
                'Doppelklick auf einen Baustein öffnet die Schaltungsansicht.',
                'Double-click a part to open its circuit.',
              )}
            </p>
          </div>
          {!level && (
            <div className="palette-actions">
              <button onClick={saveAsComponent}>{t('Als Baustein speichern', 'Save as part')}</button>
              <button
                className="ghost"
                onClick={() =>
                  window.confirm(t('Arbeitsfläche leeren?', 'Clear the workspace?')) &&
                  setCircuit({ nodes: [], wires: [] }, true)
                }
              >
                {t('Leeren', 'Clear')}
              </button>
            </div>
          )}
        </aside>

        <section className="stage">
          {drill.length > 0 && (
            <div className="breadcrumbs">
              <span className="muted">{t('Schaltungsansicht:', 'Circuit view:')}</span>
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
              <span className="muted small">
                {' '}
                {t('(nur ansehen – Signale sind live)', '(view only – signals are live)')}
              </span>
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
              {t(
                'Die Schaltung kommt nicht zur Ruhe – irgendwo schwingt ein Signal hin und her.',
                'The circuit does not settle – somewhere a signal keeps flipping back and forth.',
              )}
            </div>
          )}
          {compiled.errors.length > 0 && sim.stable && <div className="banner warn">{compiled.errors[0]}</div>}
          {toast && <div className="toast">{toast}</div>}
        </section>

        <aside className="side">
          {level && (
            <div className="card goal">
              <h3>{t('Ziel', 'Goal')}</h3>
              <p>{level.goal}</p>
              {level.maxNand !== undefined && (
                <p className={`small ${nandNow > level.maxNand ? 'fail' : 'muted'}`}>
                  {t('NAND-Gatter', 'NAND gates')}: {nandNow} {t('von höchstens', 'of at most')} {level.maxNand}
                </p>
              )}
              {level.maxDepth !== undefined && (
                <p className={`small ${depthNow > level.maxDepth ? 'fail' : 'muted'}`}>
                  {t('NAND-Stufen bis zum Ausgang', 'NAND stages to the output')}: {depthNow}{' '}
                  {t('von höchstens', 'of at most')} {level.maxDepth}
                </p>
              )}
              <button className="primary wide" onClick={check}>
                {t('Schaltung prüfen', 'Check circuit')}
              </button>
              <button
                className="ghost wide"
                onClick={restart}
                title={t('Beginne die Aufgabe noch einmal von vorn', 'Start the task again from scratch')}
              >
                {props.solutionLoaded
                  ? t('Neu beginnen (ohne Lösung)', 'Start over (without solution)')
                  : t('Neu beginnen', 'Start over')}
              </button>
              {checked && !checked.passed && (
                <p className="fail">
                  {level.hideExpected
                    ? t(
                        'Deine Schaltung verhält sich noch nicht wie der geheime Baustein.',
                        'Your circuit does not behave like the secret part yet.',
                      )
                    : t(
                        `${checked.rows.filter((r) => !r.ok).length} von ${checked.rows.length} Tests fehlgeschlagen.`,
                        `${checked.rows.filter((r) => !r.ok).length} of ${checked.rows.length} tests failed.`,
                      )}
                </p>
              )}
              {checked && !checked.passed && checked.problems.length > 0 && (
                <p className="fail small">{checked.problems[0]}</p>
              )}
              {props.completed && !checked && (
                <p className="ok small">
                  {props.assisted
                    ? t('✓ Gelöst (mit Musterlösung)', '✓ Solved (with sample solution)')
                    : t('✓ Bereits gelöst', '✓ Already solved')}
                </p>
              )}
            </div>
          )}

          {level && props.completed && (
            <div className="card">
              <h3>{t('Das Prinzip', 'The principle')}</h3>
              <p>{level.principle}</p>
              {level.cause && !success && (
                <p className="muted">
                  {t('Die Ursache', 'The cause')}: {level.cause}
                </p>
              )}
            </div>
          )}

          <div className={`card table-card ${introOpen ? 'covered' : ''}`}>
            <h3>{report?.kind === 'seq' ? t('Testablauf', 'Test sequence') : t('Wahrheitstabelle', 'Truth table')}</h3>
            {canGrid && (
              <div className="segmented" role="group" aria-label={t('Darstellung der Tabelle', 'Table layout')}>
                <button className={!grid ? 'active' : ''} onClick={() => setGrid(false)}>
                  {t('Liste', 'List')}
                </button>
                <button className={grid ? 'active' : ''} onClick={() => setGrid(true)}>
                  {t('2×2-Tafel', '2×2 grid')}
                </button>
              </div>
            )}
            {level && report?.kind === 'seq' ? (
              <>
                <SeqTable
                  inputs={level.inputs.map((p) => portLabel(p.name))}
                  outputs={level.outputs.map((p) => portLabel(p.name))}
                  rows={tableRows}
                  showActual={!!checked}
                  format={formatCell}
                />
                <p className="muted small">
                  {t(
                    'Die Zeilen gelten nacheinander: Jede baut auf der vorigen auf.',
                    'The rows apply one after the other: each builds on the one before.',
                  )}
                </p>
              </>
            ) : canGrid && grid ? (
              <TruthGrid
                inputs={level ? level.inputs.map((p) => portLabel(p.name)) : testCompiled.inputs.map((i) => i.label)}
                outputs={level ? level.outputs.map((p) => portLabel(p.name)) : testCompiled.outputs.map((o) => o.label)}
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
                  inputs={level.inputs.map((p) => portLabel(p.name))}
                  outputs={level.outputs.map((p) => portLabel(p.name))}
                  rows={tableRows.map((r) => ({ inputs: r.inputs, expected: r.expected, actual: r.actual, ok: r.ok }))}
                  current={currentRow}
                  onPick={setRow}
                  showActual={!!checked}
                  hideExpected={level.hideExpected}
                  format={formatCell}
                />
                {!report.exhaustive && (
                  <p className="muted small">
                    {t(
                      `Zu viele Kombinationen für eine vollständige Tabelle. Geprüft werden ${report.rows.length} Randfälle und Stichproben.`,
                      `Too many combinations for a complete table. ${report.rows.length} edge cases and samples are checked.`,
                    )}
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
                {t(
                  'Für diese Schaltung gibt es keine vollständige Tabelle (zu viele Eingänge oder sie enthält ein Gedächtnis). Probiere sie mit den Schaltern und dem Takt aus.',
                  'There is no complete table for this circuit (too many inputs, or it contains memory). Try it with the switches and the clock.',
                )}
              </p>
            )}
          </div>

          {hasMemory && history.samples.length > 0 && (
            <div className="card">
              <h3>{t('Zeitverlauf', 'Timeline')}</h3>
              <Timeline
                signals={signals}
                samples={history.samples}
                format={(v, width) => formatValue(v, width, signed)}
              />
              <p className="muted small">
                {t(
                  'Von links nach rechts: jede Änderung beim Ausprobieren.',
                  'From left to right: every change while you try things.',
                )}
              </p>
            </div>
          )}

          {level && !success && (level.tag === t('Reparatur', 'Repair') || (lastCheck && !lastCheck.report.passed)) && (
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
              <b>{t('Ziel', 'Goal')}:</b> {level.goal}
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
              {t("Los geht's", "Let's go")}
            </button>
          </div>
        </div>
      )}

      {toolboxOpen && <Toolbox onClose={() => setToolboxOpen(false)} />}

      {success && level && (
        <div className="modal-backdrop">
          <div className="modal success">
            <h2>{t('Geschafft!', 'Solved!')}</h2>
            <p>
              {t(
                `Deine Schaltung besteht alle ${checked?.rows.length} Tests`,
                `Your circuit passes all ${checked?.rows.length} tests`,
              )}
              {checked && !checked.exhaustive ? t(' (Randfälle und Stichproben)', ' (edge cases and samples)') : ''}.
            </p>
            {checked?.depth !== undefined && (
              <p className="muted">
                {t(
                  `Die längste Kette hat ${checked.depth} NAND-Stufen, bis das Ergebnis am Ausgang steht.`,
                  `The longest chain has ${checked.depth} NAND stages before the result is at the output.`,
                )}
              </p>
            )}
            <div className="principle">
              <span className="badge">{t('Das steckt dahinter', 'What is behind it')}</span>
              <p>{level.principle}</p>
            </div>
            {level.tag === t('Reparatur', 'Repair') && level.cause && (
              <div className="principle">
                <span className="badge">{t('Erklären', 'Explain')}</span>
                <p>
                  {t(
                    'Was war die Ursache? Sag es erst selbst in einem Satz.',
                    'What was the cause? Say it yourself in one sentence first.',
                  )}
                </p>
                {causeShown ? (
                  <p>{level.cause}</p>
                ) : (
                  <button onClick={() => setCauseShown(true)}>{t('Vergleichen', 'Compare')}</button>
                )}
              </div>
            )}
            {level.prediction && <PredictionResult prediction={level.prediction} choice={props.prediction} />}
            {props.assisted && (
              <p className="muted">
                {t(
                  'Diese Aufgabe zählt als gelöst, aber du hast die Musterlösung benutzt. Versuche es später noch einmal allein: Mit „Neu beginnen“ startest du von vorn.',
                  'This task counts as solved, but you used the sample solution. Try it again on your own later: “Start over” begins from scratch.',
                )}
              </p>
            )}
            {props.solutionLoaded && !props.assisted && (
              <p className="muted">
                {t(
                  'Das war die Musterlösung. Du hattest die Aufgabe schon selbst gelöst, dabei bleibt es.',
                  'That was the sample solution. You had already solved the task yourself, and that stays.',
                )}
              </p>
            )}
            {level.unlocks && (
              <div className="new-part">
                <span className="badge">{t('Neuer Grundbaustein', 'New basic part')}</span>
                <b>{level.unlocks.name}</b>
                <span className="muted">{level.unlocks.text}</span>
              </div>
            )}
            {improved && (
              <div className="new-part">
                <span className="badge">{t('Sparsamer', 'Thriftier')}</span>
                <b>{improved.name}</b>
                <span className="muted">
                  {t(
                    `besteht jetzt aus ${countGates(improved.id, lib)} NAND-Gattern. Deine Bausteine, in denen er steckt, werden mit kleiner.`,
                    `now consists of ${countGates(improved.id, lib)} NAND gates. Your parts that contain it shrink with it.`,
                  )}
                </span>
              </div>
            )}
            {level.produces && !(props.solutionLoaded && !props.assisted) && (
              <div className="new-part">
                <span className="badge">{t('Neuer Baustein', 'New part')}</span>
                <b>{level.produces.name}</b>
                <span className="muted">
                  {t(
                    `besteht aus ${describeParts(level.produces.id, lib)} und steht dir ab jetzt zur Verfügung.`,
                    `is made of ${describeParts(level.produces.id, lib)} and is yours to use from now on.`,
                  )}
                </span>
              </div>
            )}
            <div className="row">
              <button className="ghost" onClick={() => setSuccess(false)}>
                {t('Hier bleiben', 'Stay here')}
              </button>
              {props.nextLevel ? (
                <button className="primary" onClick={props.onNext}>
                  {t('Weiter', 'Next')}: {props.nextLevel.title} →
                </button>
              ) : (
                <button className="primary" onClick={props.onBack}>
                  {t('Zur Übersicht', 'To the overview')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
