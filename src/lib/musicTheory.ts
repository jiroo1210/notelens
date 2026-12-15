import type {ClefType, MusicNote, NoteDuration} from '../types/music';

const NOTE_BASE_SEMITONE: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

const DIATONIC_ORDER: Record<string, number> = {
  C: 0,
  D: 1,
  E: 2,
  F: 3,
  G: 4,
  A: 5,
  B: 6,
};

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export const DURATION_BEATS: Record<NoteDuration, number> = {
  whole: 4,
  'dotted-half': 3,
  half: 2,
  'dotted-quarter': 1.5,
  quarter: 1,
  eighth: 0.5,
  sixteenth: 0.25,
};

export const DURATION_LABELS: Record<NoteDuration, string> = {
  whole: 'Whole',
  'dotted-half': 'Dotted Half',
  half: 'Half',
  'dotted-quarter': 'Dotted Quarter',
  quarter: 'Quarter',
  eighth: 'Eighth',
  sixteenth: 'Sixteenth',
};

export function parsePitch(
  pitch: string
): {letter: string; accidental: '' | '#' | 'b'; octave: number} | null {
  if (!pitch || pitch.toUpperCase() === 'REST') return null;
  const normalized = pitch.trim().replace(/♯/g, '#').replace(/♭/g, 'b');
  const match = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(normalized);
  if (!match) return null;
  return {
    letter: match[1].toUpperCase(),
    accidental: (match[2] as '' | '#' | 'b') || '',
    octave: Number(match[3]),
  };
}

export function pitchToMidi(pitch: string): number | null {
  const parsed = parsePitch(pitch);
  if (!parsed) return null;
  const base = NOTE_BASE_SEMITONE[parsed.letter];
  const accOffset = parsed.accidental === '#' ? 1 : parsed.accidental === 'b' ? -1 : 0;
  return (parsed.octave + 1) * 12 + base + accOffset;
}

export function midiToPitch(midi: number): string {
  const clamped = Math.max(24, Math.min(108, Math.round(midi)));
  const octave = Math.floor(clamped / 12) - 1;
  const name = SHARP_NAMES[clamped % 12];
  return `${name}${octave}`;
}

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function transposePitch(pitch: string, semitones: number): string {
  if (semitones === 0 || pitch.toUpperCase() === 'REST') return pitch;
  const midi = pitchToMidi(pitch);
  if (midi === null) return pitch;
  return midiToPitch(midi + semitones);
}

export function formatPitchLabel(pitch: string): string {
  if (!pitch || pitch.toUpperCase() === 'REST') return 'Rest';
  return pitch.replace(/#/g, '♯').replace(/b/g, '♭');
}

/**
 * Returns the diatonic staff step where 0 is the bottom line of the 5-line staff:
 * - Treble clef bottom line: E4 -> step 0 (lines are 0, 2, 4, 6, 8 = E4, G4, B4, D5, F5)
 * - Bass clef bottom line: G2 -> step 0 (lines are 0, 2, 4, 6, 8 = G2, B2, D3, F3, A3)
 */
export function getStaffStep(pitch: string, clef: ClefType): number {
  const parsed = parsePitch(pitch);
  if (!parsed) return 4;
  const absStep = parsed.octave * 7 + DIATONIC_ORDER[parsed.letter];
  const refStep = clef === 'bass' ? 2 * 7 + DIATONIC_ORDER.G : 4 * 7 + DIATONIC_ORDER.E;
  return absStep - refStep;
}

export function durationToBeats(duration: NoteDuration): number {
  return DURATION_BEATS[duration] ?? 1;
}

export function parseBeatsPerMeasure(timeSignature: string): number {
  const match = /^(\d+)\s*\/\s*(\d+)$/.exec(timeSignature.trim());
  if (!match) return 4;
  const top = Number(match[1]);
  const bottom = Number(match[2]);
  if (!top || !bottom) return 4;
  return (top * 4) / bottom;
}

export function getTotalDurationSeconds(notes: MusicNote[], tempo: number): number {
  const safeTempo = Math.max(40, Math.min(220, tempo || 100));
  const totalBeats = notes.reduce((sum, n) => sum + durationToBeats(n.duration), 0);
  return (totalBeats * 60) / safeTempo;
}

export function formatTimeMMSS(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
