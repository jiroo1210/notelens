import React, {useState} from 'react';
import {ChevronRight, Music, Play, Trash2} from 'lucide-react';
import type {ScannedScore} from '../types/music';

interface ScoreLibraryProps {
  savedScores: ScannedScore[];
  sampleScores: ScannedScore[];
  currentScoreId: string;
  onSelectScore: (score: ScannedScore, autoPlay?: boolean) => void;
  onDeleteScore: (id: string) => void;
}

export const ScoreLibrary: React.FC<ScoreLibraryProps> = ({
  savedScores,
  sampleScores,
  currentScoreId,
  onSelectScore,
  onDeleteScore,
}) => {
  const [filter, setFilter] = useState<'all' | 'scanned' | 'samples'>('all');

  const visibleScores =
    filter === 'scanned'
      ? savedScores
      : filter === 'samples'
        ? sampleScores
        : [...savedScores, ...sampleScores];

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#171614]">
            Score Library
          </h2>
          <p className="mt-1 text-sm text-[#66635C]">
            Your scanned sheet music is stored locally on this device for offline practice.
          </p>
        </div>

        {/* Functional Filter Segmented Control */}
        <div className="flex items-center gap-1 rounded-xl bg-[#ECE9E2] p-1">
          {(
            [
              {id: 'all', label: `All (${savedScores.length + sampleScores.length})`},
              {id: 'scanned', label: `My Scans (${savedScores.length})`},
              {id: 'samples', label: `Practice (${sampleScores.length})`},
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
                filter === tab.id
                  ? 'bg-white text-[#171614] shadow-xs'
                  : 'text-[#5C5952] hover:text-[#171614]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {visibleScores.length === 0 ? (
        <div className="rounded-2xl border border-[#E6E3DC] bg-white px-6 py-12 text-center">
          <p className="font-display text-lg font-medium text-[#171614]">
            No scanned scores saved yet
          </p>
          <p className="mt-1 text-sm text-[#66635C]">
            Use the Camera Scanner to capture sheet music and it will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#E6E3DC] bg-white divide-y divide-[#EFECE5]">
          {visibleScores.map((score) => {
            const isCurrent = score.id === currentScoreId;
            const isUserScan = score.source !== 'sample';

            return (
              <div
                key={score.id}
                onClick={() => onSelectScore(score, false)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectScore(score, false);
                  }
                }}
                className={`flex min-h-[72px] items-center justify-between gap-4 px-4 sm:px-5 py-3.5 transition-colors cursor-pointer ${
                  isCurrent ? 'bg-[#2451D6]/[0.05]' : 'hover:bg-[#F8F7F4]'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      isCurrent
                        ? 'bg-[#2451D6] text-white'
                        : 'bg-[#F3F1EC] text-[#3A3834]'
                    }`}
                  >
                    <Music className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate text-sm sm:text-base font-semibold text-[#171614]">
                      {score.title}
                    </h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#66635C]">
                      <span>{score.composer || (isUserScan ? 'Scanned Score' : 'Practice Piece')}</span>
                      {score.clef === 'satb' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#2451D6]">SATB</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{score.keySignature}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{score.timeSignature}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{score.tempo} BPM</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {score.notes.length} {score.clef === 'satb' ? 'beats' : 'notes'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectScore(score, true);
                    }}
                    aria-label={`Play ${score.title}`}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#F3F1EC] text-[#171614] hover:bg-[#2451D6] hover:text-white transition cursor-pointer"
                  >
                    <Play className="h-4 w-4" />
                  </button>

                  {isUserScan && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteScore(score.id);
                      }}
                      aria-label={`Delete ${score.title}`}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-[#7A766E] hover:bg-red-50 hover:text-[#9E2A2B] transition cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}

                  <ChevronRight className="hidden sm:block h-4 w-4 text-[#A4A096] ml-1" />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
