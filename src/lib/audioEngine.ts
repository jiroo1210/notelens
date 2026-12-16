import type {
  InstrumentVoice,
  MusicNote,
  SatbMixState,
  SatbVoicePart,
} from '../types/music';
import {DEFAULT_SATB_MIX} from '../types/music';
import {durationToBeats, midiToFrequency, pitchToMidi} from './musicTheory';

export interface PlaybackCallbacks {
  onNoteIndexChange: (index: number | null) => void;
  onActivePitchesChange: (pitches: string[]) => void;
  onPlaybackStateChange: (isPlaying: boolean) => void;
}

export interface PlaybackOptions {
  tempo: number;
  voice: InstrumentVoice;
  transpose: number;
  loop: boolean;
  metronome: boolean;
  satbMix?: SatbMixState;
}

const SATB_PARTS: SatbVoicePart[] = ['soprano', 'alto', 'tenor', 'bass'];

const SATB_PAN: Record<SatbVoicePart, number> = {
  soprano: -0.22,
  alto: -0.42,
  tenor: 0.42,
  bass: 0.22,
};

export function isSatbPartAudible(
  part: SatbVoicePart,
  mix: SatbMixState = DEFAULT_SATB_MIX
): boolean {
  const anySolo = SATB_PARTS.some((p) => mix[p]?.solo);
  const ctrl = mix[part];
  if (!ctrl) return true;
  if (anySolo) {
    return ctrl.solo && !ctrl.muted;
  }
  return !ctrl.muted;
}

export function getAudibleNoteEntries(
  note: MusicNote,
  satbMix: SatbMixState = DEFAULT_SATB_MIX
): Array<{pitch: string; pan: number; part?: SatbVoicePart}> {
  if (note.voices) {
    const entries: Array<{pitch: string; pan: number; part?: SatbVoicePart}> = [];
    for (const part of SATB_PARTS) {
      const p = note.voices[part];
      if (p && p.toUpperCase() !== 'REST' && isSatbPartAudible(part, satbMix)) {
        entries.push({pitch: p, pan: SATB_PAN[part], part});
      }
    }
    return entries;
  }

  const allPitches = [note.pitch, ...(note.chord ?? [])].filter(
    (p) => p && p.toUpperCase() !== 'REST'
  );
  return Array.from(new Set(allPitches)).map((pitch) => ({pitch, pan: 0}));
}

class MusicAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;

  private isPlaying = false;
  private notes: MusicNote[] = [];
  private options: PlaybackOptions = {
    tempo: 108,
    voice: 'piano',
    transpose: 0,
    loop: false,
    metronome: false,
    satbMix: DEFAULT_SATB_MIX,
  };
  private callbacks: PlaybackCallbacks | null = null;

  private currentIndex = 0;
  private nextNoteTime = 0;
  private nextBeatTime = 0;
  private beatCounter = 0;
  private schedulerId: number | null = null;
  private uiTimers: number[] = [];

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
      this.ctx = new AudioCtx();

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.18;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;

      this.dryGain = this.ctx.createGain();
      this.dryGain.gain.value = 0.8;

      this.wetGain = this.ctx.createGain();
      this.wetGain.gain.value = 0.25;

      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.createConcertImpulse(this.ctx, 1.5, 2.5);

      this.masterGain.connect(this.dryGain);
      this.dryGain.connect(compressor);

      this.masterGain.connect(this.reverbNode);
      this.reverbNode.connect(this.wetGain);
      this.wetGain.connect(compressor);

      compressor.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createConcertImpulse(
    ctx: AudioContext,
    duration: number,
    decay: number
  ): AudioBuffer {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * duration);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.45;
      }
    }
    return impulse;
  }

  public updateOptions(partial: Partial<PlaybackOptions>): void {
    this.options = {...this.options, ...partial};
  }

  public playSingleNote(
    pitch: string,
    voice: InstrumentVoice = 'piano',
    transpose = 0,
    durationSec = 0.65,
    chord?: string[]
  ): void {
    const ctx = this.ensureContext();
    const now = ctx.currentTime + 0.01;
    const pitches = [pitch, ...(chord ?? [])].filter(
      (p) => p && p.toUpperCase() !== 'REST'
    );
    const unique = Array.from(new Set(pitches));
    const gainScale = unique.length > 1 ? 0.72 / Math.sqrt(unique.length) : 0.75;

    for (const p of unique) {
      const midi = pitchToMidi(p);
      if (midi !== null) {
        this.scheduleVoice(ctx, midi + transpose, now, durationSec, voice, gainScale, 0);
      }
    }
  }

  public playNoteEvent(
    note: MusicNote,
    voice: InstrumentVoice = 'piano',
    transpose = 0,
    satbMix: SatbMixState = DEFAULT_SATB_MIX,
    durationSec = 0.7
  ): string[] {
    const ctx = this.ensureContext();
    const now = ctx.currentTime + 0.01;
    const entries = getAudibleNoteEntries(note, satbMix);
    const gainScale = entries.length > 1 ? 0.75 / Math.sqrt(entries.length) : 0.78;

    for (const entry of entries) {
      const midi = pitchToMidi(entry.pitch);
      if (midi !== null) {
        this.scheduleVoice(
          ctx,
          midi + transpose,
          now,
          durationSec,
          voice,
          gainScale,
          entry.pan
        );
      }
    }
    return entries.map((e) => e.pitch);
  }

  public playSequence(
    notes: MusicNote[],
    startIndex: number,
    options: PlaybackOptions,
    callbacks: PlaybackCallbacks
  ): void {
    this.stop();
    if (notes.length === 0) return;

    const ctx = this.ensureContext();
    this.notes = notes;
    this.options = {...options};
    this.callbacks = callbacks;
    this.currentIndex = Math.max(0, Math.min(startIndex, notes.length - 1));
    this.isPlaying = true;
    this.nextNoteTime = ctx.currentTime + 0.06;
    this.nextBeatTime = this.nextNoteTime;
    this.beatCounter = 0;

    this.callbacks.onPlaybackStateChange(true);

    const scheduleAheadTime = 0.18;
    const lookaheadMs = 30;

    this.schedulerId = window.setInterval(() => {
      if (!this.isPlaying || !this.ctx) return;

      while (
        this.options.metronome &&
        this.nextBeatTime < this.ctx.currentTime + scheduleAheadTime
      ) {
        this.scheduleMetronomeClick(this.ctx, this.nextBeatTime, this.beatCounter % 4 === 0);
        this.beatCounter += 1;
        this.nextBeatTime += 60 / Math.max(40, this.options.tempo);
      }

      while (this.nextNoteTime < this.ctx.currentTime + scheduleAheadTime) {
        if (this.currentIndex >= this.notes.length) {
          if (this.options.loop) {
            this.currentIndex = 0;
          } else {
            const finishDelayMs = Math.max(
              0,
              (this.nextNoteTime - this.ctx.currentTime) * 1000
            );
            const stopTimer = window.setTimeout(() => {
              this.stop();
            }, finishDelayMs + 40);
            this.uiTimers.push(stopTimer);
            this.clearSchedulerInterval();
            return;
          }
        }

        const idx = this.currentIndex;
        const note = this.notes[idx];
        const beats = durationToBeats(note.duration);
        const secondsPerBeat = 60 / Math.max(40, Math.min(220, this.options.tempo));
        const durSec = Math.max(0.09, beats * secondsPerBeat);

        const entries = getAudibleNoteEntries(note, this.options.satbMix);
        const gainScale =
          entries.length > 1 ? 0.72 / Math.sqrt(entries.length) : 0.76;

        for (const entry of entries) {
          const midi = pitchToMidi(entry.pitch);
          if (midi !== null) {
            this.scheduleVoice(
              this.ctx,
              midi + this.options.transpose,
              this.nextNoteTime,
              durSec,
              this.options.voice,
              gainScale,
              entry.pan
            );
          }
        }

        const activePitches = entries.map((e) => e.pitch);
        const delayMs = Math.max(0, (this.nextNoteTime - this.ctx.currentTime) * 1000);
        const timerId = window.setTimeout(() => {
          if (!this.isPlaying) return;
          this.callbacks?.onNoteIndexChange(idx);
          this.callbacks?.onActivePitchesChange(activePitches);
        }, delayMs);
        this.uiTimers.push(timerId);

        this.nextNoteTime += durSec;
        this.currentIndex += 1;
      }
    }, lookaheadMs);
  }

  private clearSchedulerInterval(): void {
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  public stop(): void {
    this.isPlaying = false;
    this.clearSchedulerInterval();
    for (const id of this.uiTimers) {
      window.clearTimeout(id);
    }
    this.uiTimers = [];
    this.callbacks?.onPlaybackStateChange(false);
    this.callbacks?.onNoteIndexChange(null);
    this.callbacks?.onActivePitchesChange([]);
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  private scheduleMetronomeClick(
    ctx: AudioContext,
    time: number,
    isAccent: boolean
  ): void {
    if (!this.masterGain) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isAccent ? 1280 : 880, time);
    osc.frequency.exponentialRampToValueAtTime(isAccent ? 640 : 440, time + 0.03);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(isAccent ? 0.22 : 0.12, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.05);
  }

  private connectDestination(ctx: AudioContext, node: AudioNode, pan: number): void {
    if (!this.masterGain) return;
    if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(panner);
      panner.connect(this.masterGain);
    } else {
      node.connect(this.masterGain);
    }
  }

  private scheduleVoice(
    ctx: AudioContext,
    midi: number,
    startTime: number,
    duration: number,
    voice: InstrumentVoice,
    velocityGain: number,
    pan: number
  ): void {
    if (!this.masterGain) return;
    const freq = midiToFrequency(midi);
    const noteGain = ctx.createGain();
    this.connectDestination(ctx, noteGain, pan);

    if (voice === 'choir') {
      // Warm vocal "Aah" formant synthesis for SATB choral rehearsal
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const oscSub = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      oscSub.type = 'sine';
      osc1.frequency.setValueAtTime(freq, startTime);
      osc2.frequency.setValueAtTime(freq * 1.0035, startTime);
      oscSub.frequency.setValueAtTime(freq, startTime);

      const vibrato = ctx.createOscillator();
      const vibGain = ctx.createGain();
      vibrato.type = 'sine';
      vibrato.frequency.setValueAtTime(5.1, startTime);
      vibGain.gain.value = freq * 0.006;
      vibrato.connect(vibGain);
      vibGain.connect(osc1.frequency);
      vibGain.connect(osc2.frequency);

      // Vowel "Ah" formant bandpass + gentle warmth lowpass
      const formant1 = ctx.createBiquadFilter();
      formant1.type = 'bandpass';
      formant1.frequency.setValueAtTime(720, startTime);
      formant1.Q.value = 2.8;

      const formant2 = ctx.createBiquadFilter();
      formant2.type = 'bandpass';
      formant2.frequency.setValueAtTime(1180, startTime);
      formant2.Q.value = 3.2;

      const warmth = ctx.createBiquadFilter();
      warmth.type = 'lowpass';
      warmth.frequency.setValueAtTime(Math.min(2600, Math.max(950, freq * 3.5)), startTime);

      const subGain = ctx.createGain();
      subGain.gain.value = 0.42;

      const attack = Math.min(0.14, duration * 0.3);
      const release = Math.min(0.28, Math.max(0.14, duration * 0.28));
      const endTime = startTime + duration + release;

      noteGain.gain.setValueAtTime(0.0001, startTime);
      noteGain.gain.linearRampToValueAtTime(velocityGain * 0.72, startTime + attack);
      noteGain.gain.setValueAtTime(velocityGain * 0.66, startTime + duration * 0.9);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, endTime);

      osc1.connect(formant1);
      osc1.connect(formant2);
      osc2.connect(warmth);
      oscSub.connect(subGain);
      subGain.connect(noteGain);

      formant1.connect(noteGain);
      formant2.connect(noteGain);
      warmth.connect(noteGain);

      osc1.start(startTime);
      osc2.start(startTime);
      oscSub.start(startTime);
      vibrato.start(startTime);

      osc1.stop(endTime + 0.02);
      osc2.stop(endTime + 0.02);
      oscSub.stop(endTime + 0.02);
      vibrato.stop(endTime + 0.02);
      return;
    }

    if (voice === 'piano') {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(7200, freq * 8), startTime);
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(550, freq * 2.2),
        startTime + Math.min(duration * 1.4, 1.8)
      );

      const harmonics: Array<{ratio: number; amp: number; type: OscillatorType}> = [
        {ratio: 1, amp: 0.62, type: 'triangle'},
        {ratio: 2, amp: 0.24, type: 'sine'},
        {ratio: 3, amp: 0.1, type: 'sine'},
        {ratio: 4, amp: 0.04, type: 'sine'},
      ];

      const release = Math.min(0.6, Math.max(0.22, duration * 0.45));
      const endTime = startTime + duration + release;

      noteGain.gain.setValueAtTime(0.0001, startTime);
      noteGain.gain.linearRampToValueAtTime(velocityGain, startTime + 0.007);
      noteGain.gain.exponentialRampToValueAtTime(
        velocityGain * 0.48,
        startTime + Math.min(0.28, duration * 0.6)
      );
      noteGain.gain.exponentialRampToValueAtTime(0.0001, endTime);

      filter.connect(noteGain);

      for (const h of harmonics) {
        const osc = ctx.createOscillator();
        const hGain = ctx.createGain();
        osc.type = h.type;
        osc.frequency.setValueAtTime(freq * h.ratio, startTime);
        hGain.gain.value = h.amp;
        osc.connect(hGain);
        hGain.connect(filter);
        osc.start(startTime);
        osc.stop(endTime + 0.03);
      }
      return;
    }

    if (voice === 'guitar') {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(5400, freq * 7), startTime);
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(400, freq * 1.6),
        startTime + Math.min(duration + 0.5, 1.3)
      );

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, startTime);
      osc2.frequency.setValueAtTime(freq * 2, startTime);

      const g1 = ctx.createGain();
      const g2 = ctx.createGain();
      g1.gain.value = 0.42;
      g2.gain.value = 0.18;

      const endTime = startTime + duration + 0.45;
      noteGain.gain.setValueAtTime(0.0001, startTime);
      noteGain.gain.linearRampToValueAtTime(velocityGain * 0.9, startTime + 0.004);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, endTime);

      osc1.connect(g1);
      osc2.connect(g2);
      g1.connect(filter);
      g2.connect(filter);
      filter.connect(noteGain);

      osc1.start(startTime);
      osc2.start(startTime);
      osc1.stop(endTime + 0.02);
      osc2.stop(endTime + 0.02);
      return;
    }

    if (voice === 'flute') {
      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const vibrato = ctx.createOscillator();
      const vibGain = ctx.createGain();
      const hGain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);
      harmonic.type = 'triangle';
      harmonic.frequency.setValueAtTime(freq * 2, startTime);
      hGain.gain.value = 0.08;

      vibrato.type = 'sine';
      vibrato.frequency.setValueAtTime(5.2, startTime);
      vibGain.gain.value = freq * 0.007;
      vibrato.connect(vibGain);
      vibGain.connect(osc.frequency);

      const attack = Math.min(0.09, duration * 0.25);
      const endTime = startTime + duration + 0.14;
      noteGain.gain.setValueAtTime(0.0001, startTime);
      noteGain.gain.linearRampToValueAtTime(velocityGain * 0.72, startTime + attack);
      noteGain.gain.setValueAtTime(velocityGain * 0.68, startTime + duration * 0.85);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, endTime);

      osc.connect(noteGain);
      harmonic.connect(hGain);
      hGain.connect(noteGain);

      osc.start(startTime);
      harmonic.start(startTime);
      vibrato.start(startTime);
      osc.stop(endTime + 0.02);
      harmonic.stop(endTime + 0.02);
      vibrato.stop(endTime + 0.02);
      return;
    }

    if (voice === 'strings') {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1950, startTime);

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc1.frequency.setValueAtTime(freq, startTime);
      osc2.frequency.setValueAtTime(freq * 1.004, startTime);

      const attack = Math.min(0.16, duration * 0.35);
      const endTime = startTime + duration + 0.32;
      noteGain.gain.setValueAtTime(0.0001, startTime);
      noteGain.gain.linearRampToValueAtTime(velocityGain * 0.36, startTime + attack);
      noteGain.gain.setValueAtTime(velocityGain * 0.34, startTime + duration);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, endTime);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(noteGain);

      osc1.start(startTime);
      osc2.start(startTime);
      osc1.stop(endTime + 0.02);
      osc2.stop(endTime + 0.02);
      return;
    }

    // Marimba
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const ovGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 4, startTime);

    ovGain.gain.setValueAtTime(0.24, startTime);
    ovGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.09);

    const endTime = startTime + Math.min(duration + 0.25, 0.85);
    noteGain.gain.setValueAtTime(0.0001, startTime);
    noteGain.gain.linearRampToValueAtTime(velocityGain * 0.9, startTime + 0.004);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, endTime);

    osc.connect(noteGain);
    overtone.connect(ovGain);
    ovGain.connect(noteGain);

    osc.start(startTime);
    overtone.start(startTime);
    osc.stop(endTime + 0.02);
    overtone.stop(endTime + 0.02);
  }
}

export const audioEngine = new MusicAudioEngine();
