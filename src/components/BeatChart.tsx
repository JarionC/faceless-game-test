import type { BeatPoint } from "../types/beat";

interface BeatChartProps {
  points: BeatPoint[];
  peakIndices: number[];
  currentTimeSeconds: number;
  durationSeconds: number;
}

const CHART_HEIGHT = 280;
const PADDING_LEFT = 56;
const PADDING_RIGHT = 20;
const PADDING_TOP = 20;
const PADDING_BOTTOM = 36;
const MIN_CHART_WIDTH = 1800;
const PIXELS_PER_SECOND = 20;
const PIXELS_PER_POINT = 3;

function toChartX(timeSeconds: number, durationSeconds: number, chartWidth: number): number {
  const safeDuration = durationSeconds > 0 ? durationSeconds : 1;
  const drawableWidth = chartWidth - PADDING_LEFT - PADDING_RIGHT;
  return PADDING_LEFT + (timeSeconds / safeDuration) * drawableWidth;
}

function toChartY(strength: number): number {
  const drawableHeight = CHART_HEIGHT - PADDING_TOP - PADDING_BOTTOM;
  return PADDING_TOP + (1 - strength) * drawableHeight;
}

export function BeatChart({
  points,
  peakIndices,
  currentTimeSeconds,
  durationSeconds
}: BeatChartProps): JSX.Element {
  if (points.length === 0) {
    return (
      <section className="panel chart-panel">
        <h2>Beat Graph</h2>
        <p>No beat data loaded yet.</p>
      </section>
    );
  }

  const chartWidth = Math.max(
    MIN_CHART_WIDTH,
    Math.ceil(durationSeconds * PIXELS_PER_SECOND),
    points.length * PIXELS_PER_POINT + PADDING_LEFT + PADDING_RIGHT
  );

  const path = points
    .map((point, index) => {
      const x = toChartX(point.timeSeconds, durationSeconds, chartWidth);
      const y = toChartY(point.strength);
      return `${index === 0 ? "M" : "L"} ${x} ${y}`;
    })
    .join(" ");

  const safeCurrentTime = Math.max(0, Math.min(durationSeconds, currentTimeSeconds));
  const playheadX = toChartX(safeCurrentTime, durationSeconds, chartWidth);
  const peakPoints = peakIndices
    .map((index) => points[index])
    .filter((point): point is BeatPoint => point !== undefined)
    .map((point) => ({
      x: toChartX(point.timeSeconds, durationSeconds, chartWidth),
      y: toChartY(point.strength)
    }));

  return (
    <section className="panel chart-panel">
      <h2>Beat Graph</h2>
      <p className="chart-subtitle">Time (seconds) vs Beat Strength (normalized 0..1)</p>
      <div className="chart-wrapper">
        <svg
          width={chartWidth}
          height={CHART_HEIGHT}
          viewBox={`0 0 ${chartWidth} ${CHART_HEIGHT}`}
          role="img"
          aria-label="Beat strength chart"
        >
          <line
            x1={PADDING_LEFT}
            y1={CHART_HEIGHT - PADDING_BOTTOM}
            x2={chartWidth - PADDING_RIGHT}
            y2={CHART_HEIGHT - PADDING_BOTTOM}
            className="axis"
          />
          <line
            x1={PADDING_LEFT}
            y1={PADDING_TOP}
            x2={PADDING_LEFT}
            y2={CHART_HEIGHT - PADDING_BOTTOM}
            className="axis"
          />
          <path d={path} className="beat-line" />
          {peakPoints.map((peakPoint) => (
            <circle
              key={`${peakPoint.x}-${peakPoint.y}`}
              cx={peakPoint.x}
              cy={peakPoint.y}
              r={3.5}
              className="peak-dot"
            />
          ))}
          <line
            x1={playheadX}
            y1={PADDING_TOP}
            x2={playheadX}
            y2={CHART_HEIGHT - PADDING_BOTTOM}
            className="playhead"
          />
          <text x={PADDING_LEFT} y={CHART_HEIGHT - 8} className="axis-label">
            0s
          </text>
          <text x={chartWidth - PADDING_RIGHT - 56} y={CHART_HEIGHT - 8} className="axis-label">
            {durationSeconds.toFixed(2)}s
          </text>
          <text x={8} y={PADDING_TOP + 8} className="axis-label">
            1.0
          </text>
          <text x={8} y={CHART_HEIGHT - PADDING_BOTTOM + 4} className="axis-label">
            0.0
          </text>
        </svg>
      </div>
    </section>
  );
}
