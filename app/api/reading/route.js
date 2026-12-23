import { guard } from '@/lib/serverAuth';
import Anthropic from '@anthropic-ai/sdk';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SYSTEM_SINGLE = `You create authentic IELTS Academic Reading practice for a learner named Emma.

Write in the real style of IELTS Academic Reading passages:
- Informative, factual, non-fiction prose — the register of a quality broadsheet or academic journal, NOT a textbook explainer or blog post.
- Include specific detail: dates, figures, named researchers/places, percentages, contrasting findings.
- Neutral, formal, third-person tone. No direct address to the reader, no rhetorical questions.
- Include some paraphrasable ideas so questions can't be answered by simple word-matching.

Question style must mirror real IELTS:
- Test detail location, paraphrase recognition, inference, and writer's purpose/attitude — NOT trivia recall.
- Distractors must be genuinely plausible: partially true, true-but-not-stated, or true elsewhere in the passage.
- Avoid answers that can be found by spotting an identical word from the question in the text.

Respond with ONLY a raw JSON object (no markdown fences) shaped exactly like:
{
  "title": "a neutral, article-style title",
  "passage": "200-260 word authentic IELTS Academic passage",
  "questions": [
    {"question": "text", "options": ["A", "B", "C", "D"], "answerIndex": 0}
  ]
}
Always include exactly 4 questions, each with exactly 4 options and one correct answerIndex (0-3).`;

const SYSTEM_EXAM = `You create a full, authentic IELTS Academic Reading practice test for a learner named Emma.

Write in the real style of IELTS Academic Reading passages: informative non-fiction prose with specific dates, figures, named researchers and contrasting findings; neutral formal third-person register; no direct address to the reader.
Questions must test paraphrase recognition, detail location, inference and writer's purpose — with plausible distractors, never simple word-matching.
Respond with ONLY a raw JSON object (no markdown fences) shaped exactly like:
{
  "passages": [
    {
      "title": "short title",
      "passage": "180-260 word passage, general/academic IELTS style",
      "questions": [
        {"question": "text", "options": ["A","B","C","D"], "answerIndex": 0}
      ]
    }
  ]
}
Always include exactly 3 passages, each on a different topic, each with exactly 4 questions (4 options, one correct answerIndex 0-3).
Vary difficulty slightly across the 3 passages (passage 1 easiest, passage 3 hardest), like a real IELTS test.`;

export async function POST(req) {
  const denied = await guard(req, 'ai');
  if (denied) return denied;
  try {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return Response.json({ error: 'Server is missing ANTHROPIC_API_KEY.' }, { status: 500 });

    let topic = 'a topic suitable for IELTS practice (nature, technology, society, culture, health, or education)';
    let avoid = [];
    let examMode = false;
    try {
      const body = await req.json();
      if (body?.topic) topic = body.topic;
      if (Array.isArray(body?.avoid)) avoid = body.avoid;
      if (body?.examMode) examMode = true;
    } catch {
      // no body provided, use default topic
    }

    const avoidText = avoid.length ? ` Do NOT reuse or closely resemble any of these recent titles: ${avoid.join(' | ')}.` : '';

    const anthropic = new Anthropic({ apiKey });
    const result = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: examMode ? 2800 : 900,
      temperature: 1,
      system: examMode ? SYSTEM_EXAM : SYSTEM_SINGLE,
      messages: [{ role: 'user', content: `Topic: ${topic}.${avoidText} (random seed: ${Math.random()})` }],
    });

    const text = result.content?.[0]?.text ?? '{}';
    const parsed = JSON.parse(text.replace(/```json|```/g, '').trim());
    return Response.json(parsed);
  } catch (err) {
    console.error('reading route error', err);
    return Response.json({ error: 'Could not generate reading content right now. 📖' }, { status: 500 });
  }
}
