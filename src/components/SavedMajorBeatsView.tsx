import { useEffect, useMemo, useRef, useState } from "react";
import { createPrecisePlaybackEngine, type PrecisePlaybackEngine } from "../lib/audio/precisePlaybackEngine";
import type { SavedBeatEntry, SavedBeatSummary } from "../types/beat";

interface SavedMajorBeatsViewProps {
  apiBaseUrl: string;
  activeWindowSeconds: number;
}

const CHART_HEIGHT = 240;
const PADDING_LEFT = 56;
const PADDING_RIGHT = 20;
const PADDING_TOP = 20;
const PADDING_BOTTOM = 36;
const MIN_CHART_WIDTH = 1400;
const PIXELS_PER_SECOND = 22;

function toX(timeSeconds: number, durationSeconds: number, chartWidth: number): number {
  const safeDuration = durationSeconds > 0 ? durationSeconds : 1;
  const drawableWidth = chartWidth - PADDING_LEFT - PADDING_RIGHT;
  return PADDING_LEFT + (timeSeconds / safeDuration) * drawableWidth;
}

function toY(strength: number): number {
  const drawableHeight = CHART_HEIGHT - PADDING_TOP - PADDING_BOTTOM;
  return PADDING_TOP + (1 - strength) * drawableHeight;
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  const body = (await response.json()) as T & { error?: string };
  if (!response.ok) {
    throw new Error(body.error ?? "Request failed.");
  }
  return body;
}

export function SavedMajorBeatsView({
  apiBaseUrl,
  activeWindowSeconds
}: SavedMajorBeatsViewProps): JSX.Element {
  const engineRef = useRef<PrecisePlaybackEngine | null>(null);
  const rafRef = useRef<number | null>(null);
  const [summaries, setSummaries] = useState<SavedBeatSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [selectedEntry, setSelectedEntry] = useState<SavedBeatEntry | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingEntry, setLoadingEntry] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [entryError, setEntryError] = useState<string | null>(null);
  const [currentTimeSeconds, setCurrentTimeSeconds] = useState(0);
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [playing, setPlaying] = useState(false);

  const stopRaf = (): void => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  const tick = (): void => {
    const engine = engineRef.current;
    if (!engine) {
      return;
    }
    setCurrentTimeSeconds(engine.getCurrentHeardTime());
    if (engine.isPlaying()) {
      rafRef.current = window.requestAnimationFrame(tick);
    } else {
      stopRaf();
    }
  };

  const startRaf = (): void => {
    if (rafRef.current === null) {
      rafRef.current = window.requestAnimationFrame(tick);
    }
  };

  useEffect(() => {
    const engine = createPrecisePlaybackEngine();
    engine.setOnEnded(() => {
      setPlaying(false);
      setCurrentTimeSeconds(engine.getDurationSeconds());
      stopRaf();
    });
    engineRef.current = engine;

    return () => {
      stopRaf();
      engine.dispose().catch(() => undefined);
      engineRef.current = null;
    };
  }, []);

  const refreshList = async (): Promise<void> => {
    setLoadingList(true);
    setListError(null);
    try {
      const result = await fetchJson<{ ok: boolean; entries: SavedBeatSummary[] }>(
        `${apiBaseUrl}/api/beats/list`
      );
      setSummaries(result.entries ?? []);
      if (!selectedId && result.entries?.length) {
        setSelectedId(result.entries[0].id);
      }
    } catch (error) {
      setListError(error instanceof Error ? error.message : "Failed to load saved sessions.");
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    refreshList().catch(() => undefined);
    // Intentionally run once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setSelectedEntry(null);
      return;
    }

    const loadSelection = async (): Promise<void> => {
      const engine = engineRef.current;
      if (!engine) {
        return;
      }

      setLoadingEntry(true);
      setEntryError(null);
      setPlaying(false);
      stopRaf();
      engine.pause();
      engine.seek(0);
      setCurrentTimeSeconds(0);

      try {
        const detail = await fetchJson<{ ok: boolean; entry: SavedBeatEntry }>(
          `${apiBaseUrl}/api/beats/${encodeURIComponent(selectedId)}`
        );
        const audioResponse = await fetch(
          `${apiBaseUrl}/api/beats/${encodeURIComponent(selectedId)}/audio`
        );
        if (!audioResponse.ok) {
          throw new Error("Failed to load saved audio.");
        }
        const audioBytes = await audioResponse.arrayBuffer();
        await engine.loadFromArrayBuffer(audioBytes);
        setDurationSeconds(engine.getDurationSeconds() || detail.entry.entry.durationSeconds);
        setSelectedEntry(detail.entry);
        setCurrentTimeSeconds(0);
      } catch (error) {
        setEntryError(error instanceof Error ? error.message : "Failed to load saved entry.");
        setSelectedEntry(null);
      } finally {
        setLoadingEntry(false);
      }
    };

    loadSelection().catch(() => undefined);
  }, [apiBaseUrl, selectedId]);

  const togglePlay = async (): Promise<void> => {
    const engine = engineRef.current;
    if (!engine || !selectedEntry) {
      return;
    }
    if (playing) {
      engine.pause();
      setCurrentTimeSeconds(engine.getCurrentHeardTime());
      setPlaying(false);
      stopRaf();
      return;
    }
    await engine.play();
    setPlaying(true);
    startRaf();
  };

  const handleSeek = (nextTime: number): void => {
    const engine = engineRef.current;
    if (!engine) {
      return;
    }
    engine.seek(nextTime);
    setCurrentTimeSeconds(engine.getCurrentHeardTime());
    if (engine.isPlaying()) {
      startRaf();
    }
  };

  const chartWidth = useMemo(
    () => Math.max(MIN_CHART_WIDTH, Math.ceil(durationSeconds * PIXELS_PER_SECOND)),
    [durationSeconds]
  );
  const playheadX = toX(
    Math.max(0, Math.min(currentTimeSeconds, durationSeconds)),
    durationSeconds,
    chartWidth
  );

  return (
    <section className="panel saved-panel">
      <div className="saved-header">
        <h2>Saved Major Beats</h2>
        <button type="button" onClick={() => refreshList()} disabled={loadingList}>
          {loadingList ? "Refreshing..." : "Refresh List"}
        </button>
      </div>

      {listError && <p className="error">{listError}</p>}

      {summaries.length === 0 ? (
        <p>No saved sessions yet.</p>
      ) : (
        <label className="saved-select">
          Select Saved Session
          <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
            {summaries.map((summary) => (
              <option key={summary.id} value={summary.id}>
                {summary.entryName} ({summary.majorBeatCount} beats)
              </option>
            ))}
          </select>
        </label>
      )}

      {loadingEntry && <p>Loading selected session...</p>}
      {entryError && <p className="error">{entryError}</p>}

      {selectedEntry && !loadingEntry && (
        <div className="saved-playback">
          <div className="saved-controls">
            <button type="button" onClick={() => togglePlay()}>
              {playing ? "Pause" : "Play"}
            </button>
            <input
              type="range"
              min={0}
              max={Math.max(durationSeconds, 0)}
              step={0.001}
              value={Math.min(currentTimeSeconds, durationSeconds)}
              onChange={(event) => handleSeek(Number.parseFloat(event.target.value))}
            />
            <span>
              {currentTimeSeconds.toFixed(3)}s / {durationSeconds.toFixed(3)}s
            </span>
          </div>

          <div className="chart-wrapper">
            <svg
              width={chartWidth}
              height={CHART_HEIGHT}
              viewBox={`0 0 ${chartWidth} ${CHART_HEIGHT}`}
              role="img"
              aria-label="Saved major beat timeline chart"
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
              {selectedEntry.majorBeats.map((beat, index) => {
                const x = toX(beat.timeSeconds, durationSeconds, chartWidth);
                const y = toY(beat.strength);
                const isActive = Math.abs(beat.timeSeconds - currentTimeSeconds) <= activeWindowSeconds;
                const isPassed = beat.timeSeconds < currentTimeSeconds - activeWindowSeconds;
                const className = isActive
                  ? "saved-peak-dot active"
                  : isPassed
                    ? "saved-peak-dot passed"
                    : "saved-peak-dot";
                return (
                  <circle
                    key={`${index}-${beat.timeSeconds}`}
                    cx={x}
                    cy={y}
                    r={isActive ? 5.5 : 4}
                    className={className}
                  />
                );
              })}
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
            </svg>
          </div>
        </div>
      )}
    </section>
  );
}
