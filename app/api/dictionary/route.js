import { guard } from '@/lib/serverAuth';
import Anthropic from '@anthropic-ai/sdk';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SYSTEM_PROMPT = `You are a dictionary for an IELTS learner named Emma.
Given any word or short phrase, respond with ONLY a raw JSON object (no markdown fences), shaped exactly like:
{
  "word": "the word/phrase, corrected for spelling if needed",
  "partOfSpeech": "noun / verb / adjective / adverb / phrase / idiom, etc.",
  "meaning": "a clear, simple definition, one sentence",
  "example": "one natural example sentence using the word, ideally IELTS-relevant in tone",
  "synonyms": ["1-3 close synonyms, useful for varying vocabulary in writing/speaking"]
}
If the input isn't a real English word or recognizable phrase, still respond in this shape, doing your best to interpret it, and note any uncertainty inside "meaning".`;

export async function POST(req) {
  const denied = await guard(req, 'word');
  if (denied) return denied;
  try {
    const { word } = await req.json();
    if (!word || typeof word !== 'string' || !word.trim()) {
      return Response.json({ error: 'Please enter a word to search.' }, { status: 400 });
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return Response.json({ error: 'Server is missing ANTHROPIC_API_KEY.' }, { status: 500 });
    }

    const anthropic = new Anthropic({ apiKey });
    const result = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 300,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: `Word or phrase: "${word.trim().slice(0, 80)}"` }],
    });

    const raw = result.content?.[0]?.text?.trim() || '{}';
    let parsed;
    try {
      parsed = JSON.parse(raw.replace(/```json|```/g, '').trim());
    } catch {
      return Response.json({ error: 'Could not read the definition. Please try again.' }, { status: 502 });
    }

    return Response.json(parsed);
  } catch (err) {
    console.error('dictionary route error', err);
    return Response.json({ error: 'Something went wrong looking that up.' }, { status: 500 });
  }
}
