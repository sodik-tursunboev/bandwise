import { guard } from '@/lib/serverAuth';
import Anthropic from '@anthropic-ai/sdk';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SYSTEM_SINGLE = `You generate authentic IELTS Writing Task 2 essay prompts, indistinguishable from real exam questions.

Use one of the five genuine IELTS Task 2 question types, varying between them:
1. Opinion (To what extent do you agree or disagree?)
2. Discussion (Discuss both these views and give your own opinion.)
3. Problem/Solution (What problems does this cause? What measures could be taken?)
4. Advantages/Disadvantages (Do the advantages outweigh the disadvantages?)
5. Two-part question (two direct questions on one theme)

Authenticity rules:
- Begin with a statement of a position or trend, then the task instruction — exactly the real structure.
- Use formal, impersonal exam register. Never address the candidate as "you" in the statement itself.
- Topics must be broad social issues suitable for a general audience with no specialist knowledge required.
- Always end with: "Give reasons for your answer and include any relevant examples from your own knowledge or experience."

Respond with ONLY a raw JSON object (no markdown fences): {"prompt": "the complete, authentic Task 2 question"}`;

const SYSTEM_EXAM = `You generate a full, authentic IELTS Writing exam: one Task 1 and one Task 2, indistinguishable from real exam questions.

TASK 1 (General Training letter) must follow the real format exactly:
- Open with a one-sentence situation, then "Write a letter to [recipient]. In your letter:" followed by exactly three bullet points.
- Specify the register implicitly through the recipient (formal: a manager/council; semi-formal: a landlord/tutor; informal: a friend).
- End with: "Write at least 150 words. You do NOT need to write any addresses. Begin your letter as follows: Dear ______,"

TASK 2 must use one of the five genuine question types (opinion / discussion / problem-solution / advantages-disadvantages / two-part), stated formally and impersonally, ending with:
"Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words."

Respond with ONLY a raw JSON object (no markdown fences), shaped exactly like:
{
  "task1": "the complete, authentic Task 1 letter prompt including its three bullet points",
  "task2": "the complete, authentic Task 2 essay question"
}
Task 1 and Task 2 must be on completely unrelated topics, as in a real exam.`;

export async function POST(req) {
  const denied = await guard(req, 'ai');
  if (denied) return denied;
  try {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return Response.json({ error: 'Server is missing ANTHROPIC_API_KEY.' }, { status: 500 });

    let topic = 'a topic suitable for IELTS Writing Task 2 (education, technology, environment, society, work, or government policy)';
    let avoid = [];
    let examMode = false;
    try {
      const body = await req.json();
      if (body?.topic) topic = body.topic;
      if (Array.isArray(body?.avoid)) avoid = body.avoid;
      if (body?.examMode) examMode = true;
    } catch {
      // no body, use default
    }

    const avoidText = avoid.length ? ` Do NOT reuse or closely resemble any of these recent prompts: ${avoid.join(' | ')}.` : '';

    const anthropic = new Anthropic({ apiKey });
    const result = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: examMode ? 500 : 300,
      temperature: 1,
      system: examMode ? SYSTEM_EXAM : SYSTEM_SINGLE,
      messages: [{ role: 'user', content: `Topic area: ${topic}.${avoidText} (random seed: ${Math.random()})` }],
    });

    const text = result.content?.[0]?.text ?? '{}';
    const parsed = JSON.parse(text.replace(/```json|```/g, '').trim());
    return Response.json(parsed);
  } catch (err) {
    console.error('writing route error', err);
    return Response.json({ error: 'Could not generate a writing task right now. ✍️' }, { status: 500 });
  }
}
