'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft, Sparkles, TrendingUp, Calendar, Lightbulb, Loader2,
  RefreshCw, BookOpenText, Headphones, PenLine, Mic, MessageCircle, Film,
} from '@/components/ui/icons';
import { supabase } from '@/lib/supabaseClient';

const SKILL_META = {
  reading: { label: 'Reading', emoji: '', icon: BookOpenText, color: 'bg-mist' },
  reading_exam: { label: 'Reading Exam', emoji: '', icon: BookOpenText, color: 'bg-mist' },
  listening: { label: 'Listening', emoji: '', icon: Headphones, color: 'bg-mist' },
  listening_exam: { label: 'Listening Exam', emoji: '', icon: Headphones, color: 'bg-mist' },
  writing: { label: 'Writing', emoji: '', icon: PenLine, color: 'bg-mist' },
  writing_exam: { label: 'Writing Exam', emoji: '', icon: PenLine, color: 'bg-mist' },
  speaking_part1: { label: 'Speaking P1', emoji: '', icon: Mic, color: 'bg-mist' },
  speaking_part2: { label: 'Speaking P2', emoji: '', icon: Mic, color: 'bg-mist' },
  speaking_part3: { label: 'Speaking P3', emoji: '', icon: Mic, color: 'bg-mist' },
  speaking_exam: { label: 'Speaking Exam', emoji: '', icon: Mic, color: 'bg-mist' },
  chat: { label: 'AI Chat', emoji: '', icon: MessageCircle, color: 'bg-mist' },
  video: { label: 'Videos', emoji: '', icon: Film, color: 'bg-mist' },
};

function metaFor(type) {
  return SKILL_META[type] || { label: type, emoji: '', icon: Sparkles, color: 'bg-mist' };
}

function dayLabel(dateStr) {
  const d = new Date(dateStr);
  const today = new Date().toDateString();
  const yesterday = new Date(Date.now() - 86400000).toDateString();
  if (d.toDateString() === today) return 'Today';
  if (d.toDateString() === yesterday) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });
}

export default function ProgressPage() {
  const [sessions, setSessions] = useState([]);
  const [wordCount, setWordCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [insight, setInsight] = useState(null);
  const [loadingInsight, setLoadingInsight] = useState(false);
  const [insightError, setInsightError] = useState('');

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const load = async () => {
    setLoading(true);
    setError('');
    if (!supabase) {
      setError('Supabase keys are not set up yet.');
      setLoading(false);
      return;
    }
    try {
      const { data: rows, error: sErr } = await supabase
        .from('practice_sessions')
        .select('*')
        .order('created_at', { ascending: false });
      if (sErr) throw sErr;
      // Filter out leftover diagnostic rows from earlier troubleshooting
      // (probe_*, debug_test) so they never show up as fake "skills".
      const cleanRows = (rows || []).filter((r) => !r.type?.startsWith('probe_') && r.type !== 'debug_test');
      setSessions(cleanRows);

      const { data: vocab } = await supabase.from('vocabulary').select('word');
      setWordCount((vocab || []).length);
    } catch (err) {
      setError(err.message || 'Could not load your progress.');
    } finally {
      setLoading(false);
    }
  };

  // ---- derived stats ----
  const scored = sessions.filter((s) => typeof s.score === 'number' && typeof s.total === 'number' && s.total > 0);

  const bySkill = {};
  sessions.forEach((s) => {
    if (!bySkill[s.type]) bySkill[s.type] = { count: 0, score: 0, total: 0, scoredCount: 0 };
    bySkill[s.type].count += 1;
    if (typeof s.score === 'number' && typeof s.total === 'number' && s.total > 0) {
      bySkill[s.type].score += s.score;
      bySkill[s.type].total += s.total;
      bySkill[s.type].scoredCount += 1;
    }
  });

  const byDay = {};
  sessions.forEach((s) => {
    const key = new Date(s.created_at).toDateString();
    if (!byDay[key]) byDay[key] = [];
    byDay[key].push(s);
  });
  const dayKeys = Object.keys(byDay).sort((a, b) => new Date(b) - new Date(a));

  const overallPct = scored.length
    ? Math.round((scored.reduce((a, s) => a + s.score, 0) / scored.reduce((a, s) => a + s.total, 0)) * 100)
    : null;

  const todayCount = byDay[new Date().toDateString()]?.length || 0;

  const getInsight = async () => {
    setLoadingInsight(true);
    setInsightError('');
    setInsight(null);
    try {
      const summary = {
        totalSessions: sessions.length,
        wordsSaved: wordCount,
        activeDays: dayKeys.length,
        sessionsToday: todayCount,
        overallAccuracyPercent: overallPct,
        perSkill: Object.entries(bySkill).map(([type, v]) => ({
          skill: metaFor(type).label,
          sessions: v.count,
          accuracyPercent: v.total > 0 ? Math.round((v.score / v.total) * 100) : null,
        })),
        recentBands: sessions.filter((s) => s.band).slice(0, 8).map((s) => ({ skill: metaFor(s.type).label, band: s.band })),
      };

      const res = await fetch('/api/progress-insight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ summary }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not generate suggestions.');
      setInsight(json);
    } catch (err) {
      setInsightError(err.message);
    } finally {
      setLoadingInsight(false);
    }
  };

  return (
    <main className="max-w-3xl mx-auto min-h-screen px-4 py-6 relative overflow-hidden">

      <div className="relative z-10 flex items-center justify-between mb-4">
        <Link href="/" className="inline-flex items-center gap-1.5 text-[15px] text-ink hover:text-ink">
          <ArrowLeft className="w-4 h-4" /> Back
        </Link>
        <button onClick={load} className="rounded-full bg-white p-2 text-sub hover:text-ink hover:bg-mist transition-colors">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="relative z-10 space-y-5">
        <div className="card p-5 text-center space-y-1">
          <TrendingUp className="w-6 h-6 text-brand mx-auto" />
          <h1 className="h-display text-xl text-ink">Score Dashboard</h1>
          <p className="text-[15px] text-sub">Everything you&apos;ve practised, all in one place</p>
          {error && <p className="text-[13px] text-bad pt-1">{error}</p>}
        </div>

        {loading && <p className="text-[15px] text-sub animate-pulse text-center">Adding up your scores…</p>}

        {!loading && !error && (
          <>
            {/* Headline numbers */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-[20px] bg-good-soft p-4 text-center">
                <p className="text-2xl h-display text-ink">{overallPct !== null ? `${overallPct}%` : '–'}</p>
                <p className="text-[13px] text-ink leading-tight">Overall accuracy</p>
              </div>
              <div className="rounded-[20px] bg-mist p-4 text-center">
                <p className="text-2xl h-display text-ink">{sessions.length}</p>
                <p className="text-[13px] text-ink leading-tight">Total sessions</p>
              </div>
              <div className="rounded-[20px] bg-mist p-4 text-center">
                <p className="text-2xl h-display text-ink">{dayKeys.length}</p>
                <p className="text-[13px] text-ink leading-tight">Active days</p>
              </div>
            </div>

            {/* Per-skill breakdown */}
            <div className="card p-5 space-y-3">
              <h2 className="h-display text-[15px] text-ink">Score by skill</h2>
              {Object.keys(bySkill).length === 0 && (
                <p className="text-[15px] text-sub">No practice logged yet — go try a test and come back!</p>
              )}
              {Object.entries(bySkill).map(([type, v]) => {
                const meta = metaFor(type);
                const pct = v.total > 0 ? Math.round((v.score / v.total) * 100) : null;
                return (
                  <div key={type} className={`rounded-2xl ${meta.color} p-3 space-y-1.5`}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[15px] font-semibold text-ink">{meta.label}</p>
                      <p className="text-[13px] text-ink">
                        {v.count} {v.count === 1 ? 'session' : 'sessions'}
                        {pct !== null && ` · ${pct}%`}
                      </p>
                    </div>
                    {pct !== null ? (
                      <div className="h-2 rounded-full bg-white overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${pct >= 75 ? 'bg-good' : pct >= 50 ? 'bg-ink' : 'bg-bad'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    ) : (
                      <p className="text-[13px] text-sub">Practice logged (no score for this type)</p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* AI suggestions */}
            <div className="card p-5 space-y-3">
              <h2 className="h-display text-[15px] text-ink flex items-center gap-1.5">
                <Lightbulb className="w-4 h-4 text-brand" /> AI suggestions to improve
              </h2>

              {!insight && !loadingInsight && (
                <button
                  onClick={getInsight}
                  disabled={sessions.length === 0}
                  className="btn btn-primary"
                >
                  <Sparkles className="w-4 h-4" /> Analyse my progress
                </button>
              )}
              {sessions.length === 0 && !insight && (
                <p className="text-[13px] text-sub">Do a few practice sessions first, then I can give you real advice!</p>
              )}
              {loadingInsight && (
                <p className="text-[15px] text-sub flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Looking through your results…
                </p>
              )}
              {insightError && <p className="text-[13px] text-bad">{insightError}</p>}

              {insight && (
                <div className="space-y-2 animate-pop">
                  <p className="text-[15px] font-bold text-ink">{insight.headline}</p>
                  {insight.strongest && (
                    <div className="rounded-2xl bg-good-soft px-3 py-2">
                      <p className="text-[13px] text-ink"><strong>Strongest:</strong> {insight.strongest}</p>
                    </div>
                  )}
                  {insight.focus && (
                    <div className="rounded-2xl bg-mist px-3 py-2">
                      <p className="text-[13px] text-ink"><strong>Focus next:</strong> {insight.focus}</p>
                    </div>
                  )}
                  {Array.isArray(insight.actions) && insight.actions.length > 0 && (
                    <div className="rounded-2xl bg-mist px-3 py-2 space-y-1">
                      <p className="text-[13px] font-semibold text-ink">Try these next:</p>
                      {insight.actions.map((a, i) => (
                        <p key={i} className="text-[13px] text-ink">• {a}</p>
                      ))}
                    </div>
                  )}
                  <button onClick={getInsight} className="text-[13px] text-sub underline">
                    Re-analyse
                  </button>
                </div>
              )}
            </div>

            {/* Day by day history */}
            <div className="card p-5 space-y-3">
              <h2 className="h-display text-[15px] text-ink flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-brand" /> Day by day
              </h2>
              {dayKeys.length === 0 && <p className="text-[15px] text-sub">Nothing logged yet</p>}
              {dayKeys.slice(0, 21).map((key) => {
                const items = byDay[key];
                const dayScored = items.filter((s) => typeof s.score === 'number' && s.total > 0);
                const dayPct = dayScored.length
                  ? Math.round((dayScored.reduce((a, s) => a + s.score, 0) / dayScored.reduce((a, s) => a + s.total, 0)) * 100)
                  : null;
                return (
                  <div key={key} className="rounded-2xl bg-white p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[15px] font-semibold text-ink">{dayLabel(key)}</p>
                      <p className="text-[13px] text-sub">
                        {items.length} {items.length === 1 ? 'activity' : 'activities'}
                        {dayPct !== null && ` · ${dayPct}%`}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {items.map((s) => {
                        const meta = metaFor(s.type);
                        const hasScore = typeof s.score === 'number' && s.total > 0;
                        return (
                          <span key={s.id} className={`rounded-full ${meta.color} px-2.5 py-1 text-[13px] text-ink`}>
                            {meta.label}
                            {hasScore && ` ${s.score}/${s.total}`}
                            {s.band && ` · Band ${s.band}`}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
              {dayKeys.length > 21 && (
                <p className="text-[13px] text-sub text-center">Showing your last 21 active days</p>
              )}
            </div>

            <p className="text-[13px] text-sub italic text-center pb-2">
              *All band figures are rough practice estimates, not official IELTS scores
            </p>
          </>
        )}
      </div>
    </main>
  );
}
