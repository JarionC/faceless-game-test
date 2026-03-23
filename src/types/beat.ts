export interface BeatPoint {
  timeSeconds: number;
  strength: number;
}

export interface StoredAudioInfo {
  fileName: string;
  mimeType: string;
}

export interface SavedBeatSummary {
  id: string;
  savedAtIso: string;
  entryName: string;
  fileName: string;
  durationSeconds: number;
  majorBeatCount: number;
}

export interface SavedBeatEntry {
  id: string;
  savedAtIso: string;
  entry: {
    id?: string;
    name: string;
    fileName: string;
    durationSeconds: number;
  };
  audio: StoredAudioInfo;
  majorBeats: BeatPoint[];
}

export interface BeatEntry {
  id: string;
  name: string;
  fileName: string;
  audioUrl: string;
  sourceFile: File;
  durationSeconds: number;
  beatData: BeatPoint[];
  peakIndices: number[];
}
