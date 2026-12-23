<img src="public/icons/icon-192.png" width="96" alt="Bandwise icon">

# Bandwise

A web app for IELTS practice: quick exercises and full timed exams for reading, listening, writing and speaking, with estimated band scores, a vocabulary vault, a mistake bank, progress charts and a voice chat tutor. Band scores are rough estimates by a language model, not official results. Next.js 16, React 19, Tailwind, Supabase, free-tier AI models.

## Run it

1. Create a free Supabase project. In the SQL editor, change the password line in `supabase_setup.sql`, then run the file.
2. Copy `.env.example` to `.env.local` and fill it in. AI keys: `GROQ_API_KEY`, `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, each for the tools that use it.
3. `npm install && npm run dev`, or import the repository into Vercel.

## Security model

- No database key reaches the browser. The client talks to `/api/data`, which checks the session, a table and column whitelist, and rate limits.
- Login cookies are signed (HMAC-SHA256) and expire, so they can't be forged by hand.
- Passwords are bcrypt-hashed in Postgres; ten wrong tries lock the login for 15 minutes.
- Each successful login is recorded (device, city, IP) on a PIN-protected page. Tell the people who use your copy.

## Design

The robot is a live Three.js model (`lib/sara3d`); `lib/look.js` sets her outfit and colours. Devices without WebGL get still pictures. Icons: Phosphor Icons (MIT). 3D pictures in `public/art`: Microsoft Fluent Emoji (MIT, see `LICENSE.txt`).

The learner's name in the app is a placeholder.
