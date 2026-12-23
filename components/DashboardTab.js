'use client';

import { useEffect, useState } from 'react';
import { Bug, ChevronRight } from './ui/icons';
import Link from 'next/link';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip } from 'recharts';
import { supabase } from '@/lib/supabaseClient';
import { playPop } from '@/lib/sounds';
import { getLastLogFailure } from '@/lib/logSession';
import BandJourney from './BandJourney';
import { getDailyTip } from '@/lib/dailyTips';
import Confetti from './Confetti';
import RobotMascot from './RobotMascot';
import PlayerCard, { Missions, Awards } from './PlayerCard';
import { SaraAvatar } from './Sara';
import Art from './Art';
import { playCelebrate } from '@/lib/sounds';

const CARD = { streak: 'day streak', words: 'words', sessions: 'sessions', level: 'Level', again: 'Keep going', first: 'Start the first lesson' };
const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100];
const MILESTONE_SEEN_KEY = 'streakMilestonesSeen';

function computeStreak(dates) {
  if (!dates.length) return 0;
  const daySet = new Set(dates.map((d) => new Date(d).toDateString()));
  let streak = 0;
  let cursor = new Date();
  while (daySet.has(cursor.toDateString())) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function last7DaysChart(dates) {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push({ key: d.toDateString(), label: d.toLocaleDateString(undefined, { weekday: 'short' }), sessions: 0 });
  }
  const map = Object.fromEntries(days.map((d) => [d.key, d]));
  dates.forEach((raw) => {
    const key = new Date(raw).toDateString();
    if (map[key]) map[key].sessions += 1;
  });
  return days;
}

const BADGES = [
  { id: 'streak3', label: '3-Day Streak', art: 'flame', test: (s) => s.streak >= 3 },
  { id: 'streak7', label: '7-Day Streak', art: 'star', test: (s) => s.streak >= 7 },
  { id: 'words10', label: '10 Words', art: 'books', test: (s) => s.wordCount >= 10 },
  { id: 'words30', label: '30 Words', art: 'grad', test: (s) => s.wordCount >= 30 },
  { id: 'sessions10', label: '10 Sessions', art: 'crown', test: (s) => s.sessionCount >= 10 },
  { id: 'sessions25', label: '25 Sessions', art: 'trophy', test: (s) => s.sessionCount >= 25 },
];

function lineFor(streak, today) {
  if (today) return 'Today is already on the board. One more?';
  if (streak) return 'One session today keeps the streak alive.';
  return 'Pick a lesson. Five minutes is enough.';
}

export default function DashboardTab({ name, tabs, onOpen }) {
  const [wordCount, setWordCount] = useState(null);
  const [sessionCount, setSessionCount] = useState(null);
  const [streak, setStreak] = useState(0);
  const [recentWords, setRecentWords] = useState([]);
  const [chartData, setChartData] = useState([]);
  const [dashError, setDashError] = useState('');
  const [loading, setLoading] = useState(true);
  const [wordOfDay, setWordOfDay] = useState(null);
  const [addedWod, setAddedWod] = useState(false);
  const [debugMsg, setDebugMsg] = useState('');
  const [testingInsert, setTestingInsert] = useState(false);
  const [sessionDates, setSessionDates] = useState([]);
  const [milestoneHit, setMilestoneHit] = useState(null);
  const [confetti, setConfetti] = useState(false);

  useEffect(() => {
    load();
    fetchWordOfDay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchWordOfDay = async () => {
    const todayKey = new Date().toDateString();
    try {
      const cached = localStorage.getItem('wordOfDayCache');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed.date === todayKey && parsed.word) {
          setWordOfDay(parsed.word);
          return;
        }
      }
    } catch {
      // ignore corrupt cache, just refetch
    }
    try {
      const topics = ['everyday life', 'emotions and feelings', 'nature', 'travel', 'work and study', 'relationships', 'technology'];
      const topic = topics[Math.floor(Math.random() * topics.length)];
      const res = await fetch('/api/suggest-vocab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic }),
      });
      const json = await res.json();
      if (res.ok && json.words?.[0]) {
        setWordOfDay(json.words[0]);
        localStorage.setItem('wordOfDayCache', JSON.stringify({ date: todayKey, word: json.words[0] }));
      }
    } catch {
      // word of the day is a bonus feature, fail silently
    }
  };

  const addWordOfDay = async () => {
    if (!wordOfDay || !supabase) return;
    await supabase.from('vocabulary').insert({ word: wordOfDay.word, meaning: wordOfDay.meaning });
    playPop();
    setAddedWod(true);
    load();
  };

  const load = async () => {
    setLoading(true);
    setDashError('');
    setDebugMsg('');

    if (!supabase) {
      setDashError('Supabase keys are not set up yet.');
      setLoading(false);
      return;
    }

    let sawError = '';

    // A recorded session that never made it to the visible dashboard is the
    // #1 confusing bug for this app — check for it proactively every load,
    // rather than waiting for her to notice and click a diagnostic button.
    const lastFailure = getLastLogFailure();
    if (lastFailure) {
      sawError = `A recent practice session failed to save (${lastFailure.message}). Run the diagnostic test below.`;
    }

    try {
      const { data: vocabRows, error: vocabErr } = await supabase
        .from('vocabulary')
        .select('word, created_at')
        .order('created_at', { ascending: false });
      if (vocabErr) throw vocabErr;
      setWordCount(vocabRows?.length ?? 0);
      setRecentWords((vocabRows || []).slice(0, 5));
    } catch (err) {
      console.error('vocabulary load error', err);
      sawError = `Words: ${err.message || 'could not load'} (code: ${err.code || 'n/a'})`;
    }

    try {
      const { data: sessionRowsRaw, error: sessionErr } = await supabase
        .from('practice_sessions')
        .select('created_at, type');
      if (sessionErr) throw sessionErr;

      // Filter out any leftover diagnostic/test rows (from probe_* or
      // debug_test entries created by earlier troubleshooting) so they never
      // pollute real stats — belt-and-suspenders alongside removing the
      // auto-probe that used to create them.
      const sessionRows = (sessionRowsRaw || []).filter(
        (s) => !s.type?.startsWith('probe_') && s.type !== 'debug_test'
      );

      setSessionCount(sessionRows.length);
      const newStreak = computeStreak(sessionRows.map((s) => s.created_at));
      setStreak(newStreak);

      // Celebrate the first time she crosses a new streak milestone —
      // only once ever per milestone, tracked in localStorage.
      if (STREAK_MILESTONES.includes(newStreak)) {
        try {
          const seen = JSON.parse(localStorage.getItem(MILESTONE_SEEN_KEY) || '[]');
          if (!seen.includes(newStreak)) {
            localStorage.setItem(MILESTONE_SEEN_KEY, JSON.stringify([...seen, newStreak]));
            setMilestoneHit(newStreak);
            playCelebrate();
            setConfetti(true);
            setTimeout(() => setConfetti(false), 2500);
          }
        } catch {
          // milestone celebration is a bonus flourish, fine if it fails silently
        }
      }
      setChartData(last7DaysChart(sessionRows.map((s) => s.created_at)));
      setSessionDates(sessionRows.map((s) => s.created_at));
    } catch (err) {
      console.error('sessions load error', err);
      sawError = sawError
        ? `${sawError} | Sessions: ${err.message || 'could not load'} (code: ${err.code || 'n/a'})`
        : `Sessions: ${err.message || 'could not load'} (code: ${err.code || 'n/a'})`;
    }

    setDashError(sawError);
    setLoading(false);
  };

  const runTestInsert = async () => {
    setTestingInsert(true);
    setDebugMsg('');
    try {
      const { error: insertErr } = await supabase.from('practice_sessions').insert({ type: 'debug_test' });
      if (insertErr) throw insertErr;
      const { data, error: readErr } = await supabase.from('practice_sessions').select('*').eq('type', 'debug_test').limit(1);
      if (readErr) throw readErr;
      if (data && data.length > 0) {
        setDebugMsg('Insert + read both worked! The table is set up correctly — reloading your numbers now.');
      } else {
        setDebugMsg('Insert succeeded but the row could not be read back — this usually means the RLS policy only allows INSERT, not SELECT. Re-run the practice_sessions policy SQL.');
      }
    } catch (err) {
      setDebugMsg(`${err.message || 'Unknown error'} (code: ${err.code || 'n/a'}) — this confirms the practice_sessions table or its permissions need fixing in Supabase.`);
    } finally {
      // Always clean up the test row, no matter what happened above —
      // this is exactly the step that was missing before and left
      // "debug_test" garbage rows behind permanently.
      try {
        await supabase.from('practice_sessions').delete().eq('type', 'debug_test');
      } catch {
        // best-effort cleanup, not worth surfacing a second error for
      }
      setTestingInsert(false);
      load();
    }
  };


  const todayCount = sessionDates.filter((d) => new Date(d).toDateString() === new Date().toDateString()).length;
  const dailyGoal = 3;
  const goalMet = todayCount >= dailyGoal;

  return (
    <div className="space-y-4 sm:space-y-5">
      <Confetti show={confetti} />

      {milestoneHit && (
        <div className="fixed inset-0 z-[65] flex items-center justify-center bg-ink/60 px-4">
          <div className="w-full max-w-sm card p-7 text-center space-y-3 animate-pop">
            <RobotMascot inline mood="happy" size={90} />
            <h2 className="h-display text-xl text-ink">{milestoneHit}-Day Streak!</h2>
            <p className="text-[15px] text-ink">Sara is so proud of you, Emma! Keep this momentum going!</p>
            <button
              onClick={() => setMilestoneHit(null)}
              className="btn btn-primary"
            >
              Yay, thank you!
            </button>
          </div>
        </div>
      )}

      <PlayerCard
        name={name}
        line={lineFor(streak, chartData[chartData.length - 1]?.sessions > 0)}
        streak={streak}
        words={wordCount || 0}
        sessions={sessionCount || 0}
        loading={loading}
        onStart={() => onOpen(sessionCount ? tabs[1 + (new Date().getDate() % (tabs.length - 1))].id : tabs[1].id)}
        t={CARD}
      />

      {dashError && (
        <div className="card p-4">
          <div className="space-y-2">
            <p className="text-[13px] text-bad">{dashError}</p>
            <button
              onClick={runTestInsert}
              disabled={testingInsert}
              className="btn btn-outline btn-sm inline-flex"
            >
              <Bug className="w-3 h-3" /> {testingInsert ? 'Testing…' : 'Run diagnostic test'}
            </button>
            {debugMsg && <p className="text-[13px] text-ink">{debugMsg}</p>}
          </div>
        </div>
      )}

      <section className="rounded-[24px] bg-pop p-4 sm:p-5 flex items-start gap-3.5">
        <SaraAvatar size={48} mood="happy" className="!bg-white" />
        <div>
          <p className="text-[15px] font-extrabold">Sara's tip</p>
          <p className="text-[15px] leading-snug mt-0.5">{getDailyTip().text}</p>
        </div>
      </section>

      <Missions tabs={tabs} home="dashboard" onOpen={onOpen} title="Lessons" />

      {!loading && sessionCount !== null && (
        <section className="card p-5"><BandJourney current={todayCount} goal={dailyGoal} /></section>
      )}

      {wordOfDay && (
        <section className="card p-5 flex items-center gap-4">
          <Art name="gift" size={48} />
          <div className="flex-1 min-w-0">
            <p className="text-[14px] font-semibold text-sub">Word of the day</p>
            <p className="h-display text-[18px] mt-0.5 break-words">{wordOfDay.word}</p>
            <p className="text-[14px] text-sub">{wordOfDay.meaning}</p>
          </div>
          <button onClick={addWordOfDay} disabled={addedWod} className="btn btn-outline btn-sm shrink-0">{addedWod ? 'Added' : 'Save'}</button>
        </section>
      )}

      <Link href="/progress" className="card p-4 flex items-center gap-4 hover:border-ink transition-colors">
        <Art name="star" size={48} />
        <span className="flex-1 min-w-0">
          <span className="block text-[16px] font-extrabold">Full statistics</span>
          <span className="block text-[14px] text-sub">By day and by skill, with advice</span>
        </span>
        <ChevronRight size={20} className="text-sub shrink-0" />
      </Link>

      <Awards badges={BADGES} have={{ streak, wordCount: wordCount || 0, sessionCount: sessionCount || 0 }} title="Awards" />

      {chartData.some((d) => d.sessions > 0) && (
        <section className="card p-5 space-y-3">
          <h2 className="h-display text-[18px]">This week</h2>
          <div style={{ width: '100%', height: 170 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="label" tick={{ fontSize: 13, fontWeight: 600, fill: '#526B65' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 13, fontWeight: 600, fill: '#526B65' }} axisLine={false} tickLine={false} width={24} />
                <Tooltip cursor={{ fill: 'rgba(0,0,0,0.05)' }} contentStyle={{ borderRadius: 12, border: 'none', fontSize: 12 }} />
                <Bar dataKey="sessions" fill="#BD2468" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {recentWords.length > 0 && (
        <section className="card p-5 space-y-3">
          <h2 className="h-display text-[18px]">Recent words</h2>
          <div className="flex flex-wrap gap-2">
            {recentWords.map((w, i) => <span key={i} className="chip bg-mist !h-9 !px-3.5 !text-[15px]">{w.word}</span>)}
          </div>
        </section>
      )}
    </div>
  );
}
