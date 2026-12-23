'use client';

import { useEffect, useRef, useState } from 'react';
import { Lightbulb, CheckCircle2, RefreshCw, Award, Mic, MicOff, ChevronRight, Play, Pause, Timer } from '@/components/ui/icons';
import { logSession } from '@/lib/logSession';
import { playCelebrate, playClick } from '@/lib/sounds';
import Confetti from './Confetti';
import ExamTimer from './ExamTimer';

const EXAM_SECONDS = 12 * 60; // ~12-minute full speaking exam (all 3 parts)
const PREP_SECONDS = 60;
const SPEAK_SECONDS = 120;

export default function SpeakingExam() {
  const [step, setStep] = useState('intro'); // intro | loading | part1 | part2prep | part2speak | part3 | grading | results
  const [part1, setPart1] = useState(null);
  const [cueCard, setCueCard] = useState(null);
  const [part3, setPart3] = useState(null);
  const [error, setError] = useState('');
  const [recording, setRecording] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [feedbackError, setFeedbackError] = useState('');
  const [confetti, setConfetti] = useState(false);
  const [prepSecondsLeft, setPrepSecondsLeft] = useState(PREP_SECONDS);
  const [speakSecondsLeft, setSpeakSecondsLeft] = useState(SPEAK_SECONDS);
  const [prepRunning, setPrepRunning] = useState(false);
  const [speakRunning, setSpeakRunning] = useState(false);

  const recognitionRef = useRef(null);
  const transcriptRef = useRef('');
  const wantRecordingRef = useRef(false);
  const micUnsupportedRef = useRef(false);

  useEffect(() => {
    micUnsupportedRef.current = !(window.SpeechRecognition || window.webkitSpeechRecognition);
  }, []);

  // --- prep timer ---
  useEffect(() => {
    if (!prepRunning || prepSecondsLeft <= 0) return;
    const id = setInterval(() => setPrepSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [prepRunning, prepSecondsLeft]);

  useEffect(() => {
    if (step === 'part2prep' && prepSecondsLeft === 0 && prepRunning) {
      setPrepRunning(false);
      setStep('part2speak');
      setSpeakRunning(true);
    }
  }, [prepSecondsLeft, prepRunning, step]);

  // --- speak timer ---
  useEffect(() => {
    if (!speakRunning || speakSecondsLeft <= 0) return;
    const id = setInterval(() => setSpeakSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [speakRunning, speakSecondsLeft]);

  useEffect(() => {
    if (step === 'part2speak' && speakSecondsLeft === 0 && speakRunning) {
      setSpeakRunning(false);
      goToPart3();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speakSecondsLeft, speakRunning, step]);

  const startRecording = () => {
    if (micUnsupportedRef.current) return;
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    transcriptRef.current = '';
    wantRecordingRef.current = true;

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          transcriptRef.current += ' ' + event.results[i][0].transcript;
        }
      }
    };
    recognition.onerror = (e) => {
      if (e.error !== 'no-speech' && e.error !== 'network') wantRecordingRef.current = false;
    };
    recognition.onend = () => {
      if (wantRecordingRef.current) {
        try {
          recognition.start();
        } catch {
          wantRecordingRef.current = false;
          setRecording(false);
        }
      } else {
        setRecording(false);
      }
    };
    recognitionRef.current = recognition;
    recognition.start();
    setRecording(true);
  };

  const stopRecording = () => {
    wantRecordingRef.current = false;
    recognitionRef.current?.stop();
    setRecording(false);
  };

  const start = async () => {
    playClick();
    setStep('loading');
    setError('');
    try {
      const [r1, r2, r3] = await Promise.all([
        fetch('/api/speaking', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ part: 1, hint: 'a varied everyday topic' }) }),
        fetch('/api/speaking', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ part: 2, hint: 'a varied cue card topic' }) }),
        fetch('/api/speaking', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ part: 3, hint: 'a deeper analytical topic' }) }),
      ]);
      const [d1, d2, d3] = await Promise.all([r1.json(), r2.json(), r3.json()]);
      if (!r1.ok) throw new Error(d1.error);
      if (!r2.ok) throw new Error(d2.error);
      if (!r3.ok) throw new Error(d3.error);

      setPart1(d1);
      setCueCard(d2);
      setPart3(d3);
      setStep('part1');
      startRecording();
    } catch (err) {
      setError(err.message || 'Could not prepare the exam.');
      setStep('intro');
    }
  };

  const goToPart2 = () => {
    playClick();
    setPrepSecondsLeft(PREP_SECONDS);
    setPrepRunning(true);
    setStep('part2prep');
  };

  const goToPart3 = () => {
    playClick();
    setStep('part3');
  };

  const finishExam = async () => {
    stopRecording();
    setStep('grading');
    setFeedbackError('');
    setConfetti(true);
    setTimeout(() => setConfetti(false), 2000);
    playCelebrate();

    if (transcriptRef.current.trim().length < 15) {
      setFeedback(null);
      setFeedbackError('Not enough speech was captured to grade this attempt — try recording closer to your mic next time.');
      setStep('results');
      await logSession({ type: 'speaking_exam', topic: cueCard?.title?.slice(0, 100) || null });
      return;
    }

    try {
      const res = await fetch('/api/speaking-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: `Full Speaking Exam — Part 1 intro, Part 2: ${cueCard?.title}, Part 3 discussion`,
          transcript: transcriptRef.current,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback(data);
        await logSession({
          type: 'speaking_exam',
          band: data.band || null,
          topic: cueCard?.title?.slice(0, 100) || null,
        });
      } else {
        setFeedbackError(data.error || 'Could not grade this attempt.');
        await logSession({ type: 'speaking_exam', topic: cueCard?.title?.slice(0, 100) || null });
      }
    } catch {
      setFeedbackError('Could not reach the grading service.');
      await logSession({ type: 'speaking_exam', topic: cueCard?.title?.slice(0, 100) || null });
    } finally {
      setStep('results');
    }
  };

  const reset = () => {
    setStep('intro');
    setPart1(null);
    setCueCard(null);
    setPart3(null);
    setFeedback(null);
    setFeedbackError('');
    setPrepSecondsLeft(PREP_SECONDS);
    setSpeakSecondsLeft(SPEAK_SECONDS);
  };

  if (step === 'intro') {
    return (
      <div className="card p-5 space-y-4 text-center">
        <Mic className="w-8 h-8 text-brand mx-auto" />
        <h3 className="h-display text-ink">Full Speaking Exam</h3>
        <p className="text-[13px] text-sub max-w-sm mx-auto">
          Part 1 → Part 2 (with prep + speak timers) → Part 3, one continuous ~12-minute flow, modeled on the real IELTS Speaking format.
          Your voice is recorded throughout and graded as one complete attempt.
        </p>
        {micUnsupportedRef.current && (
          <p className="text-[13px] text-bad">Voice recording isn&apos;t supported in this browser — try Chrome for the full graded experience.</p>
        )}
        {error && <p className="text-[13px] text-bad">{error}</p>}
        <button onClick={start} className="btn btn-primary inline-flex">
          <RefreshCw className="w-4 h-4" /> Start Full Exam
        </button>
      </div>
    );
  }

  if (step === 'loading') {
    return (
      <div className="card p-5 text-center">
        <p className="text-[15px] text-sub animate-pulse">Preparing your full speaking exam…</p>
      </div>
    );
  }

  if (step === 'grading') {
    return (
      <div className="card p-5 text-center space-y-2">
        <Confetti show={confetti} />
        <p className="h-display text-ink">Great job finishing the exam!</p>
        <p className="text-[15px] text-sub animate-pulse">Grading your full attempt…</p>
      </div>
    );
  }

  if (step === 'results') {
    return (
      <div className="card p-5 space-y-3 text-center">
        <Confetti show={confetti} />
        <p className="h-display text-ink text-[18px]">Exam complete!</p>
        {feedbackError && <p className="text-[13px] text-bad">{feedbackError}</p>}
        {feedback && (
          <div className="rounded-2xl bg-good-soft p-4 space-y-1.5">
            <p className="text-[15px] font-bold text-ink flex items-center justify-center gap-1">
              <Award className="w-4 h-4 text-brand" /> Estimated Band: {feedback.band}
            </p>
            <p className="text-[13px] text-ink"><CheckCircle2 className='inline w-4 h-4 -mt-0.5 mr-1 text-good' />{feedback.strengths}</p>
            <p className="text-[13px] text-ink"><Lightbulb className='inline w-4 h-4 -mt-0.5 mr-1 text-brand' />{feedback.improvements}</p>
            <p className="text-[13px] text-sub italic">*Based on your recorded transcript — a rough estimate, not an official score</p>
          </div>
        )}
        <button onClick={reset} className="btn btn-outline inline-flex">
          <RefreshCw className="w-4 h-4" /> Take another exam
        </button>
      </div>
    );
  }

  // --- live exam steps: part1 / part2prep / part2speak / part3 ---
  return (
    <div className="space-y-4">
      <ExamTimer totalSeconds={EXAM_SECONDS} onExpire={finishExam} />

      <div className="card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            {recording ? (
              <span className="flex items-center gap-1 text-[13px] text-bad font-semibold">
                <Mic className="w-3.5 h-3.5 animate-pulseMic" /> Recording
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[13px] text-sub">
                <MicOff className="w-3.5 h-3.5" /> Not recording
              </span>
            )}
          </div>
          <div className="flex gap-1">
            {['part1', 'part2prep', 'part2speak', 'part3'].map((s) => (
              <span key={s} className={`w-2 h-2 rounded-full ${step === s ? 'bg-ink' : 'bg-white'}`} />
            ))}
          </div>
        </div>

        {step === 'part1' && (
          <>
            <h4 className="h-display text-ink text-[15px]">Part 1 — Introduction & Interview</h4>
            <div className="rounded-[20px] bg-mist p-4 text-ink font-semibold text-[15px]">{part1?.question}</div>
            <p className="text-[13px] text-sub">Speak your answer naturally, then continue when you&apos;re ready.</p>
            <button onClick={goToPart2} className="btn btn-primary">
              Continue to Part 2 <ChevronRight className="w-4 h-4" />
            </button>
          </>
        )}

        {step === 'part2prep' && (
          <>
            <h4 className="h-display text-ink text-[15px]">Part 2 — Cue Card Challenge (Prep time)</h4>
            <div className="rounded-[20px] bg-mist p-4 space-y-2">
              <p className="font-semibold text-ink text-[15px]">{cueCard?.title}</p>
              <ul className="text-[13px] text-ink list-disc list-inside space-y-1">
                {cueCard?.bullets?.map((b, i) => <li key={i}>{b}</li>)}
              </ul>
            </div>
            <div className="flex flex-col items-center gap-2">
              <p className="text-[13px] text-sub flex items-center gap-1"><Timer className="w-3.5 h-3.5" /> Prep time</p>
              <p className="text-3xl h-display text-brand">0:{prepSecondsLeft.toString().padStart(2, '0')}</p>
              <button onClick={() => setPrepRunning((r) => !r)} className="rounded-full bg-white border border-line p-2 text-ink">
                {prepRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
            </div>
          </>
        )}

        {step === 'part2speak' && (
          <>
            <h4 className="h-display text-ink text-[15px]">Part 2 — Speaking now</h4>
            <div className="rounded-[20px] bg-mist p-4">
              <p className="font-semibold text-ink text-[15px]">{cueCard?.title}</p>
            </div>
            <div className="flex flex-col items-center gap-2">
              <p className="text-[13px] text-sub flex items-center gap-1"><Timer className="w-3.5 h-3.5" /> Speaking time</p>
              <p className="text-3xl h-display text-bad">
                {Math.floor(speakSecondsLeft / 60)}:{(speakSecondsLeft % 60).toString().padStart(2, '0')}
              </p>
            </div>
          </>
        )}

        {step === 'part3' && (
          <>
            <h4 className="h-display text-ink text-[15px]">Part 3 — Two-Way Discussion</h4>
            <div className="rounded-[20px] bg-mist p-4 text-ink font-semibold text-[15px]">{part3?.question}</div>
            <p className="text-[13px] text-sub">Speak your answer, then finish the exam when ready.</p>
            <button onClick={finishExam} className="btn btn-primary">
              Finish Full Exam
            </button>
          </>
        )}
      </div>
    </div>
  );
}
