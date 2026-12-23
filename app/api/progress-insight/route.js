import { guard } from '@/lib/serverAuth';
import Anthropic from '@anthropic-ai/sdk';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SYSTEM_PROMPT = `You are Emma's warm, encouraging IELTS coach reviewing her recent practice statistics.
Given a summary of her activity, write personalised, genuinely useful advice.

Respond with ONLY a raw JSON object (no markdown fences), shaped exactly like:
{
  "headline": "one short encouraging sentence about her overall progress",
  "strongest": "which skill she's doing best at and why, one sentence",
  "focus": "the ONE skill or habit she should focus on next, with a concrete reason from her data, one or two sentences",
  "actions": ["specific action 1", "specific action 2", "specific action 3"]
}

Rules:
- Be honest: if she has barely practised a skill, say so plainly rather than inventing praise.
- Reference her actual numbers where useful.
- Keep each action concrete and doable in one session (e.g. "Do 2 Listening tests at 0.75x speed and note every number you hear").
- Warm and human, never robotic. One emoji maximum in the headline only.`;

export async function POST(req) {
  const denied = await guard(req, 'ai');
  if (denied) return denied;
  try {
    const { summary } = await req.json();
    if (!summary) {
      return Response.json({ error: 'Summary is required.' }, { status: 400 });
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return Response.json({ error: 'Server is missing ANTHROPIC_API_KEY.' }, { status: 500 });
    }

    const anthropic = new Anthropic({ apiKey });
    const result = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 600,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: `Here is Emma's practice summary:\n${JSON.stringify(summary, null, 2)}` }],
    });

    const raw = result.content?.[0]?.text?.trim() || '{}';
    let parsed;
    try {
      parsed = JSON.parse(raw.replace(/```json|```/g, '').trim());
    } catch {
      return Response.json({ error: 'Could not read the AI response. Please try again.' }, { status: 502 });
    }

    return Response.json(parsed);
  } catch (err) {
    console.error('progress-insight error', err);
    return Response.json({ error: 'Could not generate suggestions right now.' }, { status: 500 });
  }
}
