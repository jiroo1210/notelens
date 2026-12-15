export type NoteDuration =
  | 'whole'
  | 'dotted-half'
  | 'half'
  | 'dotted-quarter'
  | 'quarter'
  | 'eighth'
  | 'sixteenth';

export type ClefType = 'treble' | 'bass';

export type InstrumentVoice =
  | 'piano'
  | 'guitar'
  | 'flute'
  | 'strings'
  | 'marimba';

export interface MusicNote {
  id: string;
  /** Scientific pitch notation like "C4", "F#4", "Bb3", or "REST" */
  pitch: string;
  /** Optional simultaneous pitches for chords (including or supplementing pitch) */
  chord?: string[];
  duration: NoteDuration;
  measure?: number;
  lyric?: string;
}

export interface ScannedScore {
  id: string;
  title: string;
  composer?: string;
  clef: ClefType;
  keySignature: string;
  timeSignature: string;
  tempo: number;
  confidence?: 'high' | 'medium' | 'low';
  notes: MusicNote[];
  createdAt: number;
  source: 'camera' | 'upload' | 'sample';
  summary?: string;
}

export interface ScanApiResponse {
  detected: boolean;
  message?: string;
  title: string;
  clef: ClefType;
  keySignature: string;
  timeSignature: string;
  tempo: number;
  confidence: 'high' | 'medium' | 'low';
  summary?: string;
  notes: Array<{
    pitch: string;
    chord?: string[];
    duration: NoteDuration;
    measure?: number;
    lyric?: string;
  }>;
}
