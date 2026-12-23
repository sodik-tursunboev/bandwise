'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, X,  RefreshCw, CheckCircle2, Award, Headphones, Volume2, Square, Loader2 } from '@/components/ui/icons';
import { logSession } from '@/lib/logSession';
import { estimateBand } from '@/lib/bandEstimate';
import { playCorrect, playWrong, playCelebrate } from '@/lib/sounds';
import { unlockAudio, playUrl, stopAudio } from '@/lib/audioPlayer';
import { fetchAiSpeechUrl } from '@/lib/ttsClient';
import Confetti from './Confetti';
import ExamTimer from './ExamTimer';

const EXAM_SECONDS = 24 * 60; // 24-minute full practice test (3 sections)

export default function ListeningExam() {
  const [sections, setSections] = useState(null);
  const [activeSection, setActiveSection] = useState(0);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [confetti, setConfetti] = useState(false);
  const [started, setStarted] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [audioNote, setAudioNote] = useState('');
  const [playedSections, setPlayedSections] = useState({});
  const cacheRef = useRef({});

  useEffect(() => {
    return () => {
      stopAudio();
      window.speechSynthesis?.cancel();
      Object.values(cacheRef.current).forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const start = async () => {
    setLoading(true);
    setError('');
    setSubmitted(false);
    setAnswers({});
    setActiveSection(0);
    setPlayedSections({});
    cacheRef.current = {};
    try {
      const res = await fetch('/api/listening', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ examMode: true }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      if (!Array.isArray(json.sections) || json.sections.length === 0) throw new Error('Unexpected response format.');
      setSections(json.sections);
      setStarted(true);
    } catch (err) {
      setError(err.message || 'Could not load the exam.');
    } finally {
      setLoading(false);
    }
  };

  const play = async (idx) => {
    unlockAudio();
    setAudioNote('');
    setPlayedSections((prev) => ({ ...prev, [idx]: true }));

    if (cacheRef.current[idx]) {
      setSpeaking(true);
      try {
        await playUrl(cacheRef.current[idx]);
      } catch {
        speakFallback(idx);
      } finally {
        setSpeaking(false);
      }
      return;
    }

    setLoadingAudio(true);
    try {
      const url = await fetchAiSpeechUrl(sections[idx].script);
      cacheRef.current[idx] = url;
      setLoadingAudio(false);
      setSpeaking(true);
      await playUrl(url);
    } catch (err) {
      setAudioNote(`AI voice unavailable (${err.message}) — using built-in voice.`);
      speakFallback(idx);
    } finally {
      setLoadingAudio(false);
      setSpeaking(false);
    }
  };

  const speakFallback = (idx) => {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(sections[idx].script);
    utter.onstart = () => setSpeaking(true);
    utter.onend = () => setSpeaking(false);
    window.speechSynthesis.speak(utter);
  };

  const stop = () => {
    stopAudio();
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  };

  const totalQuestions = sections ? sections.reduce((sum, s) => sum + s.questions.length, 0) : 0;
  const answeredCount = Object.keys(answers).length;

  const computeScore = () => {
    let score = 0;
    sections.forEach((s, si) => {
      s.questions.forEach((q, qi) => {
        if (answers[`${si}-${qi}`] === q.answerIndex) score += 1;
      });
    });
    return score;
  };

  const submit = async () => {
    stop();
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
      type: 'listening_exam',
      score,
      total: totalQuestions,
      band: est.band,
      topic: sections.map((s) => s.title).join(' | ').slice(0, 120),
    });
  };

  const score = sections && submitted ? computeScore() : 0;
  const band = sections && submitted ? estimateBand(score, totalQuestions) : null;

  if (!started) {
    return (
      <div className="card p-5 space-y-4 text-center">
        <Headphones className="w-8 h-8 text-brand mx-auto" />
        <h3 className="h-display text-ink">Full Listening Exam</h3>
        <p className="text-[13px] text-sub max-w-sm mx-auto">
          3 sections, 12 questions total, 24-minute timer — modeled on the real IELTS Listening format (shortened for practice).
          Each clip plays once, just like the real exam.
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
          <h3 className="h-display text-ink text-[15px]">Full Listening Exam</h3>
          <p className="text-[13px] text-sub">{answeredCount}/{totalQuestions} answered</p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {sections.map((s, i) => {
            const sAnswered = s.questions.filter((_, qi) => answers[`${i}-${qi}`] !== undefined).length;
            return (
              <button
                key={i}
                onClick={() => setActiveSection(i)}
                className={`rounded-2xl py-2 text-[13px] font-semibold border transition-all ${
 activeSection === i ? 'bg-ink text-white border-ink' : 'bg-white border-line text-ink hover:bg-mist'
 }`}
              >
                Section {i + 1} ({sAnswered}/{s.questions.length})
              </button>
            );
          })}
        </div>

        {sections[activeSection] && (
          <>
            <div className="rounded-[20px] bg-mist p-4 space-y-2 text-center">
              <p className="font-semibold text-ink text-[15px]">{sections[activeSection].title}</p>
              {!speaking ? (
                <button
                  onClick={() => play(activeSection)}
                  disabled={loadingAudio}
                  className="btn btn-primary mx-auto"
                >
                  {loadingAudio ? <Loader2 className="w-4 h-4 animate-spin" /> : <Volume2 className="w-4 h-4" />}
                  {loadingAudio ? 'Loading voice…' : playedSections[activeSection] ? 'Play again' : 'Play audio'}
                </button>
              ) : (
                <button onClick={stop} className="flex items-center gap-2 mx-auto rounded-full bg-ink text-white px-4 py-2 text-[15px] font-semibold">
                  <Square className="w-4 h-4" /> Stop
                </button>
              )}
              {audioNote && <p className="text-[13px] text-sub">{audioNote}</p>}
            </div>

            <div className="space-y-3">
              {sections[activeSection].questions.map((q, qi) => {
                const key = `${activeSection}-${qi}`;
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
              <p className="text-[13px] text-sub">Answer all {totalQuestions} questions across all 3 sections first</p>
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
