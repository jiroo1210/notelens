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
        'Visible piece title on the sheet music, or a short musical label like "Treble Melody in G Major".',
    },
    clef: {
      type: 'string',
      enum: ['treble', 'bass'],
      description: 'Primary clef of the scanned staff.',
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
        'Sequential list of notes and rests read strictly left-to-right, top-to-bottom across measures.',
      items: {
        type: 'object',
        properties: {
          pitch: {
            type: 'string',
            description:
              'Primary melody pitch in scientific pitch notation (e.g., "C4", "F#4", "Bb4", "E5") with key-signature accidentals ALREADY applied, or "REST" for a rest.',
          },
          chord: {
            type: 'array',
            items: {type: 'string'},
            description:
              'Optional additional simultaneous pitches if the beat contains a chord or harmony note.',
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
            description: 'Rhythmic duration of this note or rest.',
          },
          measure: {
            type: 'integer',
            description: '1-indexed measure number.',
          },
        },
        required: ['pitch', 'duration'],
      },
    },
  },
  required: [
    'detected',
    'title',
    'clef',
    'keySignature',
    'timeSignature',
    'tempo',
    'confidence',
    'notes',
  ],
};

const SYSTEM_INSTRUCTION = `You are a precision Optical Music Recognition (OMR) engine for musicians.
Analyze the provided camera frame or sheet music photo and transcribe the visible musical notation accurately.

Strict rules:
1. First verify whether actual musical notation (staves with notes, sheet music, lead sheet, or printed score) is visible. If no readable notation is visible, set detected=false and notes=[], and give a short actionable message (e.g., "Hold the camera closer and align the musical staff horizontally.").
2. Read notes strictly left-to-right, system-by-system (top-to-bottom).
3. Identify the clef (treble or bass), key signature, and time signature carefully.
4. CRITICAL: Apply the key signature's sharps or flats directly into every note's pitch string! For example, in G major (one sharp on F), an F notehead on the staff MUST be output as "F#4" or "F#5" unless canceled by a natural sign.
5. Check notehead vertical position on lines and spaces carefully:
   - Treble clef lines (bottom to top): E4, G4, B4, D5, F5. Spaces: F4, A4, C5, E5. Middle C (one ledger line below) is C4.
   - Bass clef lines (bottom to top): G2, B2, D3, F3, A3. Spaces: A2, C3, E3, G3.
6. Identify rhythmic durations accurately:
   - Hollow notehead without stem = "whole"
   - Hollow notehead with stem + dot = "dotted-half"
   - Hollow notehead with stem = "half"
   - Filled notehead with stem + dot = "dotted-quarter"
   - Filled notehead with stem = "quarter"
   - Filled notehead with single flag or single beam = "eighth"
   - Filled notehead with double flag or double beam = "sixteenth"
7. If a piano grand staff or chord is visible, put the top melody pitch in "pitch" and include accompanying harmony notes in "chord".
8. Transcribe up to 64 notes from the clearest visible measures so playback is crisp and immediate.`;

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
      clefHint === 'treble' || clefHint === 'bass'
        ? `Scan this sheet music frame and extract all readable notes in order. Hint: the musician expects primarily ${clefHint} clef.`
        : 'Scan this sheet music frame and extract all readable notes, clef, key signature, time signature, and tempo in order.';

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

    const sanitizedNotes = Array.isArray(parsed.notes)
      ? parsed.notes
          .slice(0, 96)
          .map((n: Record<string, unknown>, idx: number) => {
            const pitch = sanitizePitch(n.pitch);
            const duration =
              typeof n.duration === 'string' && VALID_DURATIONS.has(n.duration)
                ? n.duration
                : 'quarter';
            const chord = Array.isArray(n.chord)
              ? n.chord
                  .map((c) => sanitizePitch(c))
                  .filter((c) => c !== 'REST' && c !== pitch)
              : undefined;
            return {
              pitch,
              ...(chord && chord.length > 0 ? {chord} : {}),
              duration,
              measure:
                typeof n.measure === 'number' && n.measure >= 1
                  ? Math.round(n.measure)
                  : Math.floor(idx / 4) + 1,
            };
          })
      : [];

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
          : 'Scanned Musical Phrase',
      clef: parsed.clef === 'bass' ? 'bass' : 'treble',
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

  if (process.env.NODE_ENV !== 'production') {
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
