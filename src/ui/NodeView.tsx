import { nodeSize, pinCounts, pinPos } from '../engine/layout';
import type { CNode, Library } from '../engine/types';

interface Props {
  node: CNode;
  lib: Library;
  /** Signalwert eines Pins (undefined = unbekannt). */
  val: (dir: 'i' | 'o', pin: number) => number | undefined;
  signalView?: boolean;
  selected?: boolean;
  highlight?: boolean;
  readonly?: boolean;
  /** Vorschau beim Ziehen aus der Bauteilleiste: ohne Interaktion. */
  ghost?: boolean;
  onNodeDown?: (e: React.PointerEvent, n: CNode) => void;
  onPinDown?: (e: React.PointerEvent, n: CNode, dir: 'i' | 'o', pin: number) => void;
}

const cls = (v: number | undefined) => (v === 1 ? 'on' : v === 0 ? 'off' : 'unknown');

/** Darstellung eines Knotens – identisch auf dem Brett und in der Zieh-Vorschau. */
export function NodeView({ node: n, lib, val, signalView, selected, highlight, readonly, ghost, onNodeDown, onPinDown }: Props) {
  const { w, h } = nodeSize(n, lib);
  const { ins, outs } = pinCounts(n, lib);
  const def = n.kind === 'COMP' ? lib[n.type ?? ''] : undefined;
  const common = `node ${n.kind.toLowerCase()} ${selected ? 'selected' : ''} ${highlight ? 'highlight' : ''} ${ghost ? 'ghost' : ''}`;
  const down = (e: React.PointerEvent) => onNodeDown?.(e, n);

  const pin = (dir: 'i' | 'o', i: number) => {
    const p = pinPos(n, lib, dir, i);
    const v = val(dir, i);
    return (
      <g key={`${dir}${i}`}>
        <circle
          cx={p.x}
          cy={p.y}
          r={6}
          className={`pin ${cls(v)}`}
          data-pin={ghost ? undefined : true}
          data-node={n.id}
          data-dir={dir}
          data-idx={i}
          onPointerDown={(e) => onPinDown?.(e, n, dir, i)}
        />
        {signalView && v !== undefined && (
          <text
            x={dir === 'i' ? p.x - 10 : p.x + 10}
            y={p.y - 7}
            className={`pin-val ${cls(v)}`}
            textAnchor={dir === 'i' ? 'end' : 'start'}
          >
            {v}
          </text>
        )}
      </g>
    );
  };
  const pins = (
    <>
      {Array.from({ length: ins }, (_, i) => pin('i', i))}
      {Array.from({ length: outs }, (_, i) => pin('o', i))}
    </>
  );

  if (n.kind === 'INPUT') {
    const v = val('o', 0);
    return (
      <g className={common}>
        <rect x={n.x} y={n.y} width={w} height={h} rx={8} className="node-body" onPointerDown={down}>
          {!ghost && <title>{readonly ? n.label : 'Klicken zum Umschalten, ziehen zum Verschieben'}</title>}
        </rect>
        <text x={n.x + 12} y={n.y + h / 2 + 5} className="node-label">{n.label}</text>
        <rect x={n.x + 42} y={n.y + 12} width={30} height={16} rx={8} className={`switch ${cls(v)}`} pointerEvents="none" />
        <circle cx={n.x + (v === 1 ? 64 : 50)} cy={n.y + 20} r={6} className="switch-knob" pointerEvents="none" />
        {pins}
      </g>
    );
  }
  if (n.kind === 'OUTPUT') {
    const v = val('i', 0);
    return (
      <g className={common}>
        <rect x={n.x} y={n.y} width={w} height={h} rx={8} className="node-body" onPointerDown={down} />
        <circle
          cx={n.x + 22}
          cy={n.y + 20}
          r={10}
          className={`lamp ${cls(v)}`}
          filter={v === 1 ? 'url(#glow)' : undefined}
          pointerEvents="none"
        />
        <text x={n.x + 40} y={n.y + h / 2 + 5} className="node-label">{n.label}</text>
        {pins}
      </g>
    );
  }
  const title = !def ? '?' : def.name.length <= 5 ? def.name : def.symbol ?? def.name;
  return (
    <g className={`${common} ${def ? '' : 'missing'} ${def?.primitive ? 'primitive' : ''}`}>
      <rect x={n.x} y={n.y} width={w} height={h} rx={6} className="node-body" onPointerDown={down}>
        {!ghost && <title>{def ? `${def.name} – Doppelklick zum Hineinschauen` : 'Unbekannter Baustein'}</title>}
      </rect>
      <text x={n.x + w / 2} y={n.y + h / 2 + 5} textAnchor="middle" className="node-title" pointerEvents="none">
        {title}
      </text>
      {def && (def.inputs.length > 2 || def.outputs.length > 1) && (
        <>
          {def.inputs.map((l, i) => {
            const p = pinPos(n, lib, 'i', i);
            return (
              <text key={`li${i}`} x={p.x + 9} y={p.y + 3.5} className="pin-label" pointerEvents="none">{l}</text>
            );
          })}
          {def.outputs.map((l, i) => {
            const p = pinPos(n, lib, 'o', i);
            return (
              <text key={`lo${i}`} x={p.x - 9} y={p.y + 3.5} textAnchor="end" className="pin-label" pointerEvents="none">{l}</text>
            );
          })}
        </>
      )}
      {pins}
    </g>
  );
}
