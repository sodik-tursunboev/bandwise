'use client';

import { useEffect, useState } from 'react';
import { Lightbulb, CheckCircle2, RefreshCw, Send, Award, PenLine } from '@/components/ui/icons';
import { logSession } from '@/lib/logSession';
import { playCelebrate } from '@/lib/sounds';
import Confetti from './Confetti';
import ExamTimer from './ExamTimer';

const EXAM_SECONDS = 60 * 60; // 60-minute full practice test
const DRAFT_KEY = 'writingExamDraft';

export default function WritingExam() {
  const [tasks, setTasks] = useState(null);
  const [essay1, setEssay1] = useState('');
  const [essay2, setEssay2] = useState('');
  const [activeTask, setActiveTask] = useState(1);
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingFeedback, setLoadingFeedback] = useState(false);
  const [error, setError] = useState('');
  const [started, setStarted] = useState(false);
  const [confetti, setConfetti] = useState(false);
  const [restoredDraft, setRestoredDraft] = useState(false);

  const words1 = essay1.trim().length ? essay1.trim().split(/\s+/).length : 0;
  const words2 = essay2.trim().length ? essay2.trim().split(/\s+/).length : 0;

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
      if (saved?.tasks) {
        setTasks(saved.tasks);
        setEssay1(saved.essay1 || '');
        setEssay2(saved.essay2 || '');
        setStarted(true);
        setRestoredDraft(true);
      }
    } catch {
      // corrupt draft, ignore
    }
  }, []);

  useEffect(() => {
    if (tasks && !feedback) {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ tasks, essay1, essay2 }));
      } catch {
        // storage unavailable, non-fatal
      }
    }
  }, [tasks, essay1, essay2, feedback]);

  const clearDraft = () => {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore
    }
  };

  const start = async () => {
    setLoading(true);
    setError('');
    setFeedback(null);
    setEssay1('');
    setEssay2('');
    setRestoredDraft(false);
    clearDraft();
    try {
      const res = await fetch('/api/writing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ examMode: true }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      if (!json.task1 || !json.task2) throw new Error('Unexpected response format.');
      setTasks(json);
      setStarted(true);
    } catch (err) {
      setError(err.message || 'Could not load the exam.');
    } finally {
      setLoading(false);
    }
  };

  const submit = async () => {
    setLoadingFeedback(true);
    setError('');
    try {
      const res = await fetch('/api/writing-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ examMode: true, task1: tasks.task1, essay1, task2: tasks.task2, essay2 }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setFeedback(json);
      clearDraft();
      playCelebrate();
      setConfetti(true);
      setTimeout(() => setConfetti(false), 2000);
      await logSession({
        type: 'writing_exam',
        band: json.band || null,
        topic: `${tasks.task1?.slice(0, 60)} | ${tasks.task2?.slice(0, 60)}`,
      });
    } catch (err) {
      setError(err.message || 'Could not grade your exam right now.');
    } finally {
      setLoadingFeedback(false);
    }
  };

  if (!started) {
    return (
      <div className="card p-5 space-y-4 text-center">
        <PenLine className="w-8 h-8 text-brand mx-auto" />
        <h3 className="h-display text-ink">Full Writing Exam</h3>
        <p className="text-[13px] text-sub max-w-sm mx-auto">
          Task 1 (150+ words) and Task 2 (250+ words), one 60-minute timer for both — modeled on the real IELTS Writing format.
        </p>
        {error && <p className="text-[13px] text-bad">{error}</p>}
        <button
          onClick={start}
          disabled={loading}
          className="btn btn-primary inline-flex"
        >
          {loading ? 'Preparing your exam…' : <><RefreshCw className="w-4 h-4" /> Start Full Exam</>}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Confetti show={confetti} />
      {!feedback && <ExamTimer totalSeconds={EXAM_SECONDS} onExpire={submit} />}

      <div className="card p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="h-display text-ink text-[15px]">Full Writing Exam</h3>
          {restoredDraft && !feedback && (
            <p className="text-[13px] text-sub bg-good-soft rounded-full px-3 py-1">Draft restored</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setActiveTask(1)}
            className={`rounded-2xl py-2 text-[13px] font-semibold border transition-all ${
 activeTask === 1 ? 'bg-ink text-white border-ink' : 'bg-white border-line text-ink hover:bg-mist'
 }`}
          >
            Task 1 ({words1}/150 words)
          </button>
          <button
            onClick={() => setActiveTask(2)}
            className={`rounded-2xl py-2 text-[13px] font-semibold border transition-all ${
 activeTask === 2 ? 'bg-ink text-white border-ink' : 'bg-white border-line text-ink hover:bg-mist'
 }`}
          >
            Task 2 ({words2}/250 words)
          </button>
        </div>

        {activeTask === 1 ? (
          <div className="space-y-2">
            <div className="rounded-[20px] bg-mist p-4">
              <p className="text-[15px] text-ink leading-relaxed">{tasks.task1}</p>
            </div>
            <textarea
              value={essay1}
              onChange={(e) => setEssay1(e.target.value)}
              disabled={!!feedback}
              placeholder="Write your Task 1 answer here…"
              className="input min-h-[160px] resize-none"
            />
            <div className="h-1.5 rounded-full bg-mist overflow-hidden">
              <div className={`h-full rounded-full transition-all ${words1 >= 150 ? 'bg-good' : 'bg-brand'}`} style={{ width: `${Math.min(100, (words1 / 150) * 100)}%` }} />
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="rounded-[20px] bg-mist p-4">
              <p className="text-[15px] text-ink leading-relaxed">{tasks.task2}</p>
            </div>
            <textarea
              value={essay2}
              onChange={(e) => setEssay2(e.target.value)}
              disabled={!!feedback}
              placeholder="Write your Task 2 essay here…"
              className="input min-h-[220px] resize-none"
            />
            <div className="h-1.5 rounded-full bg-mist overflow-hidden">
              <div className={`h-full rounded-full transition-all ${words2 >= 250 ? 'bg-good' : 'bg-brand'}`} style={{ width: `${Math.min(100, (words2 / 250) * 100)}%` }} />
            </div>
          </div>
        )}

        {error && <p className="text-[13px] text-bad">{error}</p>}

        {!feedback ? (
          <div className="space-y-1.5">
            <button
              onClick={submit}
              disabled={loadingFeedback || words1 < 20 || words2 < 20}
              className="btn btn-primary"
            >
              {loadingFeedback ? 'Grading both tasks…' : <><Send className="w-4 h-4" /> Submit Full Exam</>}
            </button>
            {(words1 < 20 || words2 < 20) && <p className="text-[13px] text-sub">Write both Task 1 and Task 2 before submitting</p>}
          </div>
        ) : (
          <div className="rounded-2xl bg-good-soft p-4 space-y-2 animate-pop">
            <p className="text-[15px] font-bold text-ink flex items-center justify-center gap-1">
              <Award className="w-4 h-4 text-brand" /> Overall Estimated Band: {feedback.band}
            </p>
            <div className="flex justify-center gap-4 text-[13px] text-ink">
              {feedback.task1Band && <span>Task 1: {feedback.task1Band}</span>}
              {feedback.task2Band && <span>Task 2: {feedback.task2Band}</span>}
            </div>
            <p className="text-[13px] text-ink"><CheckCircle2 className='inline w-4 h-4 -mt-0.5 mr-1 text-good' />{feedback.strengths}</p>
            <p className="text-[13px] text-ink"><Lightbulb className='inline w-4 h-4 -mt-0.5 mr-1 text-brand' />{feedback.improvements}</p>
            <p className="text-[13px] text-ink font-semibold text-center">{feedback.encouragement}</p>
            <p className="text-[13px] text-sub italic text-center">*A rough practice estimate, not an official IELTS score</p>
            <button
              onClick={() => setStarted(false)}
              className="btn btn-outline mx-auto"
            >
              <RefreshCw className="w-4 h-4" /> Take another exam
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
