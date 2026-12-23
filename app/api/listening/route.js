import { guard } from '@/lib/serverAuth';
import Anthropic from '@anthropic-ai/sdk';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SYSTEM_SINGLE = `You create authentic IELTS Listening practice scripts for a learner named Emma.

Match the real IELTS Listening format. Use one of the four authentic section types:
1. A transactional conversation between two speakers in an everyday social context (e.g. enquiring about accommodation, booking, membership).
2. A monologue in an everyday social context (e.g. a guided tour, facility announcement, local information talk).
3. A conversation between up to four people in an educational/training context (e.g. students discussing an assignment with a tutor).
4. A monologue on an academic subject (e.g. a university lecture extract).

Authenticity requirements:
- Include concrete testable details: names (spelled out where natural), numbers, dates, times, prices, addresses.
- Use natural spoken features — self-correction ("actually, make that Thursday"), hesitation, restatement — since IELTS deliberately tests these.
- Include at least one moment where a speaker corrects or revises information, as real IELTS does to catch careless listeners.
- Label speakers naturally in prose if there is dialogue, so it reads well aloud.

Questions must test careful listening (specific detail, corrected information, paraphrase) — not gist-only recall. Distractors should include the "wrong" number or name mentioned before a correction.
Respond with ONLY a raw JSON object (no markdown fences) shaped exactly like:
{
  "title": "short title",
  "script": "120-180 word script written as natural spoken English, like a short talk, announcement, or conversation, suitable to be read aloud by text-to-speech",
  "questions": [
    {"question": "text", "options": ["A", "B", "C", "D"], "answerIndex": 0}
  ]
}
Always include exactly 4 questions, each with exactly 4 options and one correct answerIndex (0-3).`;

const SYSTEM_EXAM = `You create a full, authentic IELTS Listening practice test for a learner named Emma.

Follow the real IELTS Listening structure, using genuinely different section types across the test: a transactional everyday conversation, an everyday monologue (tour/announcement), and an educational or academic discussion/lecture extract.
Include concrete testable detail (names, numbers, dates, times, prices) and natural spoken features including at least one self-correction per section, exactly as real IELTS does. Questions must test careful listening and paraphrase, with distractors drawn from pre-correction information.
Respond with ONLY a raw JSON object (no markdown fences) shaped exactly like:
{
  "sections": [
    {
      "title": "short title",
      "script": "130-190 word script, natural spoken English, suitable for text-to-speech",
      "questions": [
        {"question": "text", "options": ["A","B","C","D"], "answerIndex": 0}
      ]
    }
  ]
}
Always include exactly 3 sections, each a different scenario type (e.g. everyday conversation, public announcement, short talk/lecture), each with exactly 4 questions.
Vary difficulty slightly across the 3 sections (section 1 easiest, section 3 hardest), like a real IELTS test.`;

export async function POST(req) {
  const denied = await guard(req, 'ai');
  if (denied) return denied;
  try {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return Response.json({ error: 'Server is missing ANTHROPIC_API_KEY.' }, { status: 500 });

    let topic = 'a short spoken scenario suitable for IELTS listening practice (announcement, university talk, everyday conversation, or short lecture)';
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
      max_tokens: examMode ? 2600 : 900,
      temperature: 1,
      system: examMode ? SYSTEM_EXAM : SYSTEM_SINGLE,
      messages: [{ role: 'user', content: `Topic: ${topic}.${avoidText} (random seed: ${Math.random()})` }],
    });

    const text = result.content?.[0]?.text ?? '{}';
    const parsed = JSON.parse(text.replace(/```json|```/g, '').trim());
    return Response.json(parsed);
  } catch (err) {
    console.error('listening route error', err);
    return Response.json({ error: 'Could not generate listening content right now. 🎧' }, { status: 500 });
  }
}
