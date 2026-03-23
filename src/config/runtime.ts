export interface RuntimeConfig {
  appName: string;
  beatWindowSize: number;
  beatHopSize: number;
  beatSmoothingAlpha: number;
  audioOutputLatencySeconds: number;
  peakMinProminence: number;
  peakMinStrength: number;
  peakMinDistancePoints: number;
  beatApiBaseUrl: string;
  majorBeatActiveWindowSeconds: number;
}

function parsePositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function parseClampedNumber(
  value: string | undefined,
  fallback: number,
  min: number,
  max: number
): number {
  const parsed = Number.parseFloat(value ?? "");
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.max(min, Math.min(max, parsed));
}

export const runtimeConfig: RuntimeConfig = {
  appName: import.meta.env.VITE_APP_NAME ?? "Beat Visualizer",
  beatWindowSize: parsePositiveInt(import.meta.env.VITE_BEAT_WINDOW_SIZE, 1024),
  beatHopSize: parsePositiveInt(import.meta.env.VITE_BEAT_HOP_SIZE, 512),
  beatSmoothingAlpha: parseClampedNumber(
    import.meta.env.VITE_BEAT_SMOOTHING_ALPHA,
    0.35,
    0,
    1
  ),
  audioOutputLatencySeconds: parseClampedNumber(
    import.meta.env.VITE_AUDIO_OUTPUT_LATENCY_SECONDS,
    0.12,
    0,
    1
  ),
  peakMinProminence: parseClampedNumber(
    import.meta.env.VITE_PEAK_MIN_PROMINENCE,
    0.18,
    0,
    1
  ),
  peakMinStrength: parseClampedNumber(import.meta.env.VITE_PEAK_MIN_STRENGTH, 0.5, 0, 1),
  peakMinDistancePoints: parsePositiveInt(import.meta.env.VITE_PEAK_MIN_DISTANCE_POINTS, 8),
  beatApiBaseUrl: import.meta.env.VITE_BEAT_API_BASE_URL ?? "http://localhost:8787",
  majorBeatActiveWindowSeconds: parseClampedNumber(
    import.meta.env.VITE_MAJOR_BEAT_ACTIVE_WINDOW_SECONDS,
    0.03,
    0.005,
    0.2
  )
};
