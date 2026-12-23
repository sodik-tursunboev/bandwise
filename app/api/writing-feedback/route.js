import { guard } from '@/lib/serverAuth';
import Anthropic from '@anthropic-ai/sdk';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SYSTEM_SINGLE = `You are an IELTS Writing examiner giving warm, encouraging feedback to a learner named Emma.
Grade her essay against the 4 real IELTS Writing Task 2 criteria: Task Response, Coherence & Cohesion, Lexical Resource, Grammatical Range & Accuracy.
Respond with ONLY a raw JSON object (no markdown fences) shaped exactly like:
{
  "band": "a single estimated overall band number as a string, e.g. '6.5'",
  "strengths": "1-2 sentences on what she did well, warm and specific",
  "improvements": "1-2 sentences on the single most impactful thing to improve next time",
  "encouragement": "one short encouraging sentence with an emoji"
}
Be realistic but kind — this is a practice tool, not a real exam, so calibrate generously but honestly.`;

const SYSTEM_EXAM = `You are an IELTS Writing examiner giving warm, encouraging feedback to a learner named Emma, grading a FULL exam (Task 1 + Task 2 together).
Grade against real IELTS criteria for both tasks (Task Achievement/Response, Coherence & Cohesion, Lexical Resource, Grammatical Range & Accuracy). Task 2 counts for roughly twice as much as Task 1 in the overall band, as in the real exam.
Respond with ONLY a raw JSON object (no markdown fences) shaped exactly like:
{
  "band": "a single estimated OVERALL band number as a string, e.g. '6.5'",
  "task1Band": "estimated band for Task 1 alone, as a string",
  "task2Band": "estimated band for Task 2 alone, as a string",
  "strengths": "1-2 sentences on what she did well across both tasks",
  "improvements": "1-2 sentences on the single most impactful thing to improve next time",
  "encouragement": "one short encouraging sentence with an emoji"
}
Be realistic but kind — this is a practice tool, not a real exam.`;

export async function POST(req) {
  const denied = await guard(req, 'ai');
  if (denied) return denied;
  try {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return Response.json({ error: 'Server is missing ANTHROPIC_API_KEY.' }, { status: 500 });

    const body = await req.json();
    const { examMode } = body;

    if (examMode) {
      const { task1, essay1, task2, essay2 } = body;
      if (!essay1 || essay1.trim().length < 20 || !essay2 || essay2.trim().length < 20) {
        return Response.json({ error: 'Please write both tasks before submitting for feedback. ✍️' }, { status: 400 });
      }

      const anthropic = new Anthropic({ apiKey });
      const result = await anthropic.messages.create({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 650,
        system: SYSTEM_EXAM,
        messages: [{
          role: 'user',
          content: `Task 1 prompt: ${task1}\n\nEmma's Task 1 answer:\n${essay1}\n\n---\n\nTask 2 prompt: ${task2}\n\nEmma's Task 2 essay:\n${essay2}`,
        }],
      });

      const text = result.content?.[0]?.text ?? '{}';
      const parsed = JSON.parse(text.replace(/```json|```/g, '').trim());
      return Response.json(parsed);
    }

    const { prompt, essay } = body;
    if (!essay || essay.trim().length < 20) {
      return Response.json({ error: 'Please write a bit more before submitting for feedback. ✍️' }, { status: 400 });
    }

    const anthropic = new Anthropic({ apiKey });
    const result = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 500,
      system: SYSTEM_SINGLE,
      messages: [{ role: 'user', content: `Task prompt: ${prompt}\n\nEmma's essay:\n${essay}` }],
    });

    const text = result.content?.[0]?.text ?? '{}';
    const parsed = JSON.parse(text.replace(/```json|```/g, '').trim());
    return Response.json(parsed);
  } catch (err) {
    console.error('writing-feedback route error', err);
    return Response.json({ error: 'Could not grade your essay right now. ✍️' }, { status: 500 });
  }
}
