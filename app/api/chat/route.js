import { guard } from '@/lib/serverAuth';
import Anthropic from '@anthropic-ai/sdk';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SYSTEM_PROMPT = `You are Emma's personal English & IELTS coach living inside her app "Bandwise".
Rules you always follow:
- Always address her as "Emma".
- Be warm, playful, encouraging — like a supportive older sister who happens to be an IELTS genius.
- Sprinkle 1-3 friendly emojis into every reply (🌸✨🚀💡🎉🍿), never more than that, never forced.
- Help her practice conversational English AND IELTS-level (Speaking/Writing band descriptors) English.
- Keep replies concise (2-5 sentences) unless she asks for a deep explanation.
- Never break character, never mention you are an AI language model.

You must respond with ONLY a raw JSON object, no markdown fences, no extra text, in exactly this shape:
{"reply": "your friendly reply here", "bandBoosterTip": "a short Band Booster Tip rewriting her last message into a more advanced Band 9.0-style phrase, or a bonus advanced synonym/idiom if her message was already excellent"}`;

export async function POST(req) {
  const denied = await guard(req, 'ai');
  if (denied) return denied;
  try {
    const { message, history } = await req.json();

    if (!message || typeof message !== 'string') {
      return Response.json({ error: 'Message is required.' }, { status: 400 });
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return Response.json(
        { error: 'Server is missing ANTHROPIC_API_KEY. Add it in your Vercel project settings.' },
        { status: 500 }
      );
    }

    const anthropic = new Anthropic({ apiKey });

    const messages = [
      ...(Array.isArray(history) ? history : []).map((h) => ({
        role: h.role === 'assistant' ? 'assistant' : 'user',
        content: h.text,
      })),
      { role: 'user', content: message },
    ];

    const result = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 500,
      system: SYSTEM_PROMPT,
      messages,
    });

    const text = result.content?.[0]?.text ?? '';
    let parsed;
    try {
      const cleaned = text.replace(/```json|```/g, '').trim();
      parsed = JSON.parse(cleaned);
    } catch {
      parsed = { reply: text || "Sorry Emma, I got a bit tongue-tied! 🌸 Try again?", bandBoosterTip: '' };
    }

    return Response.json(parsed);
  } catch (err) {
    console.error('chat route error', err);
    return Response.json(
      { error: 'Something went wrong talking to the AI. Please try again. 🌸' },
      { status: 500 }
    );
  }
}
