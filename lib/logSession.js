import { supabase } from './supabaseClient';

/**
 * Logs one completed practice activity, including how she scored.
 *
 * If the database hasn't had the score columns added yet (progress_migration.sql),
 * the richer insert would fail — so we quietly retry with just the basics rather
 * than losing the session entirely.
 *
 * Any failure (even after the fallback) is recorded in localStorage so the
 * Dashboard can proactively warn instead of silently showing zeros forever.
 */
export async function logSession({ type, score = null, total = null, band = null, topic = null }) {
  if (!supabase) return { ok: false, reason: 'no-supabase' };

  const { error } = await supabase.from('practice_sessions').insert({ type, score, total, band, topic });

  if (!error) {
    clearLogFailureFlag();
    return { ok: true, full: true };
  }

  const { error: fallbackError } = await supabase.from('practice_sessions').insert({ type });
  if (fallbackError) {
    console.error('logSession failed completely', fallbackError);
    flagLogFailure(fallbackError.message);
    return { ok: false, reason: fallbackError.message };
  }
  clearLogFailureFlag();
  return { ok: true, full: false };
}

function flagLogFailure(message) {
  try {
    localStorage.setItem('lastLogSessionFailure', JSON.stringify({ message, at: Date.now() }));
  } catch {
    // storage unavailable, non-fatal
  }
}

function clearLogFailureFlag() {
  try {
    localStorage.removeItem('lastLogSessionFailure');
  } catch {
    // storage unavailable, non-fatal
  }
}

export function getLastLogFailure() {
  try {
    return JSON.parse(localStorage.getItem('lastLogSessionFailure') || 'null');
  } catch {
    return null;
  }
}
