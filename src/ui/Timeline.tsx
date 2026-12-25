import { t } from '../i18n';
export interface Signal {
  name: string;
  width: number;
}

interface Props {
  signals: Signal[];
  /** Je Ereignis ein Wert pro Signal, das älteste zuerst. */
  samples: number[][];
  format: (value: number, width: number) => string;
}

const STEP = 16;
const ROW = 26;
const LABEL = 44;
export const TIMELINE_LENGTH = 16;

/** Zeitverlauf: was nacheinander an den Ein- und Ausgängen zu sehen war. */
export function Timeline({ signals, samples, format }: Props) {
  const width = LABEL + TIMELINE_LENGTH * STEP;
  return (
    <svg
      className="timeline"
      viewBox={`0 0 ${width} ${signals.length * ROW}`}
      role="img"
      aria-label={t('Zeitverlauf', 'Timeline')}
    >
      {signals.map((s, row) => {
        const low = row * ROW + 20;
        const high = row * ROW + 6;
        const y = (v: number) => (v ? high : low);
        return (
          <g key={s.name}>
            <text x={0} y={row * ROW + 17}>
              {s.name}
            </text>
            {s.width === 1 ? (
              <path
                d={samples
                  .map(
                    (sample, i) =>
                      `${i ? 'L' : 'M'}${LABEL + i * STEP},${y(sample[row])} L${LABEL + (i + 1) * STEP},${y(sample[row])}`,
                  )
                  .join(' ')}
              />
            ) : (
              samples.map((sample, i) =>
                i === 0 || samples[i - 1][row] !== sample[row] ? (
                  <text key={i} x={LABEL + i * STEP + 2} y={row * ROW + 17}>
                    {format(sample[row], s.width)}
                  </text>
                ) : null,
              )
            )}
          </g>
        );
      })}
    </svg>
  );
}
