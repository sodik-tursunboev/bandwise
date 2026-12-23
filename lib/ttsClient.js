/**
 * Fetches AI-generated speech audio from our /api/tts route, with one
 * automatic retry. Real-world mobile networks (especially on older devices)
 * drop occasional requests — retrying once before giving up on the human
 * voice noticeably cuts how often people see the robotic browser fallback.
 *
 * Returns a blob: URL on success. Throws with a clear reason on failure.
 */
export async function fetchAiSpeechUrl(text, { retries = 1 } = {}) {
  let lastError = 'voice service unavailable';

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });

      if (res.ok) {
        const blob = await res.blob();
        if (blob.size > 0) {
          return URL.createObjectURL(blob);
        }
        lastError = 'empty audio returned';
      } else {
        try {
          const j = await res.json();
          lastError = j.error || `HTTP ${res.status}`;
        } catch {
          lastError = `HTTP ${res.status}`;
        }
      }
    } catch (err) {
      lastError = err.message || 'network error';
    }

    // Brief pause before retrying, so a transient blip has time to clear.
    if (attempt < retries) {
      await new Promise((r) => setTimeout(r, 500));
    }
  }

  throw new Error(lastError);
}

/** True if this device/browser has zero chance of live speech input. */
export function speechRecognitionSupported() {
  if (typeof window === 'undefined') return false;
  return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}
