'use client';

import { useEffect, useRef, useState } from 'react';
import { Lightbulb, CheckCircle2, PartyPopper, Timer, Shuffle, Play, Pause, RotateCcw, Mic, MicOff, Award, Search } from '@/components/ui/icons';
import { logSession } from '@/lib/logSession';
import { playCelebrate, playClick } from '@/lib/sounds';
import Confetti from './Confetti';
import PlayfulBreakPrompt, { shouldShowBreak } from './PlayfulBreakPrompt';
import ModeToggle from './ModeToggle';
import SpeakingExam from './SpeakingExam';
import RecordAnswerButton from './RecordAnswerButton';

const PRACTICE_TIPS = [
  'Try using linking words like "however", "in addition", or "as a result" to connect your ideas smoothly.',
  'Aim to speak for the full 2 minutes without long pauses — filler phrases like "well, let me think" can help you buy time naturally.',
  'Swap a simple word for a stronger one where you can — "good" becomes "beneficial" or "rewarding", for example.',
  'Add a personal example or short story — examiners love specific, vivid detail over generic statements.',
  'Vary your sentence structure — mix short direct sentences with longer, more complex ones.',
  'Practice your ending — a clear concluding sentence makes your answer feel complete and confident.',
];

function useCountdown(initialSeconds, onComplete) {
  const [seconds, setSeconds] = useState(initialSeconds);
  const [running, setRunning] = useState(false);
  const intervalRef = useRef(null);
  const firedRef = useRef(false);

  useEffect(() => {
    if (running && seconds > 0) {
      intervalRef.current = setInterval(() => setSeconds((s) => s - 1), 1000);
    } else if (seconds === 0) {
      setRunning(false);
      if (!firedRef.current) {
        firedRef.current = true;
        onComplete?.();
      }
    }
    return () => clearInterval(intervalRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, seconds]);

  const reset = (val) => {
    clearInterval(intervalRef.current);
    setSeconds(val ?? initialSeconds);
    setRunning(false);
    firedRef.current = false;
  };

  return { seconds, running, setRunning, reset };
}

function TimerBlock({ label, totalSeconds, colorClass, onComplete }) {
  const { seconds, running, setRunning, reset } = useCountdown(totalSeconds, onComplete);
  const mm = Math.floor(seconds / 60).toString().padStart(1, '0');
  const ss = (seconds % 60).toString().padStart(2, '0');
  const done = seconds === 0;

  return (
    <div className={`rounded-[20px] p-4 card flex flex-col items-center gap-2 ${done ? 'animate-pop' : ''}`}>
      <p className="text-[13px] font-semibold text-ink flex items-center gap-1">
        <Timer className="w-3.5 h-3.5" /> {label}
      </p>
      <p className={`text-3xl font-display font-bold ${colorClass}`}>{mm}:{ss}</p>
      {done ? (
        <p className="text-[13px] text-bad font-semibold flex items-center gap-1">
          Time&apos;s up! <PartyPopper className="w-3.5 h-3.5" />
        </p>
      ) : (
        <div className="flex gap-2">
          <button onClick={() => setRunning((r) => !r)} className="btn btn-primary btn-icon">
            {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
          <button onClick={() => reset()} className="rounded-full bg-white border border-line text-ink p-2 hover:bg-mist transition-colors">
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

function ResultsBanner({ show, feedback, loadingFeedback, feedbackError }) {
  if (!show) return null;
  const tip = PRACTICE_TIPS[Math.floor(Math.random() * PRACTICE_TIPS.length)];
  return (
    <div className="rounded-[20px] bg-good-soft border border-good p-4 text-center space-y-2 animate-pop">
      <p className="h-display text-ink">Great job, Emma!</p>
      {loadingFeedback && <p className="text-[13px] text-sub animate-pulse">Grading your recorded answer…</p>}
      {feedbackError && <p className="text-[13px] text-bad">{feedbackError}</p>}
      {feedback ? (
        <div className="rounded-xl bg-white px-3 py-2 space-y-1">
          <p className="text-[13px] font-bold text-ink flex items-center justify-center gap-1">
            <Award className="w-3.5 h-3.5 text-brand" /> Estimated Band: {feedback.band}
          </p>
          <p className="text-[13px] text-ink"><CheckCircle2 className='inline w-4 h-4 -mt-0.5 mr-1 text-good' />{feedback.strengths}</p>
          <p className="text-[13px] text-ink"><Lightbulb className='inline w-4 h-4 -mt-0.5 mr-1 text-brand' />{feedback.improvements}</p>
          {feedback.fluencyNote && <p className="text-[13px] text-ink">{feedback.fluencyNote}</p>}
          <p className="text-[13px] text-sub italic">*Based on your recorded transcript — a rough estimate, not an official score</p>
        </div>
      ) : (
        !loadingFeedback && (
          <>
            <p className="text-[13px] text-ink"><Lightbulb className='inline w-4 h-4 -mt-0.5 mr-1 text-brand' />{tip}</p>
            <p className="text-[13px] text-sub italic">*Record your answer next time to get a real transcript-based band estimate!</p>
          </>
        )
      )}
    </div>
  );
}

const CATEGORIES = {
  1: ['weekends and free time', 'food and cooking', 'music and entertainment', 'technology in daily life', 'hometown and neighborhood', 'weather and seasons', 'shopping habits', 'friendships', 'sports and exercise', 'reading habits', 'transportation', 'family traditions'],
  2: ['a person', 'a place', 'an object', 'an event', 'a skill or achievement', 'a piece of media', 'a decision', 'an experience with technology', 'a tradition or custom', 'an act of kindness'],
  3: ['education systems', 'environmental issues', 'the role of technology in society', 'urbanization', 'cultural change', 'work and career trends', 'media and information', 'community and social bonds', 'innovation and progress', 'globalization'],
};

export default function SpeakingTab({ onChatBreak }) {
  const [part, setPart] = useState(1);
  const [part1, setPart1] = useState(null);
  const [cueCard, setCueCard] = useState(null);
  const [part3, setPart3] = useState(null);
  const [recentByPart, setRecentByPart] = useState({ 1: [], 2: [], 3: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showResults, setShowResults] = useState(false);
  const [logged, setLogged] = useState(false);
  const [showBreak, setShowBreak] = useState(false);
  const [confetti, setConfetti] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [speakFeedback, setSpeakFeedback] = useState(null);
  const [speakFeedbackError, setSpeakFeedbackError] = useState('');
  const [loadingFeedback, setLoadingFeedback] = useState(false);
  const [micUnsupported, setMicUnsupported] = useState(false);
  const recognitionRef = useRef(null);
  const transcriptRef = useRef('');
  const wantRecordingRef = useRef(false);
  const part2LoggedRef = useRef(false);
  const [customTopic, setCustomTopic] = useState('');
  const [mode, setMode] = useState('practice');

  const fetchTopic = async (p) => {
    playClick();
    setLoading(true);
    setError('');
    setShowResults(false);
    try {
      const hint = customTopic.trim() || CATEGORIES[p][Math.floor(Math.random() * CATEGORIES[p].length)];
      const res = await fetch('/api/speaking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ part: p, hint, avoid: recentByPart[p] }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      const label = p === 2 ? data.title : data.question;
      setRecentByPart((prev) => ({ ...prev, [p]: [label, ...prev[p]].slice(0, 4) }));
      if (p === 1) setPart1(data);
      if (p === 2) {
        setCueCard(data);
        setTranscript('');
        transcriptRef.current = '';
        setSpeakFeedback(null);
        part2LoggedRef.current = false;
      }
      if (p === 3) setPart3(data);
      setShowBreak(shouldShowBreak());
    } catch (err) {
      setError(err.message || 'Could not load a topic.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (part === 1 && !part1) fetchTopic(1);
    if (part === 2 && !cueCard) fetchTopic(2);
    if (part === 3 && !part3) fetchTopic(3);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [part]);

  const recordSession = async (type, extra = {}) => {
    await logSession({ type, ...extra });
    setLogged(true);
    setTimeout(() => setLogged(false), 2500);
  };

  const startRecording = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setMicUnsupported(true);
      return;
    }
    transcriptRef.current = '';
    setTranscript('');
    setSpeakFeedback(null);
    setSpeakFeedbackError('');
    wantRecordingRef.current = true;

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          transcriptRef.current += ' ' + event.results[i][0].transcript;
          setTranscript(transcriptRef.current.trim());
        }
      }
    };
    recognition.onerror = (e) => {
      // Some errors (like brief silence) are recoverable — the browser will
      // still fire onend right after, where we decide whether to restart.
      if (e.error !== 'no-speech' && e.error !== 'network') {
        wantRecordingRef.current = false;
      }
    };
    recognition.onend = () => {
      if (wantRecordingRef.current) {
        // Chrome/Android often auto-stops recognition on its own well before
        // 2 minutes are up, even in "continuous" mode — restart seamlessly
        // so she never notices it paused.
        try {
          recognition.start();
        } catch {
          wantRecordingRef.current = false;
          setRecording(false);
          finishRecording();
        }
      } else {
        setRecording(false);
        finishRecording();
      }
    };
    recognitionRef.current = recognition;
    recognition.start();
    setRecording(true);
  };

  const stopRecording = () => {
    wantRecordingRef.current = false;
    recognitionRef.current?.stop();
  };

  const finishRecording = async () => {
    if (transcriptRef.current.trim().length > 15) {
      setShowResults(true);
      const graded = await gradeSpeaking();
      if (!part2LoggedRef.current) {
        part2LoggedRef.current = true;
        recordSession('speaking_part2', {
          band: graded?.band || null,
          topic: cueCard?.title?.slice(0, 120) || null,
        });
      }
    }
  };

  const gradeSpeaking = async () => {
    setLoadingFeedback(true);
    setSpeakFeedbackError('');
    try {
      const res = await fetch('/api/speaking-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: cueCard?.title, transcript: transcriptRef.current }),
      });
      const data = await res.json();
      if (res.ok) {
        setSpeakFeedback(data);
        return data;
      }
      setSpeakFeedbackError(data.error || 'Could not grade your answer right now.');
      return null;
    } catch {
      setSpeakFeedbackError('Could not reach the grading service. Check your connection and try again.');
      return null;
    } finally {
      setLoadingFeedback(false);
    }
  };

  return (
    <div className="space-y-4">
      <ModeToggle mode={mode} onChange={setMode} />

      {mode === 'exam' ? (
        <SpeakingExam />
      ) : (
    <div className="space-y-5">
      <Confetti show={confetti} />
      <PlayfulBreakPrompt show={showBreak} onChat={() => onChatBreak?.('a quick chat break!')} onDismiss={() => setShowBreak(false)} />
      <div className="grid grid-cols-3 gap-2">
        {[1, 2, 3].map((p) => (
          <button
            key={p}
            onClick={() => { setPart(p); setShowResults(false); }}
            className={`rounded-2xl py-2 text-[13px] sm:text-sm font-semibold border transition-all ${
 part === p ? 'bg-ink text-white border-ink ' : 'bg-white border-line text-ink hover:bg-mist'
 }`}
          >
            Part {p}
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        <input
          value={customTopic}
          onChange={(e) => setCustomTopic(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && fetchTopic(part)}
          placeholder="Search any topic… e.g. Nature, Family, Career"
          className="input"
        />
        <button onClick={() => fetchTopic(part)} disabled={loading} className="btn btn-primary btn-icon">
          <Search className="w-4 h-4" />
        </button>
      </div>

      {error && <p className="text-[13px] text-bad text-center">{error}</p>}

      {part === 1 && (
        <div className="card p-5 space-y-4">
          <h2 className="h-display text-[18px] text-ink">Introduction & Interview</h2>
          {loading && !part1 ? (
            <p className="text-[15px] text-sub animate-pulse">Thinking of a question…</p>
          ) : (
            <div className="rounded-[20px] bg-mist p-4 text-ink font-semibold">{part1?.question}</div>
          )}
          <button onClick={() => fetchTopic(1)} disabled={loading} className="btn btn-primary">
            <Shuffle className="w-4 h-4" /> New AI question
          </button>
          {part1?.question && <RecordAnswerButton key={part1.question} topic={part1.question} sessionType="speaking_part1" />}
        </div>
      )}

      {part === 2 && (
        <div className="card p-5 space-y-4">
          <h2 className="h-display text-[18px] text-ink">Cue Card Challenge</h2>
          {loading && !cueCard ? (
            <p className="text-[15px] text-sub animate-pulse">Writing a new cue card…</p>
          ) : (
            cueCard && (
              <div className="rounded-[20px] bg-mist p-4 space-y-2">
                <p className="font-semibold text-ink">{cueCard.title}</p>
                <ul className="text-[15px] text-ink list-disc list-inside space-y-1">
                  {cueCard.bullets.map((b, i) => <li key={i}>{b}</li>)}
                </ul>
              </div>
            )
          )}
          <button
            onClick={() => fetchTopic(2)}
            disabled={loading}
            className="btn btn-primary"
          >
            <Shuffle className="w-4 h-4" /> New AI topic card
          </button>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <TimerBlock label="60s Prep Time" totalSeconds={60} colorClass="text-brand" />
            <TimerBlock
              label="2min Speak Time"
              totalSeconds={120}
              colorClass="text-bad"
              onComplete={() => {
                setShowResults(true);
                if (!part2LoggedRef.current && !recording) {
                  part2LoggedRef.current = true;
                  recordSession('speaking_part2', { topic: cueCard?.title?.slice(0, 120) || null });
                }
                playCelebrate();
                setConfetti(true);
                setTimeout(() => setConfetti(false), 2000);
                if (recording) stopRecording();
              }}
            />
          </div>

          <div className="flex flex-col items-center gap-1.5 pt-1">
            {micUnsupported ? (
              <p className="text-[13px] text-sub text-center">Voice recording isn't supported in this browser — try Chrome for a real band estimate!</p>
            ) : (
              <button
                onClick={recording ? stopRecording : startRecording}
                className={`flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold transition-all ${
 recording ? 'bg-ink text-white animate-pulseMic' : 'bg-white border border-brand text-ink hover:bg-mist'
 }`}
              >
                {recording ? <><MicOff className="w-3.5 h-3.5" /> Stop & get my band</> : <><Mic className="w-3.5 h-3.5" /> Record my answer (optional)</>}
              </button>
            )}
            {transcript && !recording && <p className="text-[13px] text-sub italic max-w-xs text-center">Captured: &quot;{transcript.slice(0, 80)}{transcript.length > 80 ? '…' : ''}&quot;</p>}
          </div>

          <ResultsBanner show={showResults} feedback={speakFeedback} loadingFeedback={loadingFeedback} feedbackError={speakFeedbackError} />
        </div>
      )}

      {part === 3 && (
        <div className="card p-5 space-y-4">
          <h2 className="h-display text-[18px] text-ink">Two-Way Discussion</h2>
          {loading && !part3 ? (
            <p className="text-[15px] text-sub animate-pulse">Thinking of a deeper question…</p>
          ) : (
            <div className="rounded-[20px] bg-mist p-4 text-ink font-semibold">{part3?.question}</div>
          )}
          <button onClick={() => fetchTopic(3)} disabled={loading} className="flex items-center gap-2 rounded-full bg-bad-soft text-ink px-4 py-2 text-[15px] font-semibold hover:brightness-95 transition-all disabled:opacity-50">
            <Shuffle className="w-4 h-4" /> New AI question
          </button>
          {part3?.question && <RecordAnswerButton key={part3.question} topic={part3.question} sessionType="speaking_part3" />}
        </div>
      )}
    </div>
      )}
    </div>
  );
}
