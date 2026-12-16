import type {MusicNote, NoteDuration, SatbVoices, ScannedScore} from '../types/music';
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

function makeSatbNotes(
  raw: Array<[SatbVoices, NoteDuration, string?]>,
  beatsPerMeasure = 4
): MusicNote[] {
  let beatAcc = 0;
  return raw.map(([voices, duration, lyric], index) => {
    const measure = Math.floor(beatAcc / beatsPerMeasure) + 1;
    beatAcc += durationToBeats(duration);
    const primaryPitch =
      voices.soprano && voices.soprano !== 'REST'
        ? voices.soprano
        : voices.alto && voices.alto !== 'REST'
          ? voices.alto
          : voices.tenor && voices.tenor !== 'REST'
            ? voices.tenor
            : voices.bass || 'REST';
    const chord = [voices.alto, voices.tenor, voices.bass].filter(
      (p): p is string => Boolean(p && p !== 'REST' && p !== primaryPitch)
    );
    return {
      id: `satb-${index}-${primaryPitch}`,
      pitch: primaryPitch,
      ...(chord.length > 0 ? {chord} : {}),
      voices,
      duration,
      measure,
      ...(lyric ? {lyric} : {}),
    };
  });
}

export const SAMPLE_SCORES: ScannedScore[] = [
  {
    id: 'sample-satb-old-hundredth',
    title: 'Old Hundredth (SATB Chorale)',
    composer: 'Louis Bourgeois, 1551',
    scoreFormat: 'satb',
    clef: 'satb',
    keySignature: 'G major',
    timeSignature: '4/4',
    tempo: 92,
    confidence: 'high',
    source: 'sample',
    createdAt: 1735000400000,
    summary: 'Four-part SATB choral harmony in G major with independent Soprano, Alto, Tenor, and Bass lines.',
    notes: makeSatbNotes(
      [
        [{soprano: 'G4', alto: 'D4', tenor: 'B3', bass: 'G2'}, 'half', 'Praise'],
        [{soprano: 'G4', alto: 'D4', tenor: 'B3', bass: 'G3'}, 'quarter', 'God,'],
        [{soprano: 'F#4', alto: 'D4', tenor: 'A3', bass: 'D3'}, 'quarter', 'from'],
        [{soprano: 'E4', alto: 'B3', tenor: 'G3', bass: 'E3'}, 'quarter', 'whom'],
        [{soprano: 'D4', alto: 'A3', tenor: 'F#3', bass: 'B2'}, 'quarter', 'all'],
        [{soprano: 'G4', alto: 'B3', tenor: 'G3', bass: 'E3'}, 'half', 'bless-'],
        [{soprano: 'A4', alto: 'D4', tenor: 'F#3', bass: 'D3'}, 'quarter', 'ings'],
        [{soprano: 'B4', alto: 'D4', tenor: 'G3', bass: 'G2'}, 'dotted-half', 'flow;'],
        [{soprano: 'B4', alto: 'D4', tenor: 'G3', bass: 'G3'}, 'quarter', 'Praise'],
        [{soprano: 'B4', alto: 'D4', tenor: 'G3', bass: 'G3'}, 'quarter', 'Him,'],
        [{soprano: 'B4', alto: 'D4', tenor: 'G3', bass: 'E3'}, 'quarter', 'all'],
        [{soprano: 'A4', alto: 'D4', tenor: 'F#3', bass: 'D3'}, 'quarter', 'crea-'],
        [{soprano: 'G4', alto: 'D4', tenor: 'G3', bass: 'B2'}, 'quarter', 'tures'],
        [{soprano: 'C5', alto: 'E4', tenor: 'G3', bass: 'C3'}, 'half', 'here'],
        [{soprano: 'B4', alto: 'D4', tenor: 'G3', bass: 'D3'}, 'quarter', 'be-'],
        [{soprano: 'A4', alto: 'D4', tenor: 'F#3', bass: 'D3'}, 'half', 'low;'],
        [{soprano: 'G4', alto: 'D4', tenor: 'B3', bass: 'G2'}, 'whole', 'A-men.'],
      ],
      4
    ),
  },
  {
    id: 'sample-satb-amazing-grace',
    title: 'Amazing Grace (SATB)',
    composer: 'Early American Melody',
    scoreFormat: 'satb',
    clef: 'satb',
    keySignature: 'G major',
    timeSignature: '3/4',
    tempo: 84,
    confidence: 'high',
    source: 'sample',
    createdAt: 1735000350000,
    summary: 'Classic 4-voice choral arrangement in 3/4 time ideal for soloing individual vocal parts.',
    notes: makeSatbNotes(
      [
        [{soprano: 'D4', alto: 'B3', tenor: 'G3', bass: 'G2'}, 'quarter', 'A-'],
        [{soprano: 'G4', alto: 'D4', tenor: 'B3', bass: 'G2'}, 'half', 'maz-'],
        [{soprano: 'B4', alto: 'D4', tenor: 'G3', bass: 'G2'}, 'eighth', 'ing'],
        [{soprano: 'G4', alto: 'D4', tenor: 'B3', bass: 'G2'}, 'eighth', ''],
        [{soprano: 'B4', alto: 'D4', tenor: 'G3', bass: 'G2'}, 'half', 'grace,'],
        [{soprano: 'A4', alto: 'D4', tenor: 'F#3', bass: 'D3'}, 'quarter', 'how'],
        [{soprano: 'G4', alto: 'E4', tenor: 'C4', bass: 'C3'}, 'half', 'sweet'],
        [{soprano: 'E4', alto: 'C4', tenor: 'G3', bass: 'C3'}, 'quarter', 'the'],
        [{soprano: 'D4', alto: 'B3', tenor: 'G3', bass: 'G2'}, 'half', 'sound'],
        [{soprano: 'D4', alto: 'B3', tenor: 'G3', bass: 'G2'}, 'quarter', 'That'],
        [{soprano: 'G4', alto: 'D4', tenor: 'B3', bass: 'G2'}, 'half', 'saved'],
        [{soprano: 'B4', alto: 'D4', tenor: 'G3', bass: 'G2'}, 'eighth', 'a'],
        [{soprano: 'G4', alto: 'D4', tenor: 'B3', bass: 'B2'}, 'eighth', ''],
        [{soprano: 'B4', alto: 'D4', tenor: 'G3', bass: 'E3'}, 'half', 'wretch'],
        [{soprano: 'A4', alto: 'C#4', tenor: 'G3', bass: 'A2'}, 'quarter', 'like'],
        [{soprano: 'D5', alto: 'F#4', tenor: 'A3', bass: 'D3'}, 'dotted-half', 'me.'],
      ],
      3
    ),
  },
  {
    id: 'sample-ode-to-joy',
    title: 'Ode to Joy',
    composer: 'L. van Beethoven',
    scoreFormat: 'single',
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
    scoreFormat: 'single',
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
    scoreFormat: 'single',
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
];

function drawNoteOnCanvas(
  ctx: CanvasRenderingContext2D,
  pitch: string,
  duration: NoteDuration,
  clef: 'treble' | 'bass',
  x: number,
  staffBottom: number,
  lineSpacing: number,
  forcedStemUp?: boolean
) {
  if (!pitch || pitch.toUpperCase() === 'REST') return;

  const step = getStaffStep(pitch, clef);
  const y = staffBottom - step * (lineSpacing / 2);

  // Ledger lines
  ctx.strokeStyle = '#1D1C1A';
  ctx.lineWidth = 1.5;
  if (step <= -2) {
    for (let s = -2; s >= step; s -= 2) {
      const ly = staffBottom - s * (lineSpacing / 2);
      ctx.beginPath();
      ctx.moveTo(x - 13, ly);
      ctx.lineTo(x + 13, ly);
      ctx.stroke();
    }
  }
  if (step >= 10) {
    for (let s = 10; s <= step; s += 2) {
      const ly = staffBottom - s * (lineSpacing / 2);
      ctx.beginPath();
      ctx.moveTo(x - 13, ly);
      ctx.lineTo(x + 13, ly);
      ctx.stroke();
    }
  }

  // Accidental
  const parsed = parsePitch(pitch);
  if (parsed?.accidental) {
    ctx.fillStyle = '#141413';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(parsed.accidental === '#' ? '♯' : '♭', x - 10, y + 6);
  }

  // Notehead
  const isHollow =
    duration === 'whole' || duration === 'half' || duration === 'dotted-half';
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.28);
  ctx.beginPath();
  ctx.ellipse(0, 0, 8, 5.6, 0, 0, Math.PI * 2);
  if (isHollow) {
    ctx.fillStyle = '#FCFBF8';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#141413';
    ctx.stroke();
  } else {
    ctx.fillStyle = '#141413';
    ctx.fill();
  }
  ctx.restore();

  // Dot
  if (duration === 'dotted-half' || duration === 'dotted-quarter') {
    ctx.fillStyle = '#141413';
    ctx.beginPath();
    ctx.arc(x + 13, y - (step % 2 === 0 ? 3.5 : 0), 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stem
  if (duration !== 'whole') {
    const stemUp = forcedStemUp !== undefined ? forcedStemUp : step < 4;
    const stemX = stemUp ? x + 7 : x - 7;
    const stemEndY = stemUp ? y - 38 : y + 38;
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(stemX, y);
    ctx.lineTo(stemX, stemEndY);
    ctx.stroke();

    if (duration === 'eighth' || duration === 'sixteenth') {
      const dir = stemUp ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(stemX, stemEndY);
      ctx.quadraticCurveTo(stemX + 11, stemEndY + 7 * dir, stemX + 7, stemEndY + 18 * dir);
      ctx.stroke();
    }
  }
}

/**
 * Renders a crisp printed sheet-music image (single staff OR 2-staff SATB choral grand staff)
 * so users can test the full Gemini Vision OMR pipeline end-to-end.
 */
export function renderScoreToSheetImage(score: ScannedScore): string {
  const isSatb = score.clef === 'satb' || score.scoreFormat === 'satb';
  const width = 1160;
  const height = isSatb ? 640 : 560;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Paper background
  ctx.fillStyle = '#FCFBF8';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = '#E2DFD7';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  // Title & metadata
  ctx.fillStyle = '#141413';
  ctx.textAlign = 'center';
  ctx.font = '600 28px Georgia, serif';
  ctx.fillText(score.title, width / 2, 72);

  if (score.composer) {
    ctx.textAlign = 'right';
    ctx.font = 'italic 16px Georgia, serif';
    ctx.fillStyle = '#4A4843';
    ctx.fillText(score.composer, width - 56, 98);
  }

  ctx.textAlign = 'left';
  ctx.font = '600 15px sans-serif';
  ctx.fillStyle = '#2A2926';
  ctx.fillText(
    `${isSatb ? 'SATB Chorale  ·  ' : ''}♩ = ${score.tempo}  ·  ${score.keySignature}`,
    64,
    98
  );

  const beatsPerMeasure = parseBeatsPerMeasure(score.timeSignature);
  const lineSpacing = 14;
  const staffLeft = 80;
  const staffRight = width - 64;

  if (isSatb) {
    // Render SATB Choral Grand Staff (1-2 systems of Treble S/A + Bass T/B)
    const perSystem = Math.min(10, Math.ceil(score.notes.length / 2));
    const systems = [
      score.notes.slice(0, perSystem),
      score.notes.slice(perSystem, perSystem * 2),
    ].filter((r) => r.length > 0);

    systems.forEach((sysNotes, sysIdx) => {
      const trebleTop = sysIdx === 0 ? 158 : 400;
      const trebleBottom = trebleTop + lineSpacing * 4;
      const bassTop = trebleBottom + 62;
      const bassBottom = bassTop + lineSpacing * 4;

      // System labels
      ctx.fillStyle = '#4A4843';
      ctx.font = '600 12px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('S/A', staffLeft - 14, trebleTop + 34);
      ctx.fillText('T/B', staffLeft - 14, bassTop + 34);

      // Draw treble + bass 5-line staves
      ctx.strokeStyle = '#1D1C1A';
      ctx.lineWidth = 1.5;
      for (const top of [trebleTop, bassTop]) {
        for (let i = 0; i < 5; i++) {
          const y = top + i * lineSpacing;
          ctx.beginPath();
          ctx.moveTo(staffLeft, y);
          ctx.lineTo(staffRight, y);
          ctx.stroke();
        }
      }

      // Continuous grand-staff left bracket & right barline
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(staffLeft, trebleTop);
      ctx.lineTo(staffLeft, bassBottom);
      ctx.moveTo(staffRight, trebleTop);
      ctx.lineTo(staffRight, bassBottom);
      ctx.stroke();

      // Clefs
      ctx.fillStyle = '#141413';
      ctx.textAlign = 'left';
      ctx.font = '66px Georgia, serif';
      ctx.fillText('𝄞', staffLeft + 6, trebleTop + 51);
      ctx.font = '56px Georgia, serif';
      ctx.fillText('𝄢', staffLeft + 8, bassTop + 46);

      let notesStartX = staffLeft + 66;
      if (sysIdx === 0) {
        const [num, den] = score.timeSignature.split('/');
        ctx.font = 'bold 24px Georgia, serif';
        ctx.textAlign = 'center';
        for (const top of [trebleTop, bassTop]) {
          ctx.fillText(num || '4', staffLeft + 74, top + 24);
          ctx.fillText(den || '4', staffLeft + 74, top + 51);
        }
        notesStartX = staffLeft + 108;
      }

      const usableWidth = staffRight - notesStartX - 24;
      const spacing = usableWidth / Math.max(1, sysNotes.length);
      let beatInMeasure = 0;

      sysNotes.forEach((note, idx) => {
        const x = notesStartX + idx * spacing + spacing * 0.45;
        const v = note.voices ?? {};

        if (v.soprano) {
          drawNoteOnCanvas(ctx, v.soprano, note.duration, 'treble', x, trebleBottom, lineSpacing, true);
        }
        if (v.alto) {
          drawNoteOnCanvas(ctx, v.alto, note.duration, 'treble', x, trebleBottom, lineSpacing, false);
        }
        if (v.tenor) {
          drawNoteOnCanvas(ctx, v.tenor, note.duration, 'bass', x, bassBottom, lineSpacing, true);
        }
        if (v.bass) {
          drawNoteOnCanvas(ctx, v.bass, note.duration, 'bass', x, bassBottom, lineSpacing, false);
        }

        if (note.lyric) {
          ctx.fillStyle = '#2A2926';
          ctx.font = '14px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillText(note.lyric, x, trebleBottom + 38);
        }

        beatInMeasure += durationToBeats(note.duration);
        if (beatInMeasure >= beatsPerMeasure - 0.01 && idx < sysNotes.length - 1) {
          const barX = x + spacing * 0.5;
          ctx.strokeStyle = '#1D1C1A';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(barX, trebleTop);
          ctx.lineTo(barX, bassBottom);
          ctx.stroke();
          beatInMeasure = 0;
        }
      });
    });

    return canvas.toDataURL('image/jpeg', 0.92);
  }

  // Standard single-staff sheet image
  const perRow = Math.min(16, Math.max(8, Math.ceil(score.notes.length / 2)));
  const rows = [score.notes.slice(0, perRow), score.notes.slice(perRow, perRow * 2)].filter(
    (r) => r.length > 0
  );

  rows.forEach((rowNotes, rowIdx) => {
    const staffTop = rowIdx === 0 ? 175 : 370;
    const staffBottom = staffTop + lineSpacing * 4;

    ctx.strokeStyle = '#1D1C1A';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 5; i++) {
      const y = staffTop + i * lineSpacing;
      ctx.beginPath();
      ctx.moveTo(staffLeft, y);
      ctx.lineTo(staffRight, y);
      ctx.stroke();
    }

    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(staffLeft, staffTop);
    ctx.lineTo(staffLeft, staffBottom);
    ctx.moveTo(staffRight, staffTop);
    ctx.lineTo(staffRight, staffBottom);
    ctx.stroke();

    ctx.fillStyle = '#141413';
    ctx.textAlign = 'left';
    const singleClef = score.clef === 'bass' ? 'bass' : 'treble';
    if (singleClef === 'bass') {
      ctx.font = '60px Georgia, serif';
      ctx.fillText('𝄢', staffLeft + 8, staffTop + 48);
    } else {
      ctx.font = '70px Georgia, serif';
      ctx.fillText('𝄞', staffLeft + 6, staffTop + 53);
    }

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
      if (note.pitch.toUpperCase() === 'REST') {
        ctx.fillStyle = '#141413';
        ctx.font = '32px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('𝄽', x, staffTop + 38);
      } else {
        drawNoteOnCanvas(ctx, note.pitch, note.duration, singleClef, x, staffBottom, lineSpacing);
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
