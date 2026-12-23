'use client';

import { useEffect, useState } from 'react';
import { Lightbulb, CheckCircle2, PenLine, RefreshCw, Send, Award, Search } from '@/components/ui/icons';
import { logSession } from '@/lib/logSession';
import { playCelebrate } from '@/lib/sounds';
import Confetti from './Confetti';
import PlayfulBreakPrompt, { shouldShowBreak } from './PlayfulBreakPrompt';
import ModeToggle from './ModeToggle';
import WritingExam from './WritingExam';

const CATEGORIES = ['education', 'technology and society', 'the environment', 'work and career', 'government policy', 'health and lifestyle', 'urban development', 'globalization', 'media and communication', 'crime and punishment', 'arts and culture', 'transportation'];

export default function WritingTab({ onChatBreak }) {
  const [prompt, setPrompt] = useState(null);
  const [essay, setEssay] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [loadingPrompt, setLoadingPrompt] = useState(false);
  const [loadingFeedback, setLoadingFeedback] = useState(false);
  const [error, setError] = useState('');
  const [recentPrompts, setRecentPrompts] = useState([]);
  const [confetti, setConfetti] = useState(false);
  const [showBreak, setShowBreak] = useState(false);
  const [customTopic, setCustomTopic] = useState('');
  const [restoredDraft, setRestoredDraft] = useState(false);
  const [mode, setMode] = useState('practice');

  const wordCount = essay.trim().length ? essay.trim().split(/\s+/).length : 0;
  const TARGET_WORDS = 250;

  // Restore any unfinished draft so switching tabs mid-essay doesn't lose work.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('writingDraft') || 'null');
      if (saved?.prompt && saved?.essay) {
        setPrompt(saved.prompt);
        setEssay(saved.essay);
        setRestoredDraft(true);
      }
    } catch {
      // corrupt draft, ignore
    }
  }, []);

  // Autosave the draft as she types.
  useEffect(() => {
    if (prompt && essay && !feedback) {
      try {
        localStorage.setItem('writingDraft', JSON.stringify({ prompt, essay }));
      } catch {
        // storage full or unavailable, non-fatal
      }
    }
  }, [prompt, essay, feedback]);

  const clearDraft = () => {
    try {
      localStorage.removeItem('writingDraft');
    } catch {
      // ignore
    }
  };

  const generate = async () => {
    setLoadingPrompt(true);
    setError('');
    setFeedback(null);
    setEssay('');
    setRestoredDraft(false);
    clearDraft();
    try {
      const topic = customTopic.trim() || CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)];
      const res = await fetch('/api/writing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, avoid: recentPrompts }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setPrompt(json.prompt);
      setRecentPrompts((prev) => [json.prompt, ...prev].slice(0, 3));
      setShowBreak(shouldShowBreak());
    } catch (err) {
      setError(err.message || 'Could not load a task.');
    } finally {
      setLoadingPrompt(false);
    }
  };

  const submit = async () => {
    setLoadingFeedback(true);
    setError('');
    try {
      const res = await fetch('/api/writing-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, essay }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setFeedback(json);
      clearDraft();
      playCelebrate();
      setConfetti(true);
      setTimeout(() => setConfetti(false), 2000);
      await logSession({ type: 'writing', band: json.band || null, topic: prompt?.slice(0, 120) || null });
    } catch (err) {
      setError(err.message || 'Could not grade your essay right now.');
    } finally {
      setLoadingFeedback(false);
    }
  };

  return (
    <div className="space-y-4">
      <ModeToggle mode={mode} onChange={setMode} />

      {mode === 'exam' ? (
        <WritingExam />
      ) : (
    <div className="card p-5 space-y-4">
      <Confetti show={confetti} />

      <div className="flex gap-2">
        <input
          value={customTopic}
          onChange={(e) => setCustomTopic(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && generate()}
          placeholder="Search any topic… e.g. Environment, Education"
          className="input"
        />
        <button onClick={generate} disabled={loadingPrompt} className="btn btn-primary btn-icon">
          <Search className="w-4 h-4" />
        </button>
      </div>

      {!prompt && !loadingPrompt && (
        <button onClick={generate} className="btn btn-primary">
          <RefreshCw className="w-4 h-4" /> Generate a writing task
        </button>
      )}

      {loadingPrompt && <p className="text-[15px] text-sub animate-pulse">Writing today&apos;s task…</p>}
      {error && <p className="text-[13px] text-bad">{error}</p>}

      {prompt && (
        <div className="space-y-3">
          <PlayfulBreakPrompt show={showBreak} onChat={() => onChatBreak?.('a quick chat break!')} onDismiss={() => setShowBreak(false)} />
          <div className="rounded-[20px] bg-mist p-4">
            <p className="text-[15px] text-ink leading-relaxed">{prompt}</p>
          </div>

          {restoredDraft && !feedback && (
            <p className="text-[13px] text-sub bg-good-soft rounded-full px-3 py-1.5 text-center">
 We saved your unfinished essay — pick up right where you left off!
            </p>
          )}

          <textarea
            value={essay}
            onChange={(e) => setEssay(e.target.value)}
            disabled={!!feedback}
            placeholder="Write your essay here, Emma… aim for 250+ words!"
            className="input min-h-[220px] resize-none"
          />

          <div className="space-y-1">
            <div className="h-1.5 rounded-full bg-mist overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${wordCount >= TARGET_WORDS ? 'bg-good' : 'bg-brand'}`}
                style={{ width: `${Math.min(100, (wordCount / TARGET_WORDS) * 100)}%` }}
              />
            </div>
            <p className="text-[13px] text-sub text-right">
              {wordCount} / {TARGET_WORDS} words{' '}
              {wordCount >= TARGET_WORDS ? 'target reached!' : `— ${TARGET_WORDS - wordCount} to go`}
            </p>
          </div>

          {!feedback ? (
            <button
              onClick={submit}
              disabled={loadingFeedback || wordCount < 20}
              className="btn btn-primary"
            >
              {loadingFeedback ? 'Grading…' : <><Send className="w-4 h-4" /> Submit for feedback</>}
            </button>
          ) : (
            <div className="rounded-2xl bg-good-soft p-4 space-y-2 animate-pop">
              <p className="text-[15px] font-bold text-ink flex items-center justify-center gap-1">
                <Award className="w-4 h-4 text-brand" /> Estimated Band: {feedback.band}
              </p>
              <p className="text-[13px] text-ink"><CheckCircle2 className='inline w-4 h-4 -mt-0.5 mr-1 text-good' />{feedback.strengths}</p>
              <p className="text-[13px] text-ink"><Lightbulb className='inline w-4 h-4 -mt-0.5 mr-1 text-brand' />{feedback.improvements}</p>
              <p className="text-[13px] text-ink font-semibold text-center">{feedback.encouragement}</p>
              <p className="text-[13px] text-sub italic text-center">*A rough practice estimate, not an official IELTS score</p>
            </div>
          )}

          <button onClick={generate} className="btn btn-outline">
            <RefreshCw className="w-4 h-4" /> New task
          </button>
        </div>
      )}
    </div>
      )}
    </div>
  );
}
