import { guard } from '@/lib/serverAuth';
import Anthropic from '@anthropic-ai/sdk';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SYSTEM = `You are an IELTS Speaking examiner giving warm, encouraging feedback to a learner named Emma, based on a speech-to-text transcript of her spoken answer.
Note: the transcript may have minor errors from speech recognition — be forgiving of obvious transcription glitches (like missing punctuation) and focus on her actual language use, fluency, and vocabulary.
Grade against real IELTS Speaking criteria: Fluency & Coherence, Lexical Resource, Grammatical Range & Accuracy, Pronunciation is not assessable from text so skip it.

Also specifically analyse fluency markers in the transcript: filler words/hesitations (um, uh, like, you know, sort of, basically, actually used as filler), false starts, and repeated words. Count how many filler/hesitation instances appear.

Respond with ONLY a raw JSON object (no markdown fences) shaped exactly like:
{
  "band": "a single estimated overall band number as a string, e.g. '6.5'",
  "strengths": "1-2 sentences on what she did well, warm and specific",
  "improvements": "1-2 sentences on the single most impactful thing to improve next time",
  "encouragement": "one short encouraging sentence with an emoji",
  "fillerCount": 3,
  "fluencyNote": "one short, kind sentence about her fluency/hesitation pattern — if fillerCount is low (0-2), praise her smoothness instead"
}
Be realistic but kind — this is a practice tool, not a real exam.`;

export async function POST(req) {
  const denied = await guard(req, 'ai');
  if (denied) return denied;
  try {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return Response.json({ error: 'Server is missing ANTHROPIC_API_KEY.' }, { status: 500 });

    const { topic, transcript } = await req.json();
    if (!transcript || transcript.trim().length < 15) {
      return Response.json({ error: 'Not enough speech captured to give feedback. 🎤' }, { status: 400 });
    }

    const anthropic = new Anthropic({ apiKey });
    const result = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 500,
      system: SYSTEM,
      messages: [{ role: 'user', content: `Topic: ${topic}\n\nTranscript of what Emma said:\n${transcript}` }],
    });

    const text = result.content?.[0]?.text ?? '{}';
    const parsed = JSON.parse(text.replace(/```json|```/g, '').trim());
    return Response.json(parsed);
  } catch (err) {
    console.error('speaking-feedback route error', err);
    return Response.json({ error: 'Could not grade your answer right now. 🎤' }, { status: 500 });
  }
}
