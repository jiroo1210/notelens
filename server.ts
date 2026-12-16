import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({limit: '12mb'}));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('MISSING_GEMINI_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
  });
}

const VALID_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const VALID_DURATIONS = new Set([
  'whole',
  'dotted-half',
  'half',
  'dotted-quarter',
  'quarter',
  'eighth',
  'sixteenth',
]);

const PITCH_REGEX = /^([A-Ga-g])([#b]?)(-?\d)$/;

function sanitizePitch(raw: unknown): string {
  if (typeof raw !== 'string') return 'REST';
  const cleaned = raw
    .trim()
    .replace(/♯/g, '#')
    .replace(/♭/g, 'b')
    .replace(/\s+/g, '');
  if (cleaned.toUpperCase() === 'REST' || cleaned === 'R') {
    return 'REST';
  }
  const match = PITCH_REGEX.exec(cleaned);
  if (!match) return 'REST';
  const letter = match[1].toUpperCase();
  const accidental = match[2];
  const octave = Math.max(1, Math.min(7, Number(match[3])));
  return `${letter}${accidental}${octave}`;
}

const SCORE_SCHEMA = {
  type: 'object',
  properties: {
    detected: {
      type: 'boolean',
      description:
        'True if musical sheet notation, staves, or readable notes are present in the image; false otherwise.',
    },
    message: {
      type: 'string',
      description:
        'Brief helpful feedback if notation is blurry, cut off, or not detected.',
    },
    title: {
      type: 'string',
      description:
        'Visible piece title on the sheet music, or a short musical label like "SATB Chorale in G Major".',
    },
    scoreFormat: {
      type: 'string',
      enum: ['single', 'satb'],
      description:
        'Use "satb" if the sheet shows four-part choral notation (either 4-staff open SATB score or 2-staff hymnal/short-score grand staff with Soprano/Alto in treble and Tenor/Bass in bass); otherwise "single".',
    },
    clef: {
      type: 'string',
      enum: ['treble', 'bass', 'satb'],
      description:
        'Primary clef: "satb" for 4-part SATB choral grand/open scores, otherwise "treble" or "bass".',
    },
    keySignature: {
      type: 'string',
      description: 'Detected key signature, e.g. "C major", "G major", "F major", "D minor".',
    },
    timeSignature: {
      type: 'string',
      description: 'Detected time signature, e.g. "4/4", "3/4", "6/8", "2/4".',
    },
    tempo: {
      type: 'integer',
      description: 'Suggested playback tempo in BPM between 50 and 180.',
    },
    confidence: {
      type: 'string',
      enum: ['high', 'medium', 'low'],
      description: 'Confidence in the note reading accuracy.',
    },
    summary: {
      type: 'string',
      description: 'One concise sentence summarizing the scanned musical phrase.',
    },
    notes: {
      type: 'array',
      description:
        'Sequential list of beats/events read strictly left-to-right, system-by-system across measures.',
      items: {
        type: 'object',
        properties: {
          pitch: {
            type: 'string',
            description:
              'Primary melody pitch (or Soprano pitch in SATB) in scientific pitch notation (e.g., "C4", "F#4", "Bb4") with key-signature accidentals ALREADY applied, or "REST".',
          },
          chord: {
            type: 'array',
            items: {type: 'string'},
            description:
              'Optional additional simultaneous pitches if the beat contains harmony notes.',
          },
          voices: {
            type: 'object',
            description:
              'Required when scoreFormat is "satb". Exact pitch (or "REST") for each of the four choral parts sounding on this beat, with key-signature accidentals applied.',
            properties: {
              soprano: {type: 'string', description: 'Soprano pitch (typical range C4–A5) or "REST".'},
              alto: {type: 'string', description: 'Alto pitch (typical range G3–E5) or "REST".'},
              tenor: {type: 'string', description: 'Tenor pitch (typical range C3–A4, sounding pitch) or "REST".'},
              bass: {type: 'string', description: 'Bass pitch (typical range E2–E4) or "REST".'},
            },
          },
          duration: {
            type: 'string',
            enum: [
              'whole',
              'dotted-half',
              'half',
              'dotted-quarter',
              'quarter',
              'eighth',
              'sixteenth',
            ],
            description: 'Rhythmic duration of this beat/note.',
          },
          measure: {
            type: 'integer',
            description: '1-indexed measure number.',
          },
          lyric: {
            type: 'string',
            description: 'Optional lyric syllable aligned with this beat if readable.',
          },
        },
        required: ['pitch', 'duration'],
      },
    },
  },
  required: [
    'detected',
    'title',
    'scoreFormat',
    'clef',
    'keySignature',
    'timeSignature',
    'tempo',
    'confidence',
    'notes',
  ],
};

const SYSTEM_INSTRUCTION = `You are a precision Optical Music Recognition (OMR) engine for musicians and choral singers.
Analyze the provided camera frame or sheet music photo and transcribe the visible musical notation accurately—including single-line instrumental/vocal scores AND four-part SATB choral scores.

Strict rules:
1. First verify whether actual musical notation (staves with notes, sheet music, choral octavo, hymnal, or printed score) is visible. If no readable notation is visible, set detected=false and notes=[], and give a short actionable message.
2. Read beats strictly left-to-right, system-by-system (top-to-bottom).
3. Detect whether the sheet is SATB choral notation:
   - Two-staff SATB short score / hymnal: Top staff is Treble clef with Soprano (stems up) + Alto (stems down); bottom staff is Bass clef with Tenor (stems up) + Bass (stems down).
   - Four-staff open SATB choral score: Four linked staves from top to bottom — Soprano (treble), Alto (treble), Tenor (treble-8vb, sounding ONE OCTAVE LOWER than written treble, e.g., written C5 sounds C4; or bass clef), and Bass (bass clef).
   - When SATB is detected (or requested by the SATB hint), set scoreFormat="satb", clef="satb", and populate voices: { soprano, alto, tenor, bass } on EVERY beat! Also set "pitch" to the soprano note (or highest active voice) and include any lyrics syllables in "lyric".
4. CRITICAL: Apply the key signature's sharps or flats directly into EVERY pitch string across all voices! For example, in G major (1 sharp on F), an F on any staff MUST be output as "F#4", "F#3", etc., unless canceled by a natural sign.
5. Check notehead vertical positions carefully:
   - Treble clef lines (bottom to top): E4, G4, B4, D5, F5. Spaces: F4, A4, C5, E5. Middle C (1 ledger line below) = C4.
   - Treble-8vb (Tenor clef with small 8 below): sounds one octave lower than treble (lines E3, G3, B3, D4, F4; spaces F3, A3, C4, E4).
   - Bass clef lines (bottom to top): G2, B2, D3, F3, A3. Spaces: A2, C3, E3, G3. Middle C (1 ledger line above) = C4.
6. Identify rhythmic durations accurately: whole, dotted-half, half, dotted-quarter, quarter, eighth, sixteenth.
7. Transcribe up to 64 beats from the clearest visible measures so playback is crisp and immediate.`;

app.get('/api/health', (_req, res) => {
  res.json({ok: true});
});

app.post('/api/scan-score', async (req, res) => {
  try {
    const {imageBase64, mimeType = 'image/jpeg', clefHint = 'auto'} = req.body ?? {};

    if (typeof imageBase64 !== 'string' || imageBase64.length < 100) {
      res.status(400).json({error: 'Missing or invalid image data.'});
      return;
    }

    const normalizedMime =
      typeof mimeType === 'string' && VALID_MIME_TYPES.has(mimeType.toLowerCase())
        ? mimeType.toLowerCase() === 'image/jpg'
          ? 'image/jpeg'
          : mimeType.toLowerCase()
        : 'image/jpeg';

    const cleanBase64 = imageBase64.includes(',')
      ? imageBase64.split(',')[1]
      : imageBase64;

    const ai = getGeminiClient();

    const promptText =
      clefHint === 'satb'
        ? 'Scan this SATB four-part choral sheet music and extract Soprano, Alto, Tenor, and Bass pitches on every beat in order, applying the key signature to all four voices.'
        : clefHint === 'treble' || clefHint === 'bass'
          ? `Scan this sheet music frame and extract all readable notes in order. Hint: the musician expects primarily ${clefHint} clef.`
          : 'Scan this sheet music frame (single-staff or SATB 4-part choral score) and extract all readable notes, voice parts, clef, key signature, time signature, and tempo in order.';

    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction: SYSTEM_INSTRUCTION,
      input: [
        {
          type: 'image',
          mime_type: normalizedMime,
          data: cleanBase64,
        },
        {
          type: 'text',
          text: promptText,
        },
      ],
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: SCORE_SCHEMA,
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({error: 'Model returned an empty response. Please try scanning again.'});
      return;
    }

    const parsed = JSON.parse(rawText);

    const rawNotes = Array.isArray(parsed.notes) ? parsed.notes.slice(0, 96) : [];
    const hasSatbVoices = rawNotes.some(
      (n: Record<string, unknown>) =>
        n && typeof n.voices === 'object' && n.voices !== null
    );
    const isSatb =
      parsed.scoreFormat === 'satb' ||
      parsed.clef === 'satb' ||
      (clefHint === 'satb' && hasSatbVoices) ||
      hasSatbVoices;

    const sanitizedNotes = rawNotes.map((n: Record<string, unknown>, idx: number) => {
      const duration =
        typeof n.duration === 'string' && VALID_DURATIONS.has(n.duration)
          ? n.duration
          : 'quarter';

      const rawVoices =
        n.voices && typeof n.voices === 'object'
          ? (n.voices as Record<string, unknown>)
          : null;

      const voices =
        isSatb && rawVoices
          ? {
              soprano: sanitizePitch(rawVoices.soprano ?? n.pitch),
              alto: sanitizePitch(rawVoices.alto),
              tenor: sanitizePitch(rawVoices.tenor),
              bass: sanitizePitch(rawVoices.bass),
            }
          : undefined;

      let pitch = sanitizePitch(n.pitch);
      if (pitch === 'REST' && voices) {
        pitch =
          voices.soprano !== 'REST'
            ? voices.soprano
            : voices.alto !== 'REST'
              ? voices.alto
              : voices.tenor !== 'REST'
                ? voices.tenor
                : voices.bass;
      }

      const chordFromVoices = voices
        ? [voices.soprano, voices.alto, voices.tenor, voices.bass].filter(
            (p) => p !== 'REST' && p !== pitch
          )
        : [];

      const chordFromField = Array.isArray(n.chord)
        ? n.chord
            .map((c) => sanitizePitch(c))
            .filter((c) => c !== 'REST' && c !== pitch)
        : [];

      const mergedChord = Array.from(new Set([...chordFromVoices, ...chordFromField]));
      const lyric =
        typeof n.lyric === 'string' && n.lyric.trim()
          ? n.lyric.trim().slice(0, 24)
          : undefined;

      return {
        pitch,
        ...(mergedChord.length > 0 ? {chord: mergedChord} : {}),
        ...(voices ? {voices} : {}),
        duration,
        measure:
          typeof n.measure === 'number' && n.measure >= 1
            ? Math.round(n.measure)
            : Math.floor(idx / 4) + 1,
        ...(lyric ? {lyric} : {}),
      };
    });

    const detected = Boolean(parsed.detected) && sanitizedNotes.length > 0;

    res.json({
      detected,
      message:
        typeof parsed.message === 'string' && parsed.message.trim()
          ? parsed.message.trim()
          : detected
            ? undefined
            : 'No readable sheet music detected in frame. Center the musical staff clearly and try again.',
      title:
        typeof parsed.title === 'string' && parsed.title.trim()
          ? parsed.title.trim()
          : isSatb
            ? 'Scanned SATB Chorale'
            : 'Scanned Musical Phrase',
      scoreFormat: isSatb ? 'satb' : 'single',
      clef: isSatb ? 'satb' : parsed.clef === 'bass' ? 'bass' : 'treble',
      keySignature:
        typeof parsed.keySignature === 'string' && parsed.keySignature.trim()
          ? parsed.keySignature.trim()
          : 'C major',
      timeSignature:
        typeof parsed.timeSignature === 'string' && parsed.timeSignature.trim()
          ? parsed.timeSignature.trim()
          : '4/4',
      tempo:
        typeof parsed.tempo === 'number' && Number.isFinite(parsed.tempo)
          ? Math.max(45, Math.min(200, Math.round(parsed.tempo)))
          : isSatb
            ? 88
            : 100,
      confidence:
        parsed.confidence === 'high' || parsed.confidence === 'low'
          ? parsed.confidence
          : 'medium',
      summary: typeof parsed.summary === 'string' ? parsed.summary.trim() : undefined,
      notes: sanitizedNotes,
    });
  } catch (err: unknown) {
    const error = err as {message?: string; status?: number; code?: string};
    console.error('[scan-score error]', error);

    if (error?.message === 'MISSING_GEMINI_API_KEY') {
      res.status(500).json({
        error:
          'Gemini API key is not configured on the server. Please configure GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const status = typeof error?.status === 'number' ? error.status : 500;
    if (status === 403 || status === 401) {
      res.status(status).json({
        error:
          'API key authentication failed. Please verify your Gemini API key in Settings > Secrets.',
      });
      return;
    }
    if (status === 429) {
      res.status(429).json({
        error: 'Rate limit reached. Pause for a moment before scanning another frame.',
      });
      return;
    }

    res.status(500).json({
      error:
        error?.message || 'Unable to analyze sheet music image right now. Please try again.',
    });
  }
});

async function startServer() {
  const httpServer = http.createServer(app);
  const isDev =
    process.env.NODE_ENV === 'development' ||
    process.env.npm_lifecycle_event === 'dev';

  if (isDev) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: {server: httpServer},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Notelens server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
