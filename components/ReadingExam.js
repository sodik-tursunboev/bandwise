'use client';

import { useState } from 'react';
import { Check, X,  RefreshCw, CheckCircle2, Award, BookOpenText } from '@/components/ui/icons';
import { logSession } from '@/lib/logSession';
import { estimateBand } from '@/lib/bandEstimate';
import { playCorrect, playWrong, playCelebrate } from '@/lib/sounds';
import Confetti from './Confetti';
import ExamTimer from './ExamTimer';

const EXAM_SECONDS = 40 * 60; // 40-minute full practice test

export default function ReadingExam() {
  const [passages, setPassages] = useState(null);
  const [activePassage, setActivePassage] = useState(0);
  const [answers, setAnswers] = useState({}); // { "passageIdx-questionIdx": optionIdx }
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [confetti, setConfetti] = useState(false);
  const [started, setStarted] = useState(false);

  const start = async () => {
    setLoading(true);
    setError('');
    setSubmitted(false);
    setAnswers({});
    setActivePassage(0);
    try {
      const res = await fetch('/api/reading', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ examMode: true }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      if (!Array.isArray(json.passages) || json.passages.length === 0) throw new Error('Unexpected response format.');
      setPassages(json.passages);
      setStarted(true);
    } catch (err) {
      setError(err.message || 'Could not load the exam.');
    } finally {
      setLoading(false);
    }
  };

  const totalQuestions = passages ? passages.reduce((sum, p) => sum + p.questions.length, 0) : 0;
  const answeredCount = Object.keys(answers).length;

  const computeScore = () => {
    let score = 0;
    passages.forEach((p, pi) => {
      p.questions.forEach((q, qi) => {
        if (answers[`${pi}-${qi}`] === q.answerIndex) score += 1;
      });
    });
    return score;
  };

  const submit = async () => {
    setSubmitted(true);
    const score = computeScore();
    const est = estimateBand(score, totalQuestions);

    if (score === totalQuestions) {
      playCelebrate();
      setConfetti(true);
      setTimeout(() => setConfetti(false), 2000);
    } else if (score >= totalQuestions / 2) {
      playCorrect();
    } else {
      playWrong();
    }

    await logSession({
      type: 'reading_exam',
      score,
      total: totalQuestions,
      band: est.band,
      topic: passages.map((p) => p.title).join(' | ').slice(0, 120),
    });
  };

  const score = passages && submitted ? computeScore() : 0;
  const band = passages && submitted ? estimateBand(score, totalQuestions) : null;

  if (!started) {
    return (
      <div className="card p-5 space-y-4 text-center">
        <BookOpenText className="w-8 h-8 text-brand mx-auto" />
        <h3 className="h-display text-ink">Full Reading Exam</h3>
        <p className="text-[13px] text-sub max-w-sm mx-auto">
          3 passages, 12 questions total, 40-minute timer — a real exam-style practice test.
          Modeled on the real IELTS Reading format (shortened for practice).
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
      {!submitted && <ExamTimer totalSeconds={EXAM_SECONDS} onExpire={submit} />}

      <div className="card p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="h-display text-ink text-[15px]">Full Reading Exam</h3>
          <p className="text-[13px] text-sub">{answeredCount}/{totalQuestions} answered</p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {passages.map((p, i) => {
            const pAnswered = p.questions.filter((_, qi) => answers[`${i}-${qi}`] !== undefined).length;
            return (
              <button
                key={i}
                onClick={() => setActivePassage(i)}
                className={`rounded-2xl py-2 text-[13px] font-semibold border transition-all ${
 activePassage === i ? 'bg-ink text-white border-ink' : 'bg-white border-line text-ink hover:bg-mist'
 }`}
              >
                Passage {i + 1} ({pAnswered}/{p.questions.length})
              </button>
            );
          })}
        </div>

        {passages[activePassage] && (
          <>
            <div className="rounded-[20px] bg-mist p-4 space-y-2">
              <p className="font-semibold text-ink text-[15px]">{passages[activePassage].title}</p>
              <p className="text-[15px] text-ink leading-relaxed whitespace-pre-line">{passages[activePassage].passage}</p>
            </div>

            <div className="space-y-3">
              {passages[activePassage].questions.map((q, qi) => {
                const key = `${activePassage}-${qi}`;
                return (
                  <div key={qi} className="rounded-2xl bg-mist p-3 space-y-1.5">
                    <p className="text-[15px] font-semibold text-ink">{qi + 1}. {q.question}</p>
                    <div className="grid grid-cols-1 gap-1.5">
                      {q.options.map((opt, oi) => {
                        const isSelected = answers[key] === oi;
                        const isCorrect = submitted && oi === q.answerIndex;
                        const isWrong = submitted && isSelected && oi !== q.answerIndex;
                        return (
                          <button
                            key={oi}
                            disabled={submitted}
                            onClick={() => setAnswers((prev) => ({ ...prev, [key]: oi }))}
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
                );
              })}
            </div>
          </>
        )}

        {!submitted ? (
          <div className="space-y-1.5">
            <button
              onClick={submit}
              disabled={answeredCount < totalQuestions}
              className="btn btn-primary"
            >
              <CheckCircle2 className="w-4 h-4" /> Submit Full Exam
            </button>
            {answeredCount < totalQuestions && (
              <p className="text-[13px] text-sub">Answer all {totalQuestions} questions across all 3 passages first</p>
            )}
          </div>
        ) : (
          <div className="rounded-2xl bg-good-soft p-4 text-center space-y-2 animate-pop">
            <p className="text-[15px] font-bold text-ink">Exam complete! You scored {score}/{totalQuestions}</p>
            {band && (
              <div className="rounded-xl bg-white px-3 py-2 space-y-1">
                <p className="text-[13px] font-bold text-ink flex items-center justify-center gap-1">
                  <Award className="w-3.5 h-3.5 text-brand" /> Estimated Band: {band.band}
                </p>
                <p className="text-[13px] text-sub">{band.tip}</p>
                <p className="text-[13px] text-sub italic">*A rough practice estimate, not an official IELTS score</p>
              </div>
            )}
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
