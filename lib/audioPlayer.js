// iOS Safari (all iPhone browsers) refuses to play audio unless play() is
// called during a real user gesture. Because we have to `await fetch(...)` to
// get the AI voice first, that gesture context is already gone by the time we
// have audio — which silently blocks playback on iPhone.
//
// The fix: during the tap itself, create ONE <audio> element and start it on a
// tiny silent clip. That "unlocks" the element. From then on we can swap its
// src and play whenever we like, even after an await, on any iOS version.

const SILENT_WAV =
  'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';

let el = null;

/** Call this synchronously inside a click/tap handler. */
export function unlockAudio() {
  if (typeof window === 'undefined') return null;
  if (!el) {
    el = new Audio();
    el.preload = 'auto';
    // Helps older iOS keep playback inline rather than opening a full-screen player.
    el.setAttribute('playsinline', 'true');
  }
  try {
    el.src = SILENT_WAV;
    const p = el.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch {
    // Non-fatal: some browsers reject the silent priming clip but still allow
    // the real playback below.
  }
  return el;
}

/**
 * Plays an audio URL on the unlocked element, at an optional playback rate
 * (1 = normal speed). This is how we do "0.75x / 1.25x" playback — every
 * browser supports playbackRate natively, so it's far more reliable than
 * asking a TTS API to render at different speeds.
 * Resolves when playback finishes; rejects if playback can't start.
 */
export function playUrl(url, rate = 1) {
  return new Promise((resolve, reject) => {
    const audio = el || unlockAudio();
    if (!audio) return reject(new Error('no audio element'));

    const cleanup = () => {
      audio.onended = null;
      audio.onerror = null;
    };

    audio.onended = () => {
      cleanup();
      resolve();
    };
    audio.onerror = () => {
      cleanup();
      reject(new Error('playback error'));
    };

    audio.src = url;
    audio.playbackRate = rate;
    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch((err) => {
        cleanup();
        reject(err);
      });
    }
  });
}

export function stopAudio() {
  if (el) {
    try {
      el.pause();
    } catch {
      // ignore
    }
  }
}

/** Changes speed of whatever's currently playing, instantly, no reload needed. */
export function setPlaybackRate(rate) {
  if (el) el.playbackRate = rate;
}

export function isPlaying() {
  return !!el && !el.paused && !el.ended;
}
