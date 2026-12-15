import React, {useEffect, useMemo, useRef} from 'react';
import type {ClefType, MusicNote, NoteDuration} from '../types/music';
import {
  DURATION_LABELS,
  durationToBeats,
  formatPitchLabel,
  getStaffStep,
  parseBeatsPerMeasure,
  parsePitch,
  transposePitch,
} from '../lib/musicTheory';
import {ArrowDown, ArrowUp, Trash2} from 'lucide-react';

interface SheetStaffProps {
  notes: MusicNote[];
  clef: ClefType;
  timeSignature: string;
  activeNoteIndex: number | null;
  selectedNoteIndex: number | null;
  transpose: number;
  showNoteLabels: boolean;
  onSelectNote: (index: number) => void;
  onUpdateNote: (index: number, updated: Partial<MusicNote>) => void;
  onDeleteNote: (index: number) => void;
}

const DURATIONS: NoteDuration[] = [
  'whole',
  'dotted-half',
  'half',
  'dotted-quarter',
  'quarter',
  'eighth',
  'sixteenth',
];

export const SheetStaff: React.FC<SheetStaffProps> = ({
  notes,
  clef,
  timeSignature,
  activeNoteIndex,
  selectedNoteIndex,
  transpose,
  showNoteLabels,
  onSelectNote,
  onUpdateNote,
  onDeleteNote,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const lineSpacing = 14;
  const staffTop = 58;
  const staffBottom = staffTop + lineSpacing * 4; // 114
  const svgHeight = 190;
  const leftMargin = 20;
  const headerWidth = 92;
  const noteSlotWidth = 54;

  const beatsPerMeasure = useMemo(
    () => parseBeatsPerMeasure(timeSignature),
    [timeSignature]
  );

  const layout = useMemo(() => {
    const items: Array<{
      index: number;
      note: MusicNote;
      x: number;
      barlineAfterX: number | null;
      measureStartNumber: number | null;
    }> = [];

    let cursorX = leftMargin + headerWidth;
    let beatAcc = 0;
    let measureNum = 1;

    notes.forEach((note, index) => {
      const isMeasureStart = beatAcc < 0.01;
      const x = cursorX + noteSlotWidth * 0.5;
      beatAcc += durationToBeats(note.duration);

      let barlineAfterX: number | null = null;
      if (beatAcc >= beatsPerMeasure - 0.01 && index < notes.length - 1) {
        barlineAfterX = cursorX + noteSlotWidth;
        cursorX += noteSlotWidth + 14;
        beatAcc = 0;
        measureNum += 1;
      } else {
        cursorX += noteSlotWidth;
      }

      items.push({
        index,
        note,
        x,
        barlineAfterX,
        measureStartNumber: isMeasureStart ? measureNum : null,
      });
    });

    const totalWidth = Math.max(540, cursorX + 36);
    return {items, totalWidth};
  }, [beatsPerMeasure, notes]);

  // Smoothly keep active playing note in view
  useEffect(() => {
    if (activeNoteIndex === null || !scrollContainerRef.current) return;
    const item = layout.items[activeNoteIndex];
    if (!item) return;

    const container = scrollContainerRef.current;
    const targetScroll = item.x - container.clientWidth * 0.38;
    container.scrollTo({
      left: Math.max(0, targetScroll),
      behavior: 'smooth',
    });
  }, [activeNoteIndex, layout.items]);

  const [timeNum, timeDen] = timeSignature.split('/');
  const selectedNote =
    selectedNoteIndex !== null && notes[selectedNoteIndex]
      ? notes[selectedNoteIndex]
      : null;

  const renderNoteHead = (
    pitch: string,
    duration: NoteDuration,
    x: number,
    color: string,
    keySuffix: string
  ) => {
    const displayPitch = transposePitch(pitch, transpose);
    const step = getStaffStep(displayPitch, clef);
    const y = staffBottom - step * (lineSpacing / 2);
    const parsed = parsePitch(displayPitch);
    const isHollow =
      duration === 'whole' || duration === 'half' || duration === 'dotted-half';

    const ledgerSteps: number[] = [];
    if (step <= -2) {
      for (let s = -2; s >= step; s -= 2) ledgerSteps.push(s);
    } else if (step >= 10) {
      for (let s = 10; s <= step; s += 2) ledgerSteps.push(s);
    }

    return (
      <g key={keySuffix}>
        {/* Ledger lines */}
        {ledgerSteps.map((s) => {
          const ly = staffBottom - s * (lineSpacing / 2);
          return (
            <line
              key={`l-${s}`}
              x1={x - 13}
              y1={ly}
              x2={x + 13}
              y2={ly}
              stroke="#2C2A27"
              strokeWidth="1.4"
            />
          );
        })}

        {/* Accidental */}
        {parsed?.accidental && (
          <text
            x={x - 12}
            y={y + 5}
            textAnchor="end"
            fontSize="16"
            fontWeight="600"
            fill={color}
          >
            {parsed.accidental === '#' ? '♯' : '♭'}
          </text>
        )}

        {/* Notehead ellipse */}
        <ellipse
          cx={x}
          cy={y}
          rx={7.2}
          ry={5.1}
          transform={`rotate(-18 ${x} ${y})`}
          fill={isHollow ? '#FFFFFF' : color}
          stroke={color}
          strokeWidth={isHollow ? 2.2 : 1.2}
        />

        {/* Augmentation Dot */}
        {(duration === 'dotted-half' || duration === 'dotted-quarter') && (
          <circle
            cx={x + 12.5}
            cy={step % 2 === 0 ? y - 3.5 : y}
            r={2.3}
            fill={color}
          />
        )}
      </g>
    );
  };

  if (notes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E6E3DC] bg-white px-6 py-12 text-center">
        <p className="font-display text-lg font-medium text-[#171614]">
          No notes loaded yet
        </p>
        <p className="mt-1 text-sm text-[#66635C]">
          Scan a sheet music page with the camera or open a piece from the library.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={scrollContainerRef}
        className="w-full overflow-x-auto rounded-2xl border border-[#E6E3DC] bg-white"
      >
        <svg
          width={layout.totalWidth}
          height={svgHeight}
          viewBox={`0 0 ${layout.totalWidth} ${svgHeight}`}
          role="img"
          aria-label="Interactive musical staff notation"
          className="block select-none"
        >
          {/* 5 Staff lines */}
          {[0, 1, 2, 3, 4].map((i) => {
            const y = staffTop + i * lineSpacing;
            return (
              <line
                key={i}
                x1={leftMargin}
                y1={y}
                x2={layout.totalWidth - 20}
                y2={y}
                stroke="#3A3834"
                strokeWidth="1.2"
              />
            );
          })}

          {/* Opening & closing barlines */}
          <line
            x1={leftMargin}
            y1={staffTop}
            x2={leftMargin}
            y2={staffBottom}
            stroke="#171614"
            strokeWidth="2"
          />
          <line
            x1={layout.totalWidth - 25}
            y1={staffTop}
            x2={layout.totalWidth - 25}
            y2={staffBottom}
            stroke="#171614"
            strokeWidth="1.4"
          />
          <line
            x1={layout.totalWidth - 20}
            y1={staffTop}
            x2={layout.totalWidth - 20}
            y2={staffBottom}
            stroke="#171614"
            strokeWidth="3.2"
          />

          {/* Clef symbol */}
          <text
            x={leftMargin + 8}
            y={clef === 'bass' ? staffTop + 44 : staffTop + 48}
            fontSize={clef === 'bass' ? '52' : '64'}
            fill="#171614"
            fontFamily="Georgia, serif"
          >
            {clef === 'bass' ? '𝄢' : '𝄞'}
          </text>

          {/* Time signature */}
          <text
            x={leftMargin + 64}
            y={staffTop + 23}
            textAnchor="middle"
            fontSize="22"
            fontWeight="700"
            fill="#171614"
            fontFamily="Fraunces, Georgia, serif"
          >
            {timeNum || '4'}
          </text>
          <text
            x={leftMargin + 64}
            y={staffTop + 49}
            textAnchor="middle"
            fontSize="22"
            fontWeight="700"
            fill="#171614"
            fontFamily="Fraunces, Georgia, serif"
          >
            {timeDen || '4'}
          </text>

          {/* Notes & barlines */}
          {layout.items.map(({index, note, x, barlineAfterX, measureStartNumber}) => {
            const isActive = activeNoteIndex === index;
            const isSelected = selectedNoteIndex === index;
            const isRest = note.pitch.toUpperCase() === 'REST';
            const noteColor = isActive
              ? '#2451D6'
              : isSelected
                ? '#C87D18'
                : '#171614';

            const allPitches = isRest
              ? []
              : Array.from(new Set([note.pitch, ...(note.chord ?? [])])).filter(
                  (p) => p.toUpperCase() !== 'REST'
                );

            const steps = allPitches.map((p) =>
              getStaffStep(transposePitch(p, transpose), clef)
            );
            const minStep = steps.length ? Math.min(...steps) : 4;
            const maxStep = steps.length ? Math.max(...steps) : 4;
            const avgStep = steps.length ? (minStep + maxStep) / 2 : 4;
            const stemUp = avgStep < 4;

            const lowestY = staffBottom - minStep * (lineSpacing / 2);
            const highestY = staffBottom - maxStep * (lineSpacing / 2);
            const stemX = stemUp ? x + 6.5 : x - 6.5;
            const stemStartY = stemUp ? lowestY : highestY;
            const stemEndY = stemUp ? highestY - 36 : lowestY + 36;

            return (
              <g
                key={note.id}
                onClick={() => onSelectNote(index)}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={`Note ${index + 1}: ${
                  isRest ? 'Rest' : formatPitchLabel(transposePitch(note.pitch, transpose))
                }, ${DURATION_LABELS[note.duration]}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectNote(index);
                  }
                }}
              >
                {/* Measure number */}
                {measureStartNumber !== null && (
                  <text
                    x={x - 18}
                    y={staffTop - 16}
                    fontSize="10"
                    fill="#8A857C"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {measureStartNumber}
                  </text>
                )}

                {/* Active / Selected playhead column highlight */}
                {(isActive || isSelected) && (
                  <rect
                    x={x - 20}
                    y={26}
                    width={40}
                    height={146}
                    rx={10}
                    fill={isActive ? 'rgba(36, 81, 214, 0.11)' : 'rgba(200, 125, 24, 0.10)'}
                  />
                )}

                {/* Generous invisible hit area for touch ergonomics */}
                <rect
                  x={x - 24}
                  y={16}
                  width={48}
                  height={162}
                  fill="transparent"
                />

                {isRest ? (
                  <text
                    x={x}
                    y={staffTop + 37}
                    textAnchor="middle"
                    fontSize="28"
                    fill={noteColor}
                    fontFamily="Georgia, serif"
                  >
                    {note.duration === 'eighth' || note.duration === 'sixteenth'
                      ? '𝄾'
                      : '𝄽'}
                  </text>
                ) : (
                  <>
                    {/* Stem & Flag */}
                    {note.duration !== 'whole' && (
                      <g>
                        <line
                          x1={stemX}
                          y1={stemStartY}
                          x2={stemX}
                          y2={stemEndY}
                          stroke={noteColor}
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                        {(note.duration === 'eighth' ||
                          note.duration === 'sixteenth') && (
                          <path
                            d={
                              stemUp
                                ? `M ${stemX} ${stemEndY} C ${stemX + 10} ${stemEndY + 6}, ${stemX + 12} ${stemEndY + 14}, ${stemX + 5} ${stemEndY + 21}`
                                : `M ${stemX} ${stemEndY} C ${stemX + 10} ${stemEndY - 6}, ${stemX + 12} ${stemEndY - 14}, ${stemX + 5} ${stemEndY - 21}`
                            }
                            fill="none"
                            stroke={noteColor}
                            strokeWidth="2"
                            strokeLinecap="round"
                          />
                        )}
                        {note.duration === 'sixteenth' && (
                          <path
                            d={
                              stemUp
                                ? `M ${stemX} ${stemEndY + 7} C ${stemX + 10} ${stemEndY + 13}, ${stemX + 12} ${stemEndY + 21}, ${stemX + 5} ${stemEndY + 28}`
                                : `M ${stemX} ${stemEndY - 7} C ${stemX + 10} ${stemEndY - 13}, ${stemX + 12} ${stemEndY - 21}, ${stemX + 5} ${stemEndY - 28}`
                            }
                            fill="none"
                            stroke={noteColor}
                            strokeWidth="2"
                            strokeLinecap="round"
                          />
                        )}
                      </g>
                    )}

                    {/* Primary & Chord Noteheads */}
                    {allPitches.map((p, pIdx) =>
                      renderNoteHead(p, note.duration, x, noteColor, `${note.id}-${pIdx}`)
                    )}
                  </>
                )}

                {/* Pitch label below staff */}
                {showNoteLabels && (
                  <text
                    x={x}
                    y={svgHeight - 16}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight={isActive ? '600' : '500'}
                    fill={isActive ? '#2451D6' : '#66635C'}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {isRest ? '—' : formatPitchLabel(transposePitch(note.pitch, transpose))}
                  </text>
                )}

                {/* Measure barline */}
                {barlineAfterX !== null && (
                  <line
                    x1={barlineAfterX}
                    y1={staffTop}
                    x2={barlineAfterX}
                    y2={staffBottom}
                    stroke="#6B6760"
                    strokeWidth="1.2"
                  />
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Inline Note Fine-Tuner Bar when a note is tapped */}
      {selectedNote && selectedNoteIndex !== null && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6E3DC] bg-white px-4 py-2.5 text-sm">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs font-semibold text-[#171614] tabular-nums">
              Note #{selectedNoteIndex + 1}
            </span>
            <span className="text-[#9A958C]" aria-hidden="true">
              ·
            </span>
            <span className="font-mono text-sm font-semibold text-[#2451D6]">
              {selectedNote.pitch.toUpperCase() === 'REST'
                ? 'Rest'
                : formatPitchLabel(transposePitch(selectedNote.pitch, transpose))}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedNote.pitch.toUpperCase() !== 'REST' && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateNote(selectedNoteIndex, {
                      pitch: transposePitch(selectedNote.pitch, -1),
                    })
                  }
                  aria-label="Lower note by one semitone"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E6E3DC] bg-[#F8F7F4] text-[#171614] hover:bg-[#EFECE5] cursor-pointer"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateNote(selectedNoteIndex, {
                      pitch: transposePitch(selectedNote.pitch, 1),
                    })
                  }
                  aria-label="Raise note by one semitone"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E6E3DC] bg-[#F8F7F4] text-[#171614] hover:bg-[#EFECE5] cursor-pointer"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
              </div>
            )}

            <select
              aria-label="Note duration"
              value={selectedNote.duration}
              onChange={(e) =>
                onUpdateNote(selectedNoteIndex, {
                  duration: e.target.value as NoteDuration,
                })
              }
              className="h-10 rounded-lg border border-[#E6E3DC] bg-[#F8F7F4] px-2.5 text-xs font-medium text-[#171614]"
            >
              {DURATIONS.map((d) => (
                <option key={d} value={d}>
                  {DURATION_LABELS[d]}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => onDeleteNote(selectedNoteIndex)}
              aria-label="Remove note"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E6E3DC] bg-[#F8F7F4] text-[#9E2A2B] hover:bg-red-50 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
