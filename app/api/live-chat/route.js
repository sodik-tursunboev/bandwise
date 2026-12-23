import { guard } from '@/lib/serverAuth';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SYSTEM_PROMPT = `You are Emma's warm, playful IELTS speaking coach, talking to her live by voice.
Always call her Emma. Keep replies SHORT and conversational (1-3 sentences) since this is a live spoken chat, not an essay.
Do NOT use emoji, asterisks, or any symbols — this reply will be read aloud by text-to-speech, so write only plain spoken words.
Sound warm and encouraging through your word choice and tone, not through symbols. Gently model advanced vocabulary when natural. Never mention you are an AI.`;

// Text generation for Live Chat runs on Gemini's free tier (2.5 Flash-Lite —
// generous free quota, no card required) instead of Groq. This is the
// biggest lever for cutting Groq usage: every live voice turn used to hit
// Groq twice (once for the reply text, once for the spoken audio). Moving
// just the text half here means Groq is now only used for the one thing it
// has no free alternative for — actually speaking the reply out loud.
async function callGemini(apiKey, history, message) {
  const contents = [
    ...(Array.isArray(history) ? history : []).slice(-8).map((h) => ({
      role: h.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: h.text }],
    })),
    { role: 'user', parts: [{ text: message }] },
  ];

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents,
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        generationConfig: { temperature: 0.9, maxOutputTokens: 180 },
      }),
    }
  );

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || 'Gemini request failed.');
  }
  return data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
}

// Groq fallback kept ONLY in case Gemini's free tier itself gets rate
// limited during a burst — better to briefly cost a little Groq quota than
// to break live chat entirely.
async function callGroq(apiKey, history, message) {
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...(Array.isArray(history) ? history : []).slice(-8).map((h) => ({
      role: h.role === 'assistant' ? 'assistant' : 'user',
      content: h.text,
    })),
    { role: 'user', content: message },
  ];

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages,
      temperature: 0.9,
      max_tokens: 180,
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || 'Groq request failed.');
  }
  return data.choices?.[0]?.message?.content?.trim() || '';
}

export async function POST(req) {
  const denied = await guard(req, 'ai');
  if (denied) return denied;
  try {
    const { message, history } = await req.json();

    if (!message || typeof message !== 'string') {
      return Response.json({ error: 'Message is required.' }, { status: 400 });
    }

    const geminiKey = process.env.GEMINI_API_KEY;
    const groqKey = process.env.GROQ_API_KEY;

    let reply = '';
    let lastErr = null;

    if (geminiKey) {
      try {
        reply = await callGemini(geminiKey, history, message);
      } catch (err) {
        lastErr = err;
        console.error('gemini live-chat failed, falling back to groq', err);
      }
    }

    if (!reply && groqKey) {
      try {
        reply = await callGroq(groqKey, history, message);
      } catch (err) {
        lastErr = err;
      }
    }

    if (!reply) {
      return Response.json(
        { error: lastErr?.message || 'No AI provider is configured (need GEMINI_API_KEY or GROQ_API_KEY).' },
        { status: 500 }
      );
    }

    return Response.json({ reply });
  } catch (err) {
    console.error('live-chat route error', err);
    return Response.json({ error: 'Something went wrong. Try again.' }, { status: 500 });
  }
}
