import { guard } from '@/lib/serverAuth';
import Anthropic from '@anthropic-ai/sdk';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SYSTEM_PROMPT = `You are an IELTS vocabulary coach for a learner named Emma who is aiming for Band 9.

You will be given a text she has just read or listened to. Extract the most useful high-level academic/Band 9 vocabulary from it.

Respond with ONLY a raw JSON object (no markdown fences), shaped exactly like:
{
  "words": [
    {
      "word": "the word or phrase exactly as a learner would look it up (base form)",
      "partOfSpeech": "noun / verb / adjective / adverb / phrase",
      "meaning": "a clear, simple one-sentence definition",
      "example": "one natural example sentence — ideally showing how to use it in IELTS Writing or Speaking",
      "whyBand9": "one short phrase explaining why this word lifts her band (e.g. 'precise academic alternative to \\"big\\"')"
    }
  ]
}

Rules:
- Extract between 5 and 10 words. Prefer quality over quantity.
- ONLY choose words/phrases that genuinely appear in (or are directly derived from) the provided text. Never invent words that aren't there.
- Prioritise academic collocations, precise verbs, and formal alternatives to common words — the kind of language that actually raises a Lexical Resource score.
- Skip words a B1 learner would already know (e.g. "important", "people", "good").
- If the text is too simple to contain 5 genuinely advanced words, return fewer rather than padding with basic vocabulary.`;

export async function POST(req) {
  const denied = await guard(req, 'ai');
  if (denied) return denied;
  try {
    const { text, source } = await req.json();
    if (!text || typeof text !== 'string' || text.trim().length < 40) {
      return Response.json({ error: 'Not enough text to extract vocabulary from.' }, { status: 400 });
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return Response.json({ error: 'Server is missing ANTHROPIC_API_KEY.' }, { status: 500 });
    }

    const anthropic = new Anthropic({ apiKey });
    const result = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 1200,
      system: SYSTEM_PROMPT,
      messages: [{
        role: 'user',
        content: `Source: ${source || 'practice text'}\n\nText:\n${text.slice(0, 4000)}`,
      }],
    });

    const raw = result.content?.[0]?.text?.trim() || '{}';
    let parsed;
    try {
      parsed = JSON.parse(raw.replace(/```json|```/g, '').trim());
    } catch {
      return Response.json({ error: 'Could not read the extracted words. Please try again.' }, { status: 502 });
    }

    return Response.json({ words: Array.isArray(parsed.words) ? parsed.words : [] });
  } catch (err) {
    console.error('extract-vocab route error', err);
    return Response.json({ error: 'Could not extract vocabulary right now.' }, { status: 500 });
  }
}
