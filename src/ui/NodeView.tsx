import { portLabel, t } from '../i18n';
import { formatValue } from '../engine/format';
import { nodeSize, pinCounts, pinPos, pinWidth } from '../engine/layout';
import type { CNode, Library } from '../engine/types';

interface Props {
  node: CNode;
  lib: Library;
  /** Signalwert eines Pins (undefined = unbekannt). */
  val: (dir: 'i' | 'o', pin: number) => number | undefined;
  signalView?: boolean;
  /** Buswerte mit Vorzeichen anzeigen. */
  signed?: boolean;
  selected?: boolean;
  highlight?: boolean;
  readonly?: boolean;
  /** Vorschau beim Ziehen aus der Bauteilleiste: ohne Interaktion. */
  ghost?: boolean;
  onNodeDown?: (e: React.PointerEvent, n: CNode) => void;
  /** Bus-Schalter: −/+ direkt am Knoten bedienen. */
  onStepInput?: (id: string, delta: number) => void;
}

const cls = (v: number | undefined) => (v === undefined ? 'unknown' : v === 0 ? 'off' : 'on');

/** Darstellung eines Knotens – identisch auf dem Brett und in der Zieh-Vorschau. */
export function NodeView({
  node: n,
  lib,
  val,
  signalView,
  signed = false,
  selected,
  highlight,
  readonly,
  ghost,
  onNodeDown,
  onStepInput,
}: Props) {
  const { w, h } = nodeSize(n, lib);
  const { ins, outs } = pinCounts(n, lib);
  const def = n.kind === 'COMP' ? lib[n.type ?? ''] : undefined;
  const common = `node ${n.kind.toLowerCase()} ${selected ? 'selected' : ''} ${highlight ? 'highlight' : ''} ${ghost ? 'ghost' : ''}`;
  const down = (e: React.PointerEvent) => onNodeDown?.(e, n);

  const pin = (dir: 'i' | 'o', i: number) => {
    const p = pinPos(n, lib, dir, i);
    const v = val(dir, i);
    const width = pinWidth(n, lib, dir, i);
    return (
      <g key={`${dir}${i}`}>
        <circle cx={p.x} cy={p.y} r={width > 1 ? 7 : 6} className={`pin ${cls(v)} ${width > 1 ? 'bus' : ''}`}>
          {!ghost && width > 1 && <title>{width} Bit</title>}
        </circle>
        {signalView && v !== undefined && (
          <text
            x={dir === 'i' ? p.x - 10 : p.x + 10}
            y={p.y - 7}
            className={`pin-val ${cls(v)}`}
            textAnchor={dir === 'i' ? 'end' : 'start'}
          >
            {formatValue(v, width, signed)}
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

  const width = n.width ?? 1;

  if (n.kind === 'INPUT') {
    const v = val('o', 0);
    return (
      <g className={common}>
        <rect x={n.x} y={n.y} width={w} height={h} rx={8} className="node-body" onPointerDown={down}>
          {!ghost && (
            <title>
              {readonly
                ? portLabel(n.label ?? '')
                : width > 1
                  ? t('−/+ klicken, Doppelklick: Wert eingeben', 'Click −/+, double-click to enter a value')
                  : t('Klicken zum Umschalten, ziehen zum Verschieben', 'Click to toggle, drag to move')}
            </title>
          )}
        </rect>
        <text x={n.x + 12} y={n.y + h / 2 + 5} className="node-label">
          {portLabel(n.label ?? '')}
        </text>
        {width > 1 ? (
          <>
            <text x={n.x + w - 62} y={n.y + h / 2 + 6} className="bus-minus" textAnchor="middle" pointerEvents="none">
              −
            </text>
            <text
              x={n.x + w - 40}
              y={n.y + h / 2 + 5}
              className={`bus-value ${cls(v)}`}
              textAnchor="middle"
              pointerEvents="none"
            >
              {formatValue(v ?? 0, width, signed)}
            </text>
            <text x={n.x + w - 20} y={n.y + h / 2 + 6} className="bus-minus" textAnchor="middle" pointerEvents="none">
              +
            </text>
            {!readonly && (
              <>
                <rect
                  x={n.x + w - 74}
                  y={n.y + 6}
                  width={24}
                  height={h - 12}
                  className="bus-step"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onStepInput?.(n.id, -1);
                  }}
                />
                <rect
                  x={n.x + w - 32}
                  y={n.y + 6}
                  width={22}
                  height={h - 12}
                  className="bus-step"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onStepInput?.(n.id, 1);
                  }}
                />
              </>
            )}
          </>
        ) : (
          <>
            <rect
              x={n.x + 42}
              y={n.y + 12}
              width={30}
              height={16}
              rx={8}
              className={`switch ${cls(v)}`}
              pointerEvents="none"
            />
            <circle cx={n.x + (v === 1 ? 64 : 50)} cy={n.y + 20} r={6} className="switch-knob" pointerEvents="none" />
          </>
        )}
        {pins}
      </g>
    );
  }
  if (n.kind === 'OUTPUT') {
    const v = val('i', 0);
    return (
      <g className={common}>
        <rect x={n.x} y={n.y} width={w} height={h} rx={8} className="node-body" onPointerDown={down} />
        {width > 1 ? (
          <>
            <text x={n.x + 12} y={n.y + h / 2 + 5} className="node-label" pointerEvents="none">
              {portLabel(n.label ?? '')}
            </text>
            <text
              x={n.x + w - 14}
              y={n.y + h / 2 + 5}
              className={`bus-value ${cls(v)}`}
              textAnchor="end"
              pointerEvents="none"
            >
              {formatValue(v ?? 0, width, signed)}
            </text>
          </>
        ) : (
          <>
            <circle
              cx={n.x + 22}
              cy={n.y + 20}
              r={10}
              className={`lamp ${cls(v)}`}
              filter={v === 1 ? 'url(#glow)' : undefined}
              pointerEvents="none"
            />
            <text x={n.x + 40} y={n.y + h / 2 + 5} className="node-label" pointerEvents="none">
              {portLabel(n.label ?? '')}
            </text>
          </>
        )}
        {pins}
      </g>
    );
  }
  if (n.kind === 'CONST') {
    return (
      <g className={common}>
        <rect x={n.x} y={n.y} width={w} height={h} rx={6} className="node-body" onPointerDown={down}>
          {!ghost && (
            <title>
              {t('Konstante – Wert und Breite stellst du links ein', 'Constant – set value and width on the left')}
            </title>
          )}
        </rect>
        <text x={n.x + w / 2 - 4} y={n.y + h / 2 + 5} textAnchor="middle" className="node-title" pointerEvents="none">
          {formatValue(n.value ?? 0, width, signed)}
        </text>
        {pins}
      </g>
    );
  }
  const title = !def ? '?' : def.name.length <= 5 ? def.name : (def.symbol ?? def.name);
  return (
    <g className={`${common} ${def ? '' : 'missing'} ${def?.primitive ? 'primitive' : ''}`}>
      <rect x={n.x} y={n.y} width={w} height={h} rx={6} className="node-body" onPointerDown={down}>
        {!ghost && (
          <title>
            {def
              ? t(`${def.name} – Doppelklick zum Hineinschauen`, `${def.name} – double-click to look inside`)
              : t('Unbekannter Baustein', 'Unknown part')}
          </title>
        )}
      </rect>
      <text x={n.x + w / 2} y={n.y + h / 2 + 5} textAnchor="middle" className="node-title" pointerEvents="none">
        {title}
      </text>
      {def && (def.labelPins || def.inputs.length > 2 || def.outputs.length > 1) && (
        <>
          {def.inputs.map((p, i) => {
            const pp = pinPos(n, lib, 'i', i);
            return (
              <text key={`li${i}`} x={pp.x + 9} y={pp.y + 3.5} className="pin-label" pointerEvents="none">
                {portLabel(p.name)}
              </text>
            );
          })}
          {def.outputs.map((p, i) => {
            const pp = pinPos(n, lib, 'o', i);
            return (
              <text
                key={`lo${i}`}
                x={pp.x - 9}
                y={pp.y + 3.5}
                textAnchor="end"
                className="pin-label"
                pointerEvents="none"
              >
                {portLabel(p.name)}
              </text>
            );
          })}
        </>
      )}
      {pins}
    </g>
  );
}
