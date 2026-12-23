import { guard } from '@/lib/serverAuth';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req) {
  const denied = await guard(req, 'ai');
  if (denied) return denied;
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get('q') || 'English cartoons for kids';

    const apiKey = process.env.YOUTUBE_API_KEY;
    if (!apiKey) {
      return Response.json(
        { error: 'Server is missing YOUTUBE_API_KEY. Add it in your Vercel project settings.' },
        { status: 500 }
      );
    }

    const url = new URL('https://www.googleapis.com/youtube/v3/search');
    url.searchParams.set('part', 'snippet');
    url.searchParams.set('q', q);
    url.searchParams.set('type', 'video');
    url.searchParams.set('maxResults', '9');
    url.searchParams.set('relevanceLanguage', 'en');
    url.searchParams.set('safeSearch', 'strict');
    url.searchParams.set('key', apiKey);

    const res = await fetch(url.toString());
    const data = await res.json();

    if (!res.ok) {
      return Response.json({ error: data?.error?.message || 'YouTube search failed.' }, { status: 500 });
    }

    const videos = (data.items || []).map((item) => ({
      id: item.id.videoId,
      title: item.snippet.title,
      channel: item.snippet.channelTitle,
      thumbnail: item.snippet.thumbnails?.medium?.url,
    }));

    return Response.json({ videos });
  } catch (err) {
    console.error('youtube route error', err);
    return Response.json({ error: 'Something went wrong searching videos. 🍿' }, { status: 500 });
  }
}
