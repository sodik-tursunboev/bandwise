import { guard } from '@/lib/serverAuth';
import Anthropic from '@anthropic-ai/sdk';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req) {
  const denied = await guard(req, 'ai');
  if (denied) return denied;
  try {
    const { topic } = await req.json();
    if (!topic) return Response.json({ error: 'Topic is required.' }, { status: 400 });

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return Response.json({ error: 'Server is missing ANTHROPIC_API_KEY.' }, { status: 500 });
    }

    const anthropic = new Anthropic({ apiKey });

    const result = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 400,
      system: `You suggest advanced IELTS-band vocabulary words or idioms related to a given video topic, for a learner named Emma.
Respond with ONLY a raw JSON array (no markdown fences), of 4 objects shaped like:
{"word": "the word or idiom", "meaning": "a short, simple definition or example, one sentence"}`,
      messages: [{ role: 'user', content: `Video topic: "${topic}"` }],
    });

    const text = result.content?.[0]?.text ?? '[]';
    let words;
    try {
      words = JSON.parse(text.replace(/```json|```/g, '').trim());
    } catch {
      words = [];
    }

    return Response.json({ words });
  } catch (err) {
    console.error('suggest-vocab error', err);
    return Response.json({ error: 'Could not suggest words right now. 🌸' }, { status: 500 });
  }
}
