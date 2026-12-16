export type NoteDuration =
  | 'whole'
  | 'dotted-half'
  | 'half'
  | 'dotted-quarter'
  | 'quarter'
  | 'eighth'
  | 'sixteenth';

export type ClefType = 'treble' | 'bass' | 'satb';

export type ScoreFormat = 'single' | 'satb';

export type SatbVoicePart = 'soprano' | 'alto' | 'tenor' | 'bass';

export type InstrumentVoice =
  | 'piano'
  | 'choir'
  | 'guitar'
  | 'flute'
  | 'strings'
  | 'marimba';

export interface SatbVoices {
  soprano?: string;
  alto?: string;
  tenor?: string;
  bass?: string;
}

export interface SatbPartControl {
  muted: boolean;
  solo: boolean;
}

export type SatbMixState = Record<SatbVoicePart, SatbPartControl>;

export const DEFAULT_SATB_MIX: SatbMixState = {
  soprano: {muted: false, solo: false},
  alto: {muted: false, solo: false},
  tenor: {muted: false, solo: false},
  bass: {muted: false, solo: false},
};

export interface MusicNote {
  id: string;
  /** Primary melody pitch like "C4", "F#4", "Bb3", or "REST" */
  pitch: string;
  /** Optional simultaneous pitches for chords */
  chord?: string[];
  /** Four-part choral harmony pitches for SATB scores */
  voices?: SatbVoices;
  duration: NoteDuration;
  measure?: number;
  lyric?: string;
}

export interface ScannedScore {
  id: string;
  title: string;
  composer?: string;
  scoreFormat?: ScoreFormat;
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
  scoreFormat: ScoreFormat;
  clef: ClefType;
  keySignature: string;
  timeSignature: string;
  tempo: number;
  confidence: 'high' | 'medium' | 'low';
  summary?: string;
  notes: Array<{
    pitch: string;
    chord?: string[];
    voices?: SatbVoices;
    duration: NoteDuration;
    measure?: number;
    lyric?: string;
  }>;
}
