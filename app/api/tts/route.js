import { guard } from '@/lib/serverAuth';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Groq's Orpheus TTS — real neural voice, far more natural than the browser's
// built-in speech synthesis. Valid English voices per Groq's docs: hannah,
// troy, austin (see console.groq.com/docs/text-to-speech/orpheus).
const MODEL = 'canopylabs/orpheus-v1-english';
const DEFAULT_VOICE = 'hannah';

export async function POST(req) {
  const denied = await guard(req, 'tts');
  if (denied) return denied;
  try {
    const { text, voice } = await req.json();
    if (!text || typeof text !== 'string') {
      return Response.json({ error: 'Text is required.' }, { status: 400 });
    }

    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      return Response.json({ error: 'Server is missing GROQ_API_KEY.' }, { status: 500 });
    }

    // A very common real-world mistake: pasting the wrong provider's key into
    // GROQ_API_KEY (e.g. an Anthropic "sk-ant-..." or Gemini "AIza.../AQ..."
    // key by accident). Groq keys always start with "gsk_" — catch this
    // early with a message that actually explains the problem, instead of
    // a generic 400 from Groq's servers.
    if (!apiKey.startsWith('gsk_')) {
      return Response.json(
        {
          error: 'GROQ_API_KEY does not look like a valid Groq key (Groq keys start with "gsk_"). Please check Vercel — you may have accidentally pasted a different provider\'s key (Anthropic/Gemini) into this variable.',
        },
        { status: 500 }
      );
    }

    const cleanText = text.slice(0, 4000).trim();
    if (!cleanText) {
      return Response.json({ error: 'Nothing left to speak after cleaning the text.' }, { status: 400 });
    }

    const res = await fetch('https://api.groq.com/openai/v1/audio/speech', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: MODEL,
        voice: voice || DEFAULT_VOICE,
        input: cleanText,
        response_format: 'wav',
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error('groq tts error', res.status, errText);
      // Surface Groq's ACTUAL error message, not just our own generic wrapper —
      // this is what lets us diagnose it instead of guessing blind.
      let realMessage = errText;
      try {
        const parsed = JSON.parse(errText);
        realMessage = parsed?.error?.message || errText;
      } catch {
        // not JSON, use raw text as-is
      }
      return Response.json(
        { error: `Groq TTS (${res.status}): ${realMessage}`.slice(0, 300) },
        { status: 502 }
      );
    }

    const audioBuffer = await res.arrayBuffer();
    return new Response(audioBuffer, {
      headers: {
        'Content-Type': 'audio/wav',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error('tts route error', err);
    return Response.json({ error: 'Something went wrong generating speech.' }, { status: 500 });
  }
}
