import { guard } from '@/lib/serverAuth';
import Anthropic from '@anthropic-ai/sdk';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SYSTEMS = {
  1: `You generate a single authentic IELTS Speaking Part 1 question.

Real Part 1 characteristics:
- Drawn from familiar personal topics: home/accommodation, work or study, hometown, daily routine, food, weather, hobbies, transport, technology, festivals.
- Short, direct, personal, and immediately answerable — phrased exactly as a real examiner speaks.
- Typical real forms: "Do you...?", "How often do you...?", "What kind of ... do you like?", "Is there anything you'd like to change about...?"
- Never abstract or opinion-heavy — that belongs in Part 3.

Respond with ONLY a raw JSON object: {"question": "the examiner's question, optionally ending with one friendly emoji"}`,
  2: `You generate a single authentic IELTS Speaking Part 2 cue card.

Real Part 2 cue cards follow this exact structure:
- Title always begins "Describe a/an ..." naming a person, place, object, event, experience, activity, or media item.
- Then "You should say:" followed by exactly three short prompt points, which in the real exam almost always begin with what / where / when / who / how.
- The fourth and final point always begins "and explain ..." — this is the part that pushes extended speech.
- Keep prompts concrete and personal, answerable from lived experience by any candidate.

Respond with ONLY a raw JSON object shaped exactly like:
{"title": "Describe a/an ... [one relevant emoji]", "bullets": ["what/where/when-style point", "second point", "third point", "and explain why/how ..."]}
Always exactly 4 bullets, the last always beginning "and explain".`,
  3: `You generate a single authentic IELTS Speaking Part 3 question.

Real Part 3 characteristics:
- Abstract and societal, never personal — it moves from "you" to "people in general".
- Invites analysis, comparison, speculation about the future, or evaluation of causes and effects.
- Typical real forms: "Why do you think...?", "How has ... changed over recent decades?", "Do you think ... will continue in the future?", "What are the advantages of ... for society?", "Some people say ... What's your view?"
- Should genuinely require a developed, multi-sentence answer — never answerable with a single fact.

Respond with ONLY a raw JSON object: {"question": "the examiner's question"}`,
};

export async function POST(req) {
  const denied = await guard(req, 'ai');
  if (denied) return denied;
  try {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return Response.json({ error: 'Server is missing ANTHROPIC_API_KEY.' }, { status: 500 });

    const { part, hint, avoid } = await req.json();
    const system = SYSTEMS[part];
    if (!system) return Response.json({ error: 'Invalid part.' }, { status: 400 });

    const avoidList = Array.isArray(avoid) && avoid.length ? `\nDo NOT reuse or closely resemble any of these recent topics: ${avoid.join(' | ')}` : '';
    const hintText = hint ? `Base the topic loosely around this theme for variety: "${hint}".` : 'Pick a surprising, varied theme.';

    const anthropic = new Anthropic({ apiKey });
    const result = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 300,
      temperature: 1,
      system,
      messages: [{ role: 'user', content: `Generate a fresh, original topic. ${hintText} Do not repeat common cliché IELTS examples.${avoidList}\n(random seed: ${Math.random()})` }],
    });

    const text = result.content?.[0]?.text ?? '{}';
    const parsed = JSON.parse(text.replace(/```json|```/g, '').trim());
    return Response.json(parsed);
  } catch (err) {
    console.error('speaking route error', err);
    return Response.json({ error: 'Could not generate a topic right now. 🎤' }, { status: 500 });
  }
}
