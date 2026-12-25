import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { pinKey } from '../engine/compile';
import { formatValue } from '../engine/format';
import { nodeSize, pinPos, pinWidth } from '../engine/layout';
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
  | { mode: 'wire'; node: string; pin: number; dir: 'i' | 'o' };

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
  const setSel = useCallback((s: Sel) => {
    setSelState(s);
    latestRef.current.onSelect?.(s);
  }, []);
  const [temp, setTemp] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const drag = useRef<Drag | null>(null);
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
    const k = Math.min(1.4, Math.max(0.55, Math.min(W / (x1 - x0 + pad * 2), H / (y1 - y0 + pad * 2))));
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

  const onPinDown = (e: React.PointerEvent, n: CNode, dir: 'i' | 'o', pin: number) => {
    if (e.button !== 0 || readonly) return;
    e.stopPropagation();
    capture(e);
    const p = pinPos(n, lib, dir, pin);
    drag.current = { mode: 'wire', node: n.id, pin, dir };
    setTemp({ x1: p.x, y1: p.y, x2: p.x, y2: p.y });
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
    } else {
      const p = toWorld(e.clientX, e.clientY);
      setTemp((t) => (t ? { ...t, x2: p.x, y2: p.y } : t));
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
    } else {
      setTemp(null);
      const el = document.elementFromPoint(e.clientX, e.clientY) as SVGElement | null;
      const pinEl = el?.closest('[data-pin]') as SVGElement | null;
      if (!pinEl) return;
      const node = pinEl.dataset.node!;
      const dir = pinEl.dataset.dir as 'i' | 'o';
      const pin = Number(pinEl.dataset.idx);
      if (dir === d.dir) return;
      const from = d.dir === 'o' ? { node: d.node, pin: d.pin } : { node, pin };
      const to = d.dir === 'o' ? { node, pin } : { node: d.node, pin: d.pin };
      const { circuit: c, onChange } = latestRef.current;
      // Ein Eingang kann nur von einer Leitung gespeist werden: alte Leitung ersetzen.
      const wires = c.wires.filter((w) => !(w.to.node === to.node && w.to.pin === to.pin));
      const wire: Wire = { id: newId('w'), from, to };
      onChange({ ...c, wires: [...wires, wire] }, true);
    }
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

  return (
    <div className="canvas-wrap">
      <svg
        ref={svgRef}
        className={`canvas ${signalView ? 'signal-view' : ''}`}
        onPointerDown={onBgDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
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
              onPinDown={onPinDown}
              onStepInput={(id, delta) => latestRef.current.onToggleInput(id, delta)}
            />
          ))}
        </g>
      </svg>
      {place?.moved && <PlaceGhost place={place} lib={lib} k={view.k} />}
      <div className="canvas-tools">
        {!readonly && (
          <button className="delete" onClick={deleteSelection} disabled={!deletable} title="Auswahl löschen (Entf)">
            Löschen
          </button>
        )}
        <button onClick={() => setView((v) => ({ ...v, k: Math.min(3, v.k * 1.2) }))} title="Vergrößern">
          +
        </button>
        <button onClick={() => setView((v) => ({ ...v, k: Math.max(0.2, v.k / 1.2) }))} title="Verkleinern">
          −
        </button>
        <button onClick={fit} title="Alles anzeigen">
          ⤢
        </button>
      </div>
    </div>
  );
});
