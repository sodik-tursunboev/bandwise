'use client';

import { useState } from 'react';
import { Check, X,  BookOpenText, RefreshCw, CheckCircle2, Award, Search } from '@/components/ui/icons';
import { logSession } from '@/lib/logSession';
import { supabase } from '@/lib/supabaseClient';
import { estimateBand } from '@/lib/bandEstimate';
import { playCorrect, playWrong, playCelebrate } from '@/lib/sounds';
import Confetti from './Confetti';
import PlayfulBreakPrompt, { shouldShowBreak } from './PlayfulBreakPrompt';
import ModeToggle from './ModeToggle';
import ReadingExam from './ReadingExam';
import VocabExtractor from './VocabExtractor';
import RobotMascot from './RobotMascot';

function scoreReaction(score, total) {
  const pct = score / total;
  if (pct === 1) return { emoji: '', text: "Perfect score, Emma! You're on fire!" };
  if (pct >= 0.75) return { emoji: '', text: 'Excellent work! So close to perfect!' };
  if (pct >= 0.5) return { emoji: '', text: "Good effort! A little more practice and you'll nail it!" };
  return { emoji: '', text: "Nice try! Let's read again and catch more details next time!" };
}

const CATEGORIES = ['nature and wildlife', 'space and astronomy', 'technology and innovation', 'ancient history', 'health and nutrition', 'psychology and human behavior', 'art and architecture', 'the ocean', 'renewable energy', 'urban design', 'education systems around the world', 'food and culture', 'sports science', 'linguistics and languages', 'economics of everyday life'];

export default function ReadingTab({ onChatBreak }) {
  const [data, setData] = useState(null);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [recentTitles, setRecentTitles] = useState([]);
  const [confetti, setConfetti] = useState(false);
  const [showBreak, setShowBreak] = useState(false);
  const [customTopic, setCustomTopic] = useState('');
  const [mode, setMode] = useState('practice');

  const generate = async () => {
    setLoading(true);
    setError('');
    setSubmitted(false);
    setAnswers({});
    try {
      const topic = customTopic.trim() || CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)];
      const res = await fetch('/api/reading', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, avoid: recentTitles }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setData(json);
      setRecentTitles((prev) => [json.title, ...prev].slice(0, 4));
      setShowBreak(shouldShowBreak());
    } catch (err) {
      setError(err.message || 'Could not load a passage.');
    } finally {
      setLoading(false);
    }
  };

  const submit = async () => {
    setSubmitted(true);
    const finalScore = data.questions.filter((q, i) => answers[i] === q.answerIndex).length;
    if (finalScore === data.questions.length) {
      playCelebrate();
      setConfetti(true);
      setTimeout(() => setConfetti(false), 2000);
    } else if (finalScore >= data.questions.length / 2) {
      playCorrect();
    } else {
      playWrong();
    }
    const est = estimateBand(finalScore, data.questions.length);
    await logSession({
      type: 'reading',
      score: finalScore,
      total: data.questions.length,
      band: est.band,
      topic: data.title,
    });

    // Save any wrong answers to the Mistake Bank for later review.
    if (supabase) {
      const wrongOnes = data.questions
        .map((q, i) => ({ q, i }))
        .filter(({ q, i }) => answers[i] !== q.answerIndex)
        .map(({ q, i }) => ({
          type: 'reading',
          question: q.question,
          correct_answer: q.options[q.answerIndex],
          user_answer: answers[i] !== undefined ? q.options[answers[i]] : '(not answered)',
        }));
      if (wrongOnes.length > 0) {
        await supabase.from('mistakes').insert(wrongOnes);
      }
    }
  };

  const score = data ? data.questions.filter((q, i) => answers[i] === q.answerIndex).length : 0;
  const band = data && submitted ? estimateBand(score, data.questions.length) : null;
  const answeredAll = data ? data.questions.every((_, i) => answers[i] !== undefined) : false;

  return (
    <div className="space-y-4">
      <ModeToggle mode={mode} onChange={setMode} />

      {mode === 'exam' ? (
        <ReadingExam />
      ) : (
    <div className="card p-5 space-y-4">
      <Confetti show={confetti} />

      <div className="flex gap-2">
        <input
          value={customTopic}
          onChange={(e) => setCustomTopic(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && generate()}
          placeholder="Search any topic… e.g. Nature, Space, Sports"
          className="input"
        />
        <button onClick={generate} disabled={loading} className="btn btn-primary btn-icon">
          <Search className="w-4 h-4" />
        </button>
      </div>

      {!data && !loading && (
        <button onClick={generate} className="btn btn-primary">
          <RefreshCw className="w-4 h-4" /> Generate a passage
        </button>
      )}

      {loading && <p className="text-[15px] text-sub animate-pulse">Writing a fresh passage for you…</p>}
      {error && <p className="text-[13px] text-bad">{error}</p>}

      {data && (
        <div className="space-y-4">
          <PlayfulBreakPrompt show={showBreak} onChat={() => onChatBreak?.('a quick chat break!')} onDismiss={() => setShowBreak(false)} />
          <div className="rounded-[20px] bg-mist p-4 space-y-2 animate-rise">
            <p className="font-semibold text-ink text-[15px]">{data.title}</p>
            <p className="text-[15px] text-ink leading-relaxed whitespace-pre-line">{data.passage}</p>
          </div>

          <VocabExtractor text={data.passage} source={`Reading passage: ${data.title}`} />

          <div className="space-y-3">
            {data.questions.map((q, i) => (
              <div key={i} className="rounded-2xl bg-mist p-3 space-y-1.5">
                <p className="text-[15px] font-semibold text-ink">{i + 1}. {q.question}</p>
                <div className="grid grid-cols-1 gap-1.5">
                  {q.options.map((opt, oi) => {
                    const isSelected = answers[i] === oi;
                    const isCorrect = submitted && oi === q.answerIndex;
                    const isWrong = submitted && isSelected && oi !== q.answerIndex;
                    return (
                      <button
                        key={oi}
                        disabled={submitted}
                        onClick={() => setAnswers((prev) => ({ ...prev, [i]: oi }))}
                        className={`text-left text-[13px] rounded-xl px-3 py-2 border transition-colors ${
 isCorrect ? 'bg-good-soft border-good' : isWrong ? 'bg-bad-soft border-bad' : isSelected ? 'bg-brand-soft border-brand' : 'bg-white border-line'
 }`}
                      >
                        {opt} {isCorrect ? <Check className='inline w-4 h-4 text-good' /> : isWrong ? <X className='inline w-4 h-4 text-bad' /> : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {!submitted ? (
            <div className="space-y-1.5">
              <button onClick={submit} disabled={!answeredAll} className="btn btn-primary">
                <CheckCircle2 className="w-4 h-4" /> Check my answers
              </button>
              {!answeredAll && <p className="text-[13px] text-sub">Answer all {data.questions.length} questions first</p>}
            </div>
          ) : (
            <div className="rounded-2xl bg-good-soft p-4 text-center space-y-2 animate-pop">
              <div className="flex justify-center">
                <RobotMascot inline size={70} mood={score / data.questions.length >= 0.75 ? 'happy' : score / data.questions.length < 0.5 ? 'comfort' : 'idle'} />
              </div>
              <p className="text-[15px] text-ink font-bold">{scoreReaction(score, data.questions.length).text}</p>
              <p className="text-[13px] text-sub">You got {score}/{data.questions.length} correct</p>
              {band && (
                <div className="rounded-xl bg-white px-3 py-2 mt-1 space-y-1">
                  <p className="text-[13px] font-bold text-ink flex items-center justify-center gap-1">
                    <Award className="w-3.5 h-3.5 text-brand" /> Estimated practice band: {band.band}
                  </p>
                  <p className="text-[13px] text-sub">{band.tip}</p>
                  <p className="text-[13px] text-sub italic">*A rough practice estimate, not an official IELTS score</p>
                </div>
              )}
            </div>
          )}

          <button onClick={generate} className="btn btn-outline">
            <RefreshCw className="w-4 h-4" /> New passage
          </button>
        </div>
      )}
    </div>
      )}
    </div>
  );
}
