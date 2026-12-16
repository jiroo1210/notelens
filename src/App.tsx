import {useCallback, useEffect, useMemo, useState} from 'react';
import {BookOpen, Camera, Music2, Pause, Play} from 'lucide-react';
import type {
  InstrumentVoice,
  MusicNote,
  SatbMixState,
  SatbVoicePart,
  ScannedScore,
} from './types/music';
import {DEFAULT_SATB_MIX} from './types/music';
import {SAMPLE_SCORES} from './lib/sampleScores';
import {audioEngine} from './lib/audioEngine';
import {getTotalDurationSeconds} from './lib/musicTheory';
import {CameraScanner} from './components/CameraScanner';
import {SheetStaff} from './components/SheetStaff';
import {SatbMixer} from './components/SatbMixer';
import {PlaybackControls} from './components/PlaybackControls';
import {PianoKeyboard} from './components/PianoKeyboard';
import {ScoreLibrary} from './components/ScoreLibrary';
import {OfflineIndicator, PWAInstallButton} from './components/PWAInstallButton';
import {useOnlineStatus} from './hooks/useOnlineStatus';

type ActiveTab = 'scanner' | 'score' | 'library';

const STORAGE_KEY = 'notelens.savedScores.v1';

function loadSavedScores(): ScannedScore[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function cloneDefaultMix(): SatbMixState {
  return {
    soprano: {...DEFAULT_SATB_MIX.soprano},
    alto: {...DEFAULT_SATB_MIX.alto},
    tenor: {...DEFAULT_SATB_MIX.tenor},
    bass: {...DEFAULT_SATB_MIX.bass},
  };
}

export default function App() {
  const isOnline = useOnlineStatus();

  const [activeTab, setActiveTab] = useState<ActiveTab>('scanner');
  const [savedScores, setSavedScores] = useState<ScannedScore[]>(() => loadSavedScores());
  const [currentScore, setCurrentScore] = useState<ScannedScore>(() => {
    const existing = loadSavedScores();
    return existing[0] ?? SAMPLE_SCORES[0];
  });

  const isSatbScore =
    currentScore.clef === 'satb' || currentScore.scoreFormat === 'satb';

  const [isPlaying, setIsPlaying] = useState(false);
  const [activeNoteIndex, setActiveNoteIndex] = useState<number | null>(null);
  const [selectedNoteIndex, setSelectedNoteIndex] = useState<number | null>(null);
  const [activePitches, setActivePitches] = useState<string[]>([]);

  const [tempo, setTempo] = useState<number>(currentScore.tempo);
  const [voice, setVoice] = useState<InstrumentVoice>(() =>
    currentScore.clef === 'satb' ? 'choir' : 'piano'
  );
  const [transpose, setTranspose] = useState<number>(0);
  const [loop, setLoop] = useState<boolean>(false);
  const [metronome, setMetronome] = useState<boolean>(false);
  const [showNoteLabels, setShowNoteLabels] = useState<boolean>(true);
  const [autoPlayOnScan, setAutoPlayOnScan] = useState<boolean>(true);
  const [satbMix, setSatbMix] = useState<SatbMixState>(() => cloneDefaultMix());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedScores));
    } catch {
      // Ignore storage quota issues
    }
  }, [savedScores]);

  useEffect(() => {
    audioEngine.updateOptions({tempo, voice, transpose, loop, metronome, satbMix});
  }, [tempo, voice, transpose, loop, metronome, satbMix]);

  useEffect(() => {
    return () => {
      audioEngine.stop();
    };
  }, []);

  const startPlayback = useCallback(
    (
      score: ScannedScore,
      fromIndex = 0,
      overrideTempo?: number,
      overrideVoice?: InstrumentVoice,
      overrideMix?: SatbMixState
    ) => {
      audioEngine.playSequence(
        score.notes,
        fromIndex,
        {
          tempo: overrideTempo ?? tempo,
          voice: overrideVoice ?? voice,
          transpose,
          loop,
          metronome,
          satbMix: overrideMix ?? satbMix,
        },
        {
          onNoteIndexChange: setActiveNoteIndex,
          onActivePitchesChange: setActivePitches,
          onPlaybackStateChange: setIsPlaying,
        }
      );
    },
    [loop, metronome, satbMix, tempo, transpose, voice]
  );

  const handleTogglePlay = useCallback(() => {
    if (isPlaying) {
      audioEngine.stop();
    } else {
      const startFrom =
        selectedNoteIndex !== null && selectedNoteIndex < currentScore.notes.length
          ? selectedNoteIndex
          : 0;
      startPlayback(currentScore, startFrom);
    }
  }, [currentScore, isPlaying, selectedNoteIndex, startPlayback]);

  const handleStop = useCallback(() => {
    audioEngine.stop();
  }, []);

  const handleRestart = useCallback(() => {
    setSelectedNoteIndex(null);
    startPlayback(currentScore, 0);
  }, [currentScore, startPlayback]);

  const handleScoreScanned = useCallback(
    (scanned: ScannedScore, shouldAutoPlay: boolean) => {
      audioEngine.stop();
      const freshMix = cloneDefaultMix();
      const nextVoice: InstrumentVoice =
        scanned.clef === 'satb' ? 'choir' : voice === 'choir' ? 'piano' : voice;

      setCurrentScore(scanned);
      setTempo(scanned.tempo);
      setVoice(nextVoice);
      setTranspose(0);
      setSatbMix(freshMix);
      setSelectedNoteIndex(null);
      setSavedScores((prev) => [scanned, ...prev].slice(0, 30));

      if (shouldAutoPlay) {
        startPlayback(scanned, 0, scanned.tempo, nextVoice, freshMix);
      }
    },
    [startPlayback, voice]
  );

  const handleSelectScore = useCallback(
    (score: ScannedScore, autoPlay = false) => {
      audioEngine.stop();
      const freshMix = cloneDefaultMix();
      const nextVoice: InstrumentVoice =
        score.clef === 'satb' ? 'choir' : voice === 'choir' ? 'piano' : voice;

      setCurrentScore(score);
      setTempo(score.tempo);
      setVoice(nextVoice);
      setTranspose(0);
      setSatbMix(freshMix);
      setSelectedNoteIndex(null);
      setActiveTab('score');

      if (autoPlay) {
        startPlayback(score, 0, score.tempo, nextVoice, freshMix);
      }
    },
    [startPlayback, voice]
  );

  const handleDeleteScore = useCallback(
    (id: string) => {
      setSavedScores((prev) => prev.filter((s) => s.id !== id));
      if (currentScore.id === id) {
        audioEngine.stop();
        setCurrentScore(SAMPLE_SCORES[0]);
        setTempo(SAMPLE_SCORES[0].tempo);
      }
    },
    [currentScore.id]
  );

  const handleSelectNote = useCallback(
    (index: number) => {
      const note = currentScore.notes[index];
      if (!note) return;
      setSelectedNoteIndex((prev) => (prev === index ? null : index));
      const played = audioEngine.playNoteEvent(note, voice, transpose, satbMix, 0.65);
      if (played.length > 0) {
        setActivePitches(played);
        window.setTimeout(() => {
          if (!audioEngine.getIsPlaying()) {
            setActivePitches([]);
          }
        }, 420);
      }
    },
    [currentScore.notes, satbMix, transpose, voice]
  );

  const handleUpdateNote = useCallback(
    (index: number, updated: Partial<MusicNote>) => {
      setCurrentScore((prev) => {
        const nextNotes = prev.notes.map((n, i) =>
          i === index ? {...n, ...updated} : n
        );
        const nextScore = {...prev, notes: nextNotes};

        if (prev.source !== 'sample') {
          setSavedScores((list) =>
            list.map((item) => (item.id === prev.id ? nextScore : item))
          );
        }

        const editedNote = nextNotes[index];
        if (editedNote) {
          audioEngine.playNoteEvent(editedNote, voice, transpose, satbMix, 0.55);
        }
        return nextScore;
      });
    },
    [satbMix, transpose, voice]
  );

  const handleDeleteNote = useCallback((index: number) => {
    setCurrentScore((prev) => {
      const nextNotes = prev.notes.filter((_, i) => i !== index);
      const nextScore = {...prev, notes: nextNotes};
      if (prev.source !== 'sample') {
        setSavedScores((list) =>
          list.map((item) => (item.id === prev.id ? nextScore : item))
        );
      }
      return nextScore;
    });
    setSelectedNoteIndex(null);
  }, []);

  const handleToggleSolo = useCallback((part: SatbVoicePart) => {
    setSatbMix((prev) => ({
      ...prev,
      [part]: {
        muted: false,
        solo: !prev[part].solo,
      },
    }));
  }, []);

  const handleToggleMute = useCallback((part: SatbVoicePart) => {
    setSatbMix((prev) => ({
      ...prev,
      [part]: {
        muted: !prev[part].muted,
        solo: !prev[part].muted ? false : prev[part].solo,
      },
    }));
  }, []);

  const handleResetMix = useCallback(() => {
    setSatbMix(cloneDefaultMix());
  }, []);

  const handleAuditionPart = useCallback(
    (part: SatbVoicePart) => {
      const refIdx = activeNoteIndex ?? selectedNoteIndex ?? 0;
      const refNote = currentScore.notes[refIdx] ?? currentScore.notes[0];
      const pitch = refNote?.voices?.[part];
      if (!pitch || pitch.toUpperCase() === 'REST') return;
      audioEngine.playSingleNote(pitch, voice, transpose, 0.75);
      setActivePitches([pitch]);
      window.setTimeout(() => {
        if (!audioEngine.getIsPlaying()) {
          setActivePitches([]);
        }
      }, 420);
    },
    [activeNoteIndex, currentScore.notes, selectedNoteIndex, transpose, voice]
  );

  const handlePressPianoKey = useCallback(
    (pitch: string) => {
      audioEngine.playSingleNote(pitch, voice, 0, 0.65);
      setActivePitches([pitch]);
      window.setTimeout(() => {
        if (!audioEngine.getIsPlaying()) {
          setActivePitches([]);
        }
      }, 320);
    },
    [voice]
  );

  const totalDurationSec = useMemo(
    () => getTotalDurationSeconds(currentScore.notes, tempo),
    [currentScore.notes, tempo]
  );

  const currentBeatVoices = useMemo(() => {
    const idx = activeNoteIndex ?? selectedNoteIndex ?? 0;
    return currentScore.notes[idx]?.voices;
  }, [activeNoteIndex, currentScore.notes, selectedNoteIndex]);

  const scoreHeaderMeta = (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <div>
        <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#171614]">
          {currentScore.title}
        </h2>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#66635C]">
          <span className={isSatbScore ? 'font-semibold text-[#2451D6]' : 'capitalize'}>
            {isSatbScore ? 'SATB 4-Part' : `${currentScore.clef} clef`}
          </span>
          <span aria-hidden="true">·</span>
          <span>{currentScore.keySignature}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{currentScore.timeSignature}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{tempo} BPM</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {currentScore.notes.length} {isSatbScore ? 'beats' : 'notes'}
          </span>
        </div>
      </div>
    </div>
  );

  const keyboardStartOctave =
    isSatbScore || currentScore.clef === 'bass' ? 2 : 3;
  const keyboardOctaveCount = isSatbScore ? 4 : 3;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F4] text-[#171614]">
      {/* Strict 3-Zone Top Bar (52px on mobile, 64px on desktop) */}
      <header className="sticky top-0 z-30 h-[52px] lg:h-16 border-b border-[#E6E3DC] bg-[#F8F7F4]/92 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setActiveTab('scanner')}
            className="font-display text-xl font-semibold tracking-tight text-[#171614] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Notelens
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#5C5952]"
          >
            {(
              [
                {id: 'scanner', label: 'Camera Scanner'},
                {id: 'score', label: 'Score Studio'},
                {id: 'library', label: 'Library'},
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeTab === item.id
                    ? 'text-[#171614] font-semibold'
                    : 'hover:text-[#171614]'
                }`}
              >
                {item.label}
                {activeTab === item.id && (
                  <span className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-[#2451D6]" />
                )}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={handleTogglePlay}
              disabled={currentScore.notes.length === 0}
              className="hidden lg:inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#2451D6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D44B8] active:scale-[0.98] transition whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? 'Pause Audio' : 'Play Score'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 lg:px-8 pt-5 pb-24 lg:pb-12">
        {activeTab === 'scanner' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            <div className="lg:col-span-5 flex flex-col gap-4">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#171614]">
                  Sheet Music Scanner
                </h1>
                <p className="mt-1 text-sm text-[#66635C]">
                  Scan single-staff melodies or 4-part SATB choral sheets and hear every voice.
                </p>
              </div>

              <CameraScanner
                onScoreScanned={handleScoreScanned}
                autoPlayOnScan={autoPlayOnScan}
                onAutoPlayChange={setAutoPlayOnScan}
                isOnline={isOnline}
              />
            </div>

            <div className="lg:col-span-7 flex flex-col gap-4">
              {scoreHeaderMeta}

              <SheetStaff
                notes={currentScore.notes}
                clef={currentScore.clef}
                timeSignature={currentScore.timeSignature}
                activeNoteIndex={activeNoteIndex}
                selectedNoteIndex={selectedNoteIndex}
                transpose={transpose}
                showNoteLabels={showNoteLabels}
                satbMix={satbMix}
                onSelectNote={handleSelectNote}
                onUpdateNote={handleUpdateNote}
                onDeleteNote={handleDeleteNote}
              />

              {isSatbScore && (
                <SatbMixer
                  mix={satbMix}
                  currentVoices={currentBeatVoices}
                  transpose={transpose}
                  onToggleSolo={handleToggleSolo}
                  onToggleMute={handleToggleMute}
                  onResetMix={handleResetMix}
                  onAuditionPart={handleAuditionPart}
                />
              )}

              <PlaybackControls
                isPlaying={isPlaying}
                canPlay={currentScore.notes.length > 0}
                tempo={tempo}
                voice={voice}
                transpose={transpose}
                loop={loop}
                metronome={metronome}
                showNoteLabels={showNoteLabels}
                totalDurationSec={totalDurationSec}
                activeNoteNumber={activeNoteIndex !== null ? activeNoteIndex + 1 : null}
                totalNotes={currentScore.notes.length}
                onTogglePlay={handleTogglePlay}
                onStop={handleStop}
                onRestart={handleRestart}
                onTempoChange={setTempo}
                onVoiceChange={setVoice}
                onTransposeChange={setTranspose}
                onLoopToggle={() => setLoop((v) => !v)}
                onMetronomeToggle={() => setMetronome((v) => !v)}
                onToggleNoteLabels={() => setShowNoteLabels((v) => !v)}
              />

              <PianoKeyboard
                activePitches={activePitches}
                transpose={transpose}
                startOctave={keyboardStartOctave}
                octaveCount={keyboardOctaveCount}
                onPressKey={handlePressPianoKey}
              />
            </div>
          </div>
        )}

        {activeTab === 'score' && (
          <div className="flex flex-col gap-5 max-w-5xl mx-auto">
            <div className="flex flex-wrap items-end justify-between gap-4">
              {scoreHeaderMeta}
              <button
                type="button"
                onClick={() => setActiveTab('scanner')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D8D4CB] bg-white px-4 py-2 text-xs font-semibold text-[#171614] hover:bg-[#F3F1EC] transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Camera className="h-4 w-4" />
                <span>Scan New Sheet</span>
              </button>
            </div>

            {currentScore.summary && (
              <p className="text-sm text-[#5C5952] leading-relaxed max-w-2xl">
                {currentScore.summary}
              </p>
            )}

            <SheetStaff
              notes={currentScore.notes}
              clef={currentScore.clef}
              timeSignature={currentScore.timeSignature}
              activeNoteIndex={activeNoteIndex}
              selectedNoteIndex={selectedNoteIndex}
              transpose={transpose}
              showNoteLabels={showNoteLabels}
              satbMix={satbMix}
              onSelectNote={handleSelectNote}
              onUpdateNote={handleUpdateNote}
              onDeleteNote={handleDeleteNote}
            />

            {isSatbScore && (
              <SatbMixer
                mix={satbMix}
                currentVoices={currentBeatVoices}
                transpose={transpose}
                onToggleSolo={handleToggleSolo}
                onToggleMute={handleToggleMute}
                onResetMix={handleResetMix}
                onAuditionPart={handleAuditionPart}
              />
            )}

            <PlaybackControls
              isPlaying={isPlaying}
              canPlay={currentScore.notes.length > 0}
              tempo={tempo}
              voice={voice}
              transpose={transpose}
              loop={loop}
              metronome={metronome}
              showNoteLabels={showNoteLabels}
              totalDurationSec={totalDurationSec}
              activeNoteNumber={activeNoteIndex !== null ? activeNoteIndex + 1 : null}
              totalNotes={currentScore.notes.length}
              onTogglePlay={handleTogglePlay}
              onStop={handleStop}
              onRestart={handleRestart}
              onTempoChange={setTempo}
              onVoiceChange={setVoice}
              onTransposeChange={setTranspose}
              onLoopToggle={() => setLoop((v) => !v)}
              onMetronomeToggle={() => setMetronome((v) => !v)}
              onToggleNoteLabels={() => setShowNoteLabels((v) => !v)}
            />

            <PianoKeyboard
              activePitches={activePitches}
              transpose={transpose}
              startOctave={keyboardStartOctave}
              octaveCount={keyboardOctaveCount}
              onPressKey={handlePressPianoKey}
            />
          </div>
        )}

        {activeTab === 'library' && (
          <div className="max-w-4xl mx-auto">
            <ScoreLibrary
              savedScores={savedScores}
              sampleScores={SAMPLE_SCORES}
              currentScoreId={currentScore.id}
              onSelectScore={handleSelectScore}
              onDeleteScore={handleDeleteScore}
            />
          </div>
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#E6E3DC] bg-[#F8F7F4]/95 backdrop-blur-md pb-safe lg:hidden"
      >
        <div className="grid grid-cols-3 h-[60px] items-center">
          {(
            [
              {id: 'scanner', label: 'Scan', Icon: Camera},
              {id: 'score', label: 'Score', Icon: Music2},
              {id: 'library', label: 'Library', Icon: BookOpen},
            ] as const
          ).map(({id, label, Icon}) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  isActive ? 'text-[#2451D6]' : 'text-[#66635C]'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.3 : 1.8} />
                <span className="text-[11px] font-medium tracking-tight">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator />
    </div>
  );
}
