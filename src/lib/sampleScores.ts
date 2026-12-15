import type {MusicNote, NoteDuration, ScannedScore} from '../types/music';
import {durationToBeats, getStaffStep, parseBeatsPerMeasure, parsePitch} from './musicTheory';

function makeNotes(
  raw: Array<[string, NoteDuration, string[]?]>,
  beatsPerMeasure = 4
): MusicNote[] {
  let beatAcc = 0;
  return raw.map(([pitch, duration, chord], index) => {
    const measure = Math.floor(beatAcc / beatsPerMeasure) + 1;
    beatAcc += durationToBeats(duration);
    return {
      id: `n-${index}-${pitch}`,
      pitch,
      ...(chord ? {chord} : {}),
      duration,
      measure,
    };
  });
}

export const SAMPLE_SCORES: ScannedScore[] = [
  {
    id: 'sample-ode-to-joy',
    title: 'Ode to Joy',
    composer: 'L. van Beethoven',
    clef: 'treble',
    keySignature: 'C major',
    timeSignature: '4/4',
    tempo: 112,
    confidence: 'high',
    source: 'sample',
    createdAt: 1735000000000,
    summary: 'Opening 8-measure theme from Symphony No. 9 in C major.',
    notes: makeNotes(
      [
        ['E4', 'quarter', ['C4']],
        ['E4', 'quarter'],
        ['F4', 'quarter'],
        ['G4', 'quarter'],
        ['G4', 'quarter', ['B3']],
        ['F4', 'quarter'],
        ['E4', 'quarter'],
        ['D4', 'quarter'],
        ['C4', 'quarter', ['E3']],
        ['C4', 'quarter'],
        ['D4', 'quarter'],
        ['E4', 'quarter'],
        ['E4', 'dotted-quarter', ['C4']],
        ['D4', 'eighth'],
        ['D4', 'half'],
        ['E4', 'quarter', ['C4']],
        ['E4', 'quarter'],
        ['F4', 'quarter'],
        ['G4', 'quarter'],
        ['G4', 'quarter', ['B3']],
        ['F4', 'quarter'],
        ['E4', 'quarter'],
        ['D4', 'quarter'],
        ['C4', 'quarter', ['E3']],
        ['C4', 'quarter'],
        ['D4', 'quarter'],
        ['E4', 'quarter'],
        ['D4', 'dotted-quarter', ['G3']],
        ['C4', 'eighth'],
        ['C4', 'half', ['E3']],
      ],
      4
    ),
  },
  {
    id: 'sample-minuet-g',
    title: 'Minuet in G Major',
    composer: 'Christian Petzold',
    clef: 'treble',
    keySignature: 'G major',
    timeSignature: '3/4',
    tempo: 118,
    confidence: 'high',
    source: 'sample',
    createdAt: 1735000100000,
    summary: 'Classic Baroque dance theme in triple meter with bright eighth-note runs.',
    notes: makeNotes(
      [
        ['D5', 'quarter', ['G4']],
        ['G4', 'eighth'],
        ['A4', 'eighth'],
        ['B4', 'eighth'],
        ['C5', 'eighth'],
        ['D5', 'quarter', ['B4']],
        ['G4', 'quarter'],
        ['G4', 'quarter'],
        ['E5', 'quarter', ['C5']],
        ['C5', 'eighth'],
        ['D5', 'eighth'],
        ['E5', 'eighth'],
        ['F#5', 'eighth'],
        ['G5', 'quarter', ['B4']],
        ['G4', 'quarter'],
        ['G4', 'quarter'],
        ['C5', 'quarter', ['E4']],
        ['D5', 'eighth'],
        ['C5', 'eighth'],
        ['B4', 'eighth'],
        ['A4', 'eighth'],
        ['B4', 'quarter', ['D4']],
        ['C5', 'eighth'],
        ['B4', 'eighth'],
        ['A4', 'eighth'],
        ['G4', 'eighth'],
        ['F#4', 'quarter', ['D4']],
        ['G4', 'eighth'],
        ['A4', 'eighth'],
        ['B4', 'eighth'],
        ['G4', 'eighth'],
        ['A4', 'dotted-half', ['D4']],
      ],
      3
    ),
  },
  {
    id: 'sample-fur-elise',
    title: 'Für Elise (Opening Motif)',
    composer: 'L. van Beethoven',
    clef: 'treble',
    keySignature: 'A minor',
    timeSignature: '3/4',
    tempo: 116,
    confidence: 'high',
    source: 'sample',
    createdAt: 1735000200000,
    summary: 'Signature chromatic E–D♯–E motif in A minor with gentle arpeggiated cadence.',
    notes: makeNotes(
      [
        ['E5', 'eighth'],
        ['D#5', 'eighth'],
        ['E5', 'eighth'],
        ['D#5', 'eighth'],
        ['E5', 'eighth'],
        ['B4', 'eighth'],
        ['D5', 'eighth'],
        ['C5', 'eighth'],
        ['A4', 'quarter', ['A3']],
        ['REST', 'eighth'],
        ['C4', 'eighth'],
        ['E4', 'eighth'],
        ['A4', 'eighth'],
        ['B4', 'quarter', ['E3']],
        ['REST', 'eighth'],
        ['E4', 'eighth'],
        ['G#4', 'eighth'],
        ['B4', 'eighth'],
        ['C5', 'quarter', ['A3']],
        ['REST', 'eighth'],
        ['E4', 'eighth'],
        ['E5', 'eighth'],
        ['D#5', 'eighth'],
        ['E5', 'eighth'],
        ['D#5', 'eighth'],
        ['E5', 'eighth'],
        ['B4', 'eighth'],
        ['D5', 'eighth'],
        ['C5', 'eighth'],
        ['A4', 'half', ['A3', 'E4']],
      ],
      3
    ),
  },
  {
    id: 'sample-twinkle-mozart',
    title: 'Ah! vous dirai-je, Maman',
    composer: 'W. A. Mozart',
    clef: 'treble',
    keySignature: 'C major',
    timeSignature: '4/4',
    tempo: 104,
    confidence: 'high',
    source: 'sample',
    createdAt: 1735000300000,
    summary: 'Clear C major melody ideal for verifying optical pitch recognition.',
    notes: makeNotes(
      [
        ['C4', 'quarter'],
        ['C4', 'quarter'],
        ['G4', 'quarter'],
        ['G4', 'quarter'],
        ['A4', 'quarter'],
        ['A4', 'quarter'],
        ['G4', 'half'],
        ['F4', 'quarter'],
        ['F4', 'quarter'],
        ['E4', 'quarter'],
        ['E4', 'quarter'],
        ['D4', 'quarter'],
        ['D4', 'quarter'],
        ['C4', 'half'],
      ],
      4
    ),
  },
];

/**
 * Renders a crisp printed sheet-music image on an offscreen canvas so users
 * can test the full Gemini Vision OMR pipeline even without physical sheet music nearby.
 */
export function renderScoreToSheetImage(score: ScannedScore): string {
  const width = 1120;
  const height = 560;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Paper background
  ctx.fillStyle = '#FCFBF8';
  ctx.fillRect(0, 0, width, height);

  // Subtle printed page border
  ctx.strokeStyle = '#E2DFD7';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  // Title & metadata
  ctx.fillStyle = '#141413';
  ctx.textAlign = 'center';
  ctx.font = '600 30px Georgia, serif';
  ctx.fillText(score.title, width / 2, 76);

  if (score.composer) {
    ctx.textAlign = 'right';
    ctx.font = 'italic 16px Georgia, serif';
    ctx.fillStyle = '#4A4843';
    ctx.fillText(score.composer, width - 56, 102);
  }

  ctx.textAlign = 'left';
  ctx.font = '600 15px sans-serif';
  ctx.fillStyle = '#2A2926';
  ctx.fillText(`♩ = ${score.tempo}`, 64, 102);

  // Split notes across up to 2 staves (max 16 notes per line for crisp OMR legibility)
  const perRow = Math.min(16, Math.max(8, Math.ceil(score.notes.length / 2)));
  const rows = [score.notes.slice(0, perRow), score.notes.slice(perRow, perRow * 2)].filter(
    (r) => r.length > 0
  );

  const beatsPerMeasure = parseBeatsPerMeasure(score.timeSignature);
  const lineSpacing = 15;
  const staffLeft = 68;
  const staffRight = width - 64;

  rows.forEach((rowNotes, rowIdx) => {
    const staffTop = rowIdx === 0 ? 175 : 370;
    const staffBottom = staffTop + lineSpacing * 4;

    // 5 staff lines
    ctx.strokeStyle = '#1D1C1A';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 5; i++) {
      const y = staffTop + i * lineSpacing;
      ctx.beginPath();
      ctx.moveTo(staffLeft, y);
      ctx.lineTo(staffRight, y);
      ctx.stroke();
    }

    // Left & right barlines
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(staffLeft, staffTop);
    ctx.lineTo(staffLeft, staffBottom);
    ctx.moveTo(staffRight, staffTop);
    ctx.lineTo(staffRight, staffBottom);
    ctx.stroke();

    // Clef glyph
    ctx.fillStyle = '#141413';
    ctx.textAlign = 'left';
    if (score.clef === 'bass') {
      ctx.font = '64px Georgia, serif';
      ctx.fillText('𝄢', staffLeft + 8, staffTop + 50);
    } else {
      ctx.font = '74px Georgia, serif';
      ctx.fillText('𝄞', staffLeft + 6, staffTop + 56);
    }

    // Time signature on first system
    let notesStartX = staffLeft + 68;
    if (rowIdx === 0) {
      const [num, den] = score.timeSignature.split('/');
      ctx.font = 'bold 26px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(num || '4', staffLeft + 74, staffTop + 26);
      ctx.fillText(den || '4', staffLeft + 74, staffTop + 55);
      notesStartX = staffLeft + 108;
    }

    const usableWidth = staffRight - notesStartX - 28;
    const spacing = usableWidth / Math.max(1, rowNotes.length);

    let beatInMeasure = 0;

    rowNotes.forEach((note, idx) => {
      const x = notesStartX + idx * spacing + spacing * 0.45;
      const isRest = note.pitch.toUpperCase() === 'REST';

      if (isRest) {
        ctx.fillStyle = '#141413';
        ctx.font = '32px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('𝄽', x, staffTop + 40);
      } else {
        const step = getStaffStep(note.pitch, score.clef);
        const y = staffBottom - step * (lineSpacing / 2);

        // Ledger lines
        ctx.strokeStyle = '#1D1C1A';
        ctx.lineWidth = 1.6;
        if (step <= -2) {
          for (let s = -2; s >= step; s -= 2) {
            const ly = staffBottom - s * (lineSpacing / 2);
            ctx.beginPath();
            ctx.moveTo(x - 14, ly);
            ctx.lineTo(x + 14, ly);
            ctx.stroke();
          }
        }
        if (step >= 10) {
          for (let s = 10; s <= step; s += 2) {
            const ly = staffBottom - s * (lineSpacing / 2);
            ctx.beginPath();
            ctx.moveTo(x - 14, ly);
            ctx.lineTo(x + 14, ly);
            ctx.stroke();
          }
        }

        // Accidental
        const parsed = parsePitch(note.pitch);
        if (parsed?.accidental) {
          ctx.fillStyle = '#141413';
          ctx.font = 'bold 22px Georgia, serif';
          ctx.textAlign = 'right';
          ctx.fillText(parsed.accidental === '#' ? '♯' : '♭', x - 11, y + 7);
        }

        // Notehead
        const isHollow =
          note.duration === 'whole' ||
          note.duration === 'half' ||
          note.duration === 'dotted-half';
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-0.28);
        ctx.beginPath();
        ctx.ellipse(0, 0, 8.5, 6, 0, 0, Math.PI * 2);
        if (isHollow) {
          ctx.fillStyle = '#FCFBF8';
          ctx.fill();
          ctx.lineWidth = 2.4;
          ctx.strokeStyle = '#141413';
          ctx.stroke();
        } else {
          ctx.fillStyle = '#141413';
          ctx.fill();
        }
        ctx.restore();

        // Dot
        if (note.duration === 'dotted-half' || note.duration === 'dotted-quarter') {
          ctx.fillStyle = '#141413';
          ctx.beginPath();
          ctx.arc(x + 14, y - (step % 2 === 0 ? 4 : 0), 2.8, 0, Math.PI * 2);
          ctx.fill();
        }

        // Stem + Flag
        if (note.duration !== 'whole') {
          const stemUp = step < 4;
          const stemX = stemUp ? x + 7.5 : x - 7.5;
          const stemEndY = stemUp ? y - 42 : y + 42;
          ctx.strokeStyle = '#141413';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(stemX, y);
          ctx.lineTo(stemX, stemEndY);
          ctx.stroke();

          if (note.duration === 'eighth' || note.duration === 'sixteenth') {
            const dir = stemUp ? 1 : -1;
            ctx.beginPath();
            ctx.moveTo(stemX, stemEndY);
            ctx.quadraticCurveTo(stemX + 12, stemEndY + 8 * dir, stemX + 8, stemEndY + 20 * dir);
            ctx.stroke();
            if (note.duration === 'sixteenth') {
              ctx.beginPath();
              ctx.moveTo(stemX, stemEndY + 8 * dir);
              ctx.quadraticCurveTo(
                stemX + 12,
                stemEndY + 16 * dir,
                stemX + 8,
                stemEndY + 28 * dir
              );
              ctx.stroke();
            }
          }
        }
      }

      beatInMeasure += durationToBeats(note.duration);
      if (beatInMeasure >= beatsPerMeasure - 0.01 && idx < rowNotes.length - 1) {
        const barX = x + spacing * 0.5;
        ctx.strokeStyle = '#1D1C1A';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(barX, staffTop);
        ctx.lineTo(barX, staffBottom);
        ctx.stroke();
        beatInMeasure = 0;
      }
    });
  });

  return canvas.toDataURL('image/jpeg', 0.92);
}
