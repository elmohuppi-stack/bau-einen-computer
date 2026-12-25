import { portLabel, t } from '../i18n';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { pinKey } from '../engine/compile';
import { formatValue } from '../engine/format';
import {
  movePin,
  nearestPin,
  nodeAt,
  nodeSize,
  pinCounts,
  pinPos,
  pinUnderPointer,
  pinWidth,
  type PinHit,
} from '../engine/layout';
import { NodeView } from './NodeView';
import { newId, type Circuit, type CNode, type Library, type NodeKind, type Wire } from '../engine/types';

export interface CanvasHandle {
  addNode(kind: NodeKind, type?: string, at?: { x: number; y: number }): void;
  fit(): void;
  /** Startet das Ziehen eines Bauteils aus der Bauteilleiste. */
  beginPlace(kind: NodeKind, type: string | undefined, clientX: number, clientY: number): void;
}

interface Placing {
  kind: NodeKind;
  type?: string;
  sx: number;
  sy: number;
  x: number;
  y: number;
  moved: boolean;
}

/** Zieh-Vorschau: derselbe Knoten wie auf dem Brett, in der aktuellen Zoomstufe, am Mauszeiger zentriert. */
function PlaceGhost({ place, lib, k }: { place: Placing; lib: Library; k: number }) {
  const node: CNode = { id: 'ghost', kind: place.kind, type: place.type, x: 0, y: 0 };
  if (place.kind === 'INPUT') node.label = 'a';
  if (place.kind === 'OUTPUT') node.label = 'out';
  if (place.kind === 'CONST') node.value = 1;
  const { w, h } = nodeSize(node, lib);
  return (
    <svg className="place-ghost">
      <g transform={`translate(${place.x - (w * k) / 2} ${place.y - (h * k) / 2}) scale(${k})`}>
        <NodeView node={node} lib={lib} val={() => undefined} ghost />
      </g>
    </svg>
  );
}

interface Props {
  circuit: Circuit;
  lib: Library;
  /** Pfad der angezeigten Ebene ("" = oberste Ebene, sonst "n1/n7/"). */
  path: string;
  readonly: boolean;
  valueOf: (key: string) => number | undefined;
  /** Signalansicht: Werte an allen Pins und animierter Signalfluss. */
  signalView: boolean;
  /** Buswerte mit Vorzeichen anzeigen. */
  signed: boolean;
  highlight: Set<string>;
  /** Leitungen mit falscher Breite (rot). */
  badWires: Set<string>;
  onChange: (c: Circuit, record: boolean) => void;
  /** Klick auf einen Schalter: bei 1 Bit umlegen, bei einem Bus um delta (−1/+1) ändern. */
  onToggleInput: (nodeId: string, delta: number) => void;
  /** Doppelklick auf einen Bus-Schalter: Wert eingeben. */
  onPromptInput: (nodeId: string) => void;
  onOpen: (nodeId: string) => void;
  onSelect?: (sel: Sel) => void;
}

export type Sel = { type: 'node' | 'wire'; id: string } | null;

type Drag =
  | { mode: 'pan'; sx: number; sy: number; vx: number; vy: number; moved: boolean }
  | { mode: 'node'; id: string; dx: number; dy: number; sx: number; sy: number; moved: boolean }
  | { mode: 'wire'; from: PinHit; sx: number; sy: number; moved: boolean }
  | { mode: 'arrange'; from: PinHit; moved: boolean };

/** Fangweite in Bildschirm-Pixeln: Ein Finger trifft gröber als eine Maus und verdeckt das Ziel. */
const REACH = { mouse: 22, touch: 36 };

const GRID = 10;
const snap = (v: number) => Math.round(v / GRID) * GRID;

function wirePath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = Math.max(30, Math.abs(x2 - x1) / 2);
  return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
}

export const Canvas = forwardRef<CanvasHandle, Props>(function Canvas(props, ref) {
  const { circuit, lib, path, readonly, valueOf, signalView, signed, highlight, badWires } = props;
  const svgRef = useRef<SVGSVGElement>(null);
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const [sel, setSelState] = useState<Sel>(null);
  /** Bauteil, dessen Anschlüsse gerade umsortiert werden. */
  const [arranging, setArranging] = useState<string | null>(null);
  const setSel = useCallback((s: Sel) => {
    setSelState(s);
    setArranging((id) => (s?.type === 'node' && s.id === id ? id : null));
    latestRef.current.onSelect?.(s);
  }, []);
  const [temp, setTemp] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const drag = useRef<Drag | null>(null);
  /** Angetippter Anschluss, der auf sein Gegenstück wartet. */
  const [armed, setArmed] = useState<PinHit | null>(null);
  /** Anschluss, an dem die gezogene Leitung beim Loslassen landet. */
  const [target, setTarget] = useState<PinHit | null>(null);
  const [place, setPlace] = useState<Placing | null>(null);
  const lastClick = useRef<{ id: string; t: number } | null>(null);
  const latestRef = useRef(props);
  const viewRef = useRef(view);
  useEffect(() => {
    latestRef.current = props;
  }, [props]);
  useEffect(() => {
    viewRef.current = view;
  }, [view]);

  const toWorld = useCallback((clientX: number, clientY: number) => {
    const r = svgRef.current!.getBoundingClientRect();
    const v = viewRef.current;
    return { x: (clientX - r.left - v.x) / v.k, y: (clientY - r.top - v.y) / v.k };
  }, []);

  const fit = useCallback(() => {
    const svg = svgRef.current;
    const { circuit: c, lib: l } = latestRef.current;
    if (!svg) return;
    const W = svg.clientWidth || 800;
    const H = svg.clientHeight || 600;
    if (c.nodes.length === 0) {
      setView({ x: 0, y: 0, k: 1 });
      return;
    }
    let x0 = Infinity,
      y0 = Infinity,
      x1 = -Infinity,
      y1 = -Infinity;
    for (const n of c.nodes) {
      const s = nodeSize(n, l);
      x0 = Math.min(x0, n.x);
      y0 = Math.min(y0, n.y);
      x1 = Math.max(x1, n.x + s.w);
      y1 = Math.max(y1, n.y + s.h);
    }
    const pad = 50;
    const k = Math.min(1.4, Math.max(W < 600 ? 0.4 : 0.55, Math.min(W / (x1 - x0 + pad * 2), H / (y1 - y0 + pad * 2))));
    setView({
      k,
      x: Math.max(20 - x0 * k, (W - (x1 - x0) * k) / 2 - x0 * k),
      y: Math.max(20 - y0 * k, (H - (y1 - y0) * k) / 2 - y0 * k),
    });
  }, []);

  useEffect(() => {
    fit();
  }, [fit]);

  useEffect(() => {
    const svg = svgRef.current!;
    const ro = new ResizeObserver(() => fit());
    ro.observe(svg);
    return () => ro.disconnect();
  }, [fit]);

  const addNode = useCallback(
    (kind: NodeKind, type?: string, at?: { x: number; y: number }) => {
      const { circuit: c, onChange } = latestRef.current;
      let pos = at;
      if (!pos) {
        const svg = svgRef.current!;
        const center = toWorld(
          svg.getBoundingClientRect().left + svg.clientWidth / 2,
          svg.getBoundingClientRect().top + svg.clientHeight / 2,
        );
        const off = (c.nodes.length % 6) * 18;
        pos = { x: center.x - 55 + off, y: center.y - 30 + off };
      }
      const node: CNode = { id: newId('n'), kind, type, x: snap(pos.x), y: snap(pos.y) };
      if (kind === 'INPUT' || kind === 'OUTPUT') {
        const used = new Set(c.nodes.filter((n) => n.kind === kind).map((n) => n.label));
        let label = '';
        if (kind === 'INPUT') {
          for (let i = 0; i < 26 && !label; i++)
            if (!used.has(String.fromCharCode(97 + i))) label = String.fromCharCode(97 + i);
          if (!label) label = `in${used.size}`;
        } else {
          label = 'out';
          for (let i = 2; used.has(label); i++) label = `out${i}`;
        }
        node.label = label;
      } else if (kind === 'CONST') {
        node.value = 1;
      }
      onChange({ ...c, nodes: [...c.nodes, node] }, true);
      setSel({ type: 'node', id: node.id });
    },
    [toWorld, setSel],
  );

  const deletable =
    !readonly &&
    !!sel &&
    (sel.type === 'wire'
      ? circuit.wires.some((w) => w.id === sel.id)
      : circuit.nodes.some((n) => n.id === sel.id && !n.fixed));

  const deleteSelection = useCallback(() => {
    if (!sel || !deletable) return;
    const { circuit: c, onChange } = latestRef.current;
    if (sel.type === 'wire') {
      onChange({ ...c, wires: c.wires.filter((w) => w.id !== sel.id) }, true);
    } else {
      onChange(
        {
          nodes: c.nodes.filter((n) => n.id !== sel.id),
          wires: c.wires.filter((w) => w.from.node !== sel.id && w.to.node !== sel.id),
        },
        true,
      );
    }
    setSel(null);
  }, [sel, deletable, setSel]);

  // Löschen per Tastatur
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!deletable) return;
      const t = e.target as HTMLElement | null;
      if (!t || typeof t.closest !== 'function') return;
      if (t.closest('input, textarea, select, button, [contenteditable="true"]')) return;
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      deleteSelection();
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [deletable, deleteSelection]);

  // Zoomen mit dem Mausrad (nicht-passiver Listener, damit die Seite nicht scrollt)
  useEffect(() => {
    const svg = svgRef.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = svg.getBoundingClientRect();
      const mx = e.clientX - r.left;
      const my = e.clientY - r.top;
      setView((v) => {
        const k = Math.min(3, Math.max(0.2, v.k * Math.exp(-e.deltaY * 0.0015)));
        return { k, x: mx - ((mx - v.x) * k) / v.k, y: my - ((my - v.y) * k) / v.k };
      });
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, []);

  const capture = (e: React.PointerEvent) => svgRef.current!.setPointerCapture(e.pointerId);

  const onBgDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    capture(e);
    drag.current = { mode: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y, moved: false };
  };

  const onNodeDown = (e: React.PointerEvent, n: CNode) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    capture(e);
    setSel({ type: 'node', id: n.id });
    const p = toWorld(e.clientX, e.clientY);
    drag.current = { mode: 'node', id: n.id, dx: p.x - n.x, dy: p.y - n.y, sx: e.clientX, sy: e.clientY, moved: false };
  };

  const reachOf = (e: React.PointerEvent) =>
    (e.pointerType === 'mouse' ? REACH.mouse : REACH.touch) / viewRef.current.k;

  /**
   * Wohin führt die Leitung von `from`, wenn man an dieser Stelle loslässt? Der nächste passende
   * Anschluss in Fangweite, sonst der nächste des Bauteils darunter (freie Eingänge zuerst).
   */
  const findTarget = (from: PinHit, e: React.PointerEvent): PinHit | undefined => {
    const { circuit: c } = latestRef.current;
    const p = toWorld(e.clientX, e.clientY);
    const fits = (h: PinHit) => h.dir !== from.dir && h.node !== from.node;
    // Rückkopplung aufs eigene Bauteil bleibt möglich, aber nur, wenn man den Anschluss selbst trifft.
    const exact = nearestPin(c.nodes, lib, p.x, p.y, reachOf(e), (h) => h.dir !== from.dir);
    if (exact) return exact;
    const under = nodeAt(c.nodes, lib, p.x, p.y);
    if (!under) return undefined;
    const free = (h: PinHit) => h.dir === 'o' || !c.wires.some((w) => w.to.node === h.node && w.to.pin === h.pin);
    return (
      nearestPin([under], lib, p.x, p.y, Infinity, (h) => fits(h) && free(h)) ??
      nearestPin([under], lib, p.x, p.y, Infinity, fits)
    );
  };

  const connect = (a: PinHit, b: PinHit) => {
    const from = a.dir === 'o' ? { node: a.node, pin: a.pin } : { node: b.node, pin: b.pin };
    const to = a.dir === 'o' ? { node: b.node, pin: b.pin } : { node: a.node, pin: a.pin };
    const { circuit: c, onChange } = latestRef.current;
    // Ein Eingang kann nur von einer Leitung gespeist werden: alte Leitung ersetzen.
    const wires = c.wires.filter((w) => !(w.to.node === to.node && w.to.pin === to.pin));
    const wire: Wire = { id: newId('w'), from, to };
    onChange({ ...c, wires: [...wires, wire] }, true);
  };

  /** Läuft vor den Knoten (Capture-Phase): Ein Anschluss in der Nähe hat Vorrang. */
  const onPinCapture = (e: React.PointerEvent) => {
    if (e.button !== 0 || readonly || !e.isPrimary) return;
    if ((e.target as Element).closest('.bus-step')) return;
    const { circuit: c } = latestRef.current;
    const p = toWorld(e.clientX, e.clientY);
    const hit = pinUnderPointer(c.nodes, lib, p.x, p.y, reachOf(e));

    const sorting = c.nodes.find((n) => n.id === arranging);
    const grabbed = sorting && nearestPin([sorting], lib, p.x, p.y, reachOf(e));
    if (grabbed) {
      e.stopPropagation();
      capture(e);
      drag.current = { mode: 'arrange', from: grabbed, moved: false };
      setTarget(grabbed);
      return;
    }

    if (armed && c.nodes.some((n) => n.id === armed.node)) {
      const other = hit ?? (nodeAt(c.nodes, lib, p.x, p.y) ? findTarget(armed, e) : undefined);
      if (other && other.dir !== armed.dir) {
        e.stopPropagation();
        connect(armed, other);
        setArmed(null);
        return;
      }
      // Derselbe Anschluss hebt die Auswahl auf, ein anderer derselben Seite übernimmt sie.
      if (hit && hit.node === armed.node && hit.pin === armed.pin && hit.dir === armed.dir) {
        e.stopPropagation();
        setArmed(null);
        return;
      }
    }

    if (!hit) return;
    e.stopPropagation();
    capture(e);
    setArmed(null);
    setSel(null);
    drag.current = { mode: 'wire', from: hit, sx: e.clientX, sy: e.clientY, moved: false };
    setTemp({ x1: hit.x, y1: hit.y, x2: hit.x, y2: hit.y });
  };

  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (d.mode === 'pan') {
      if (Math.abs(e.clientX - d.sx) + Math.abs(e.clientY - d.sy) > 3) d.moved = true;
      setView((v) => ({ ...v, x: d.vx + e.clientX - d.sx, y: d.vy + e.clientY - d.sy }));
    } else if (d.mode === 'node') {
      if (readonly) return;
      if (!d.moved && Math.abs(e.clientX - d.sx) + Math.abs(e.clientY - d.sy) < 4) return;
      const first = !d.moved;
      d.moved = true;
      const p = toWorld(e.clientX, e.clientY);
      const { circuit: c, onChange } = latestRef.current;
      const x = snap(p.x - d.dx);
      const y = snap(p.y - d.dy);
      onChange({ ...c, nodes: c.nodes.map((n) => (n.id === d.id ? { ...n, x, y } : n)) }, first);
    } else if (d.mode === 'arrange') {
      const { circuit: c, onChange } = latestRef.current;
      const node = c.nodes.find((n) => n.id === d.from.node);
      if (!node) return;
      const p = toWorld(e.clientX, e.clientY);
      const next = movePin(node, lib, d.from.dir, d.from.pin, p.y);
      if (next === node) return;
      onChange({ ...c, nodes: c.nodes.map((n) => (n.id === next.id ? next : n)) }, !d.moved);
      d.moved = true;
      setTarget({ ...d.from, ...pinPos(next, lib, d.from.dir, d.from.pin) });
    } else {
      // Ein Antippen mit leicht wackelndem Finger ist noch kein Ziehen.
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 8) return;
      d.moved = true;
      const hit = findTarget(d.from, e);
      const p = hit ?? toWorld(e.clientX, e.clientY);
      setTarget(hit ?? null);
      // Gezogen wird immer von links nach rechts gezeichnet, auch wenn man am Eingang beginnt.
      setTemp(
        d.from.dir === 'o'
          ? { x1: d.from.x, y1: d.from.y, x2: p.x, y2: p.y }
          : { x1: p.x, y1: p.y, x2: d.from.x, y2: d.from.y },
      );
    }
  };

  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.mode === 'pan') {
      if (!d.moved) setSel(null);
    } else if (d.mode === 'node') {
      if (!d.moved) {
        const n = latestRef.current.circuit.nodes.find((x) => x.id === d.id);
        if (!n) return;
        // Doppelklick selbst erkennen (Pointer-Capture verhindert native dblclick-Events).
        const now = performance.now();
        const dbl = lastClick.current?.id === n.id && now - lastClick.current.t < 350;
        lastClick.current = dbl ? null : { id: n.id, t: now };
        if (n.kind === 'INPUT' && !readonly && (n.width ?? 1) === 1) {
          latestRef.current.onToggleInput(n.id, 1);
        }
        if (dbl) {
          if (n.kind === 'COMP') latestRef.current.onOpen(n.id);
          else if (n.kind === 'INPUT' && (n.width ?? 1) > 1 && !readonly) latestRef.current.onPromptInput(n.id);
        }
      }
    } else if (d.mode === 'arrange') {
      setTarget(null);
    } else {
      setTemp(null);
      setTarget(null);
      if (!d.moved) {
        setArmed(d.from);
        return;
      }
      const hit = findTarget(d.from, e);
      if (hit) connect(d.from, hit);
    }
  };

  const onCancel = () => {
    drag.current = null;
    setTemp(null);
    setTarget(null);
  };

  // --- Bauteil aus der Leiste auf das Brett ziehen ---
  // Eigene Zieh-Logik statt HTML5-Drag&Drop, damit die Vorschau exakt so aussieht
  // (Form und Zoomstufe) wie der Baustein, der danach auf dem Brett liegt.
  const beginPlace = useCallback(
    (kind: NodeKind, type: string | undefined, clientX: number, clientY: number) => {
      // Listener sofort registrieren, damit auch ein sehr schneller Klick erkannt wird.
      let p: Placing = { kind, type, sx: clientX, sy: clientY, x: clientX, y: clientY, moved: false };
      setPlace(p);
      const cleanup = () => {
        window.removeEventListener('pointermove', onMovePlace);
        window.removeEventListener('pointerup', onUpPlace);
        window.removeEventListener('pointercancel', onCancel);
        setPlace(null);
        document.body.classList.remove('placing');
      };
      const onMovePlace = (e: PointerEvent) => {
        const moved = p.moved || Math.abs(e.clientX - p.sx) + Math.abs(e.clientY - p.sy) > 4;
        p = { ...p, x: e.clientX, y: e.clientY, moved };
        if (moved) document.body.classList.add('placing');
        setPlace(p);
      };
      const onUpPlace = (e: PointerEvent) => {
        cleanup();
        if (latestRef.current.readonly) return;
        if (!p.moved) {
          addNode(kind, type); // einfacher Klick: in der Mitte einfügen
          return;
        }
        const r = svgRef.current!.getBoundingClientRect();
        const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
        if (!inside) return;
        const w = toWorld(e.clientX, e.clientY);
        const size = nodeSize({ id: '', kind, type, x: 0, y: 0 }, latestRef.current.lib);
        addNode(kind, type, { x: w.x - size.w / 2, y: w.y - size.h / 2 });
      };
      const onCancel = () => cleanup();
      window.addEventListener('pointermove', onMovePlace);
      window.addEventListener('pointerup', onUpPlace);
      window.addEventListener('pointercancel', onCancel);
    },
    [addNode, toWorld],
  );

  useImperativeHandle(ref, () => ({ addNode, fit, beginPlace }), [addNode, fit, beginPlace]);

  const val = (node: string, dir: 'i' | 'o', pin: number) => valueOf(pinKey(path, node, dir, pin));
  const nodeById = new Map(circuit.nodes.map((n) => [n.id, n]));

  const selectedNode = sel?.type === 'node' ? nodeById.get(sel.id) : undefined;
  const sortable =
    !readonly &&
    selectedNode?.kind === 'COMP' &&
    Math.max(pinCounts(selectedNode, lib).ins, pinCounts(selectedNode, lib).outs) > 1;
  const isArranging = sortable && arranging === selectedNode?.id;

  const pinName = (h: PinHit) => {
    const n = nodeById.get(h.node);
    if (!n) return '';
    if (n.kind !== 'COMP') return n.label ? portLabel(n.label) : t('Konstante', 'Constant');
    const def = lib[n.type ?? ''];
    const port = (h.dir === 'i' ? def?.inputs : def?.outputs)?.[h.pin];
    return `${def?.name ?? '?'} · ${h.dir === 'i' ? t('Eingang', 'input') : t('Ausgang', 'output')} ${portLabel(port?.name ?? '')}`;
  };
  // Eine Markierung für einen Anschluss, den es nicht mehr gibt (gelöscht, andere Ebene), verschwindet.
  const marked = [armed, target].filter((h): h is PinHit => !!h && !readonly && nodeById.has(h.node));
  const hint = isArranging
    ? t('Anschlüsse nach oben oder unten ziehen', 'Drag terminals up or down')
    : target
      ? `→ ${pinName(target)}`
      : marked.length
        ? t(
            `${pinName(marked[0])} gewählt – tippe das Gegenstück an`,
            `${pinName(marked[0])} selected – tap the other end`,
          )
        : null;

  return (
    <div className="canvas-wrap">
      <svg
        ref={svgRef}
        className={`canvas ${signalView ? 'signal-view' : ''}`}
        onPointerDownCapture={onPinCapture}
        onPointerDown={onBgDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onCancel}
      >
        <defs>
          <pattern
            id="grid"
            width={20 * view.k}
            height={20 * view.k}
            patternUnits="userSpaceOnUse"
            x={view.x}
            y={view.y}
          >
            <circle cx={1} cy={1} r={1} className="grid-dot" />
          </pattern>
          <filter id="glow" x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation="5" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" />
        <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
          {circuit.wires.map((w) => {
            const a = nodeById.get(w.from.node);
            const b = nodeById.get(w.to.node);
            if (!a || !b) return null;
            const p1 = pinPos(a, lib, 'o', w.from.pin);
            const p2 = pinPos(b, lib, 'i', w.to.pin);
            const v = val(w.from.node, 'o', w.from.pin);
            const width = pinWidth(a, lib, 'o', w.from.pin);
            const d = wirePath(p1.x, p1.y, p2.x, p2.y);
            const selected = sel?.type === 'wire' && sel.id === w.id;
            const state = v === undefined ? 'unknown' : v === 0 ? 'off' : 'on';
            const bad = badWires.has(w.id) && path === '';
            return (
              <g
                key={w.id}
                className={`wire ${state} ${width > 1 ? 'bus' : ''} ${bad ? 'bad' : ''} ${selected ? 'selected' : ''}`}
              >
                <path
                  d={d}
                  className="wire-hit"
                  onPointerDown={(e) => {
                    if (readonly) return;
                    e.stopPropagation();
                    setSel({ type: 'wire', id: w.id });
                  }}
                />
                <path d={d} className="wire-line" />
                {signalView && v !== undefined && v !== 0 && width === 1 && <path d={d} className="wire-flow" />}
                {width > 1 && v !== undefined && (
                  <g className="bus-badge" pointerEvents="none">
                    <rect x={(p1.x + p2.x) / 2 - 18} y={(p1.y + p2.y) / 2 - 9} width={36} height={18} rx={9} />
                    <text x={(p1.x + p2.x) / 2} y={(p1.y + p2.y) / 2 + 4} textAnchor="middle">
                      {formatValue(v, width, signed)}
                    </text>
                  </g>
                )}
                {bad && (
                  <text
                    x={(p1.x + p2.x) / 2}
                    y={(p1.y + p2.y) / 2 - 14}
                    textAnchor="middle"
                    className="bad-label"
                    pointerEvents="none"
                  >
                    {width} ≠ {pinWidth(b, lib, 'i', w.to.pin)} Bit
                  </text>
                )}
              </g>
            );
          })}
          {temp && <path d={wirePath(temp.x1, temp.y1, temp.x2, temp.y2)} className="wire-temp" />}

          {circuit.nodes.map((n) => (
            <NodeView
              key={n.id}
              node={n}
              lib={lib}
              val={(dir, pin) => val(n.id, dir, pin)}
              signalView={signalView}
              signed={signed}
              selected={sel?.type === 'node' && sel.id === n.id}
              highlight={highlight.has(n.id)}
              readonly={readonly}
              onNodeDown={onNodeDown}
              onStepInput={(id, delta) => latestRef.current.onToggleInput(id, delta)}
            />
          ))}
          {marked.map((h, i) => {
            const n = nodeById.get(h.node)!;
            if (h.pin >= pinCounts(n, lib)[h.dir === 'i' ? 'ins' : 'outs']) return null;
            const p = pinPos(n, lib, h.dir, h.pin);
            return <circle key={i} cx={p.x} cy={p.y} r={15} className="pin-mark" />;
          })}
        </g>
      </svg>
      {hint && <div className="canvas-hint">{hint}</div>}
      {place?.moved && <PlaceGhost place={place} lib={lib} k={view.k} />}
      <div className="canvas-tools">
        {sortable && (
          <button
            className={`delete ${isArranging ? 'active' : ''}`}
            aria-pressed={isArranging}
            onClick={() => setArranging(isArranging ? null : selectedNode!.id)}
            title={t('Anschlüsse dieses Bauteils umsortieren', 'Reorder the terminals of this part')}
          >
            {isArranging ? t('Fertig', 'Done') : t('⇅ Anschlüsse', '⇅ Terminals')}
          </button>
        )}
        {!readonly && (
          <button
            className="delete"
            onClick={deleteSelection}
            disabled={!deletable}
            title={t('Auswahl löschen (Entf)', 'Delete selection (Del)')}
          >
            {t('Löschen', 'Delete')}
          </button>
        )}
        <button
          onClick={() => setView((v) => ({ ...v, k: Math.min(3, v.k * 1.2) }))}
          title={t('Vergrößern', 'Zoom in')}
        >
          +
        </button>
        <button
          onClick={() => setView((v) => ({ ...v, k: Math.max(0.2, v.k / 1.2) }))}
          title={t('Verkleinern', 'Zoom out')}
        >
          −
        </button>
        <button onClick={fit} title={t('Alles anzeigen', 'Show everything')}>
          ⤢
        </button>
      </div>
    </div>
  );
});
