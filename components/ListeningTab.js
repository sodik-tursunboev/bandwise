'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, X,  Headphones, RefreshCw, CheckCircle2, Volume2, Square, FileText, Award, Loader2, Search, Gauge } from '@/components/ui/icons';
import { logSession } from '@/lib/logSession';
import { supabase } from '@/lib/supabaseClient';
import { estimateBand } from '@/lib/bandEstimate';
import { playCorrect, playWrong, playCelebrate } from '@/lib/sounds';
import { unlockAudio, playUrl, stopAudio, setPlaybackRate } from '@/lib/audioPlayer';
import { fetchAiSpeechUrl } from '@/lib/ttsClient';
import Confetti from './Confetti';
import PlayfulBreakPrompt, { shouldShowBreak } from './PlayfulBreakPrompt';
import ModeToggle from './ModeToggle';
import ListeningExam from './ListeningExam';
import VocabExtractor from './VocabExtractor';
import RobotMascot from './RobotMascot';

function scoreReaction(score, total) {
  const pct = score / total;
  if (pct === 1) return { emoji: '', text: 'Perfect score, Emma! You\'re on fire!' };
  if (pct >= 0.75) return { emoji: '', text: 'Excellent work! So close to perfect!' };
  if (pct >= 0.5) return { emoji: '', text: 'Good effort! A little more practice and you\'ll nail it!' };
  return { emoji: '', text: 'Nice try! Let\'s listen again and catch more details next time!' };
}

const CATEGORIES = ['a university orientation announcement', 'a museum tour guide talk', 'a conversation about travel plans', 'a workplace meeting', 'a radio segment about a hobby', 'a talk about volunteering', 'a conversation between friends about weekend plans', 'a public transport announcement', 'a short talk about a local event', 'a conversation about choosing a course', 'a talk about a scientific discovery', 'a conversation at a library'];

const SPEEDS = [
  { label: '0.75x', value: 0.75 },
  { label: '1x', value: 1 },
  { label: '1.25x', value: 1.25 },
];

export default function ListeningTab({ onChatBreak }) {
  const [data, setData] = useState(null);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [audioNote, setAudioNote] = useState('');
  const [recentTitles, setRecentTitles] = useState([]);
  const [showTranscript, setShowTranscript] = useState(false);
  const [confetti, setConfetti] = useState(false);
  const [showBreak, setShowBreak] = useState(false);
  const [customTopic, setCustomTopic] = useState('');
  const [mode, setMode] = useState('practice');
  const [speed, setSpeed] = useState(1);
  const [playCount, setPlayCount] = useState(0);
  const cachedUrlRef = useRef(null); // one cached clip per script — speed is applied on playback, not regenerated

  useEffect(() => {
    return () => {
      stopAudio();
      window.speechSynthesis?.cancel();
      if (cachedUrlRef.current) URL.revokeObjectURL(cachedUrlRef.current);
    };
  }, []);

  const generate = async () => {
    stop();
    if (cachedUrlRef.current) {
      URL.revokeObjectURL(cachedUrlRef.current);
      cachedUrlRef.current = null;
    }
    setPlayCount(0);
    setAudioNote('');
    setLoading(true);
    setError('');
    setSubmitted(false);
    setAnswers({});
    setShowTranscript(false);
    try {
      const topic = customTopic.trim() || CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)];
      const res = await fetch('/api/listening', {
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
      setError(err.message || 'Could not load a clip.');
    } finally {
      setLoading(false);
    }
  };

  const voiceUnavailable = (note) => {
    setAudioNote(note);
    setSpeaking(false);
  };

  const play = async () => {
    if (!data) return;

    // MUST run synchronously inside the tap so iOS allows playback later.
    unlockAudio();

    setAudioNote('');

    if (cachedUrlRef.current) {
      setSpeaking(true);
      setPlayCount((c) => c + 1);
      try {
        await playUrl(cachedUrlRef.current, speed);
      } catch {
        voiceUnavailable('Voice is unavailable right now — please try again in a bit.');
      } finally {
        setSpeaking(false);
      }
      return;
    }

    setLoadingAudio(true);
    try {
      const url = await fetchAiSpeechUrl(data.script);
      cachedUrlRef.current = url;

      setLoadingAudio(false);
      setSpeaking(true);
      setPlayCount((c) => c + 1);
      await playUrl(url, speed);
    } catch (err) {
      voiceUnavailable(`Voice is unavailable right now (${err.message}). Please try again in a bit.`);
    } finally {
      setLoadingAudio(false);
      setSpeaking(false);
    }
  };

  const stop = () => {
    stopAudio();
    window.speechSynthesis?.cancel();
    setSpeaking(false);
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
      type: 'listening',
      score: finalScore,
      total: data.questions.length,
      band: est.band,
      topic: data.title,
    });

    if (supabase) {
      const wrongOnes = data.questions
        .map((q, i) => ({ q, i }))
        .filter(({ q, i }) => answers[i] !== q.answerIndex)
        .map(({ q, i }) => ({
          type: 'listening',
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
        <ListeningExam />
      ) : (
    <div className="card p-5 space-y-4">
      <Confetti show={confetti} />

      <div className="flex gap-2">
        <input
          value={customTopic}
          onChange={(e) => setCustomTopic(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && generate()}
          placeholder="Search any topic… e.g. Travel, University, Weather"
          className="input"
        />
        <button onClick={generate} disabled={loading} className="btn btn-primary btn-icon">
          <Search className="w-4 h-4" />
        </button>
      </div>

      {!data && !loading && (
        <button onClick={generate} className="btn btn-primary">
          <RefreshCw className="w-4 h-4" /> Generate a listening clip
        </button>
      )}

      {loading && <p className="text-[15px] text-sub animate-pulse">Writing today&apos;s listening script…</p>}
      {error && <p className="text-[13px] text-bad">{error}</p>}

      {data && (
        <div className="space-y-4">
          <PlayfulBreakPrompt show={showBreak} onChat={() => onChatBreak?.('a quick chat break!')} onDismiss={() => setShowBreak(false)} />
          <div className="rounded-[20px] bg-mist p-4 space-y-3 text-center">
            <p className="font-semibold text-ink text-[15px]">{data.title}</p>

            {loadingAudio && (
              <div className="flex flex-col items-center gap-1">
                <RobotMascot inline size={64} mood="listening" />
                <p className="text-[13px] text-sub">Getting your audio ready…</p>
              </div>
            )}

            <div className="flex justify-center gap-2 flex-wrap">
              {!speaking ? (
                <button onClick={play} disabled={loadingAudio} className="btn btn-primary">
                  {loadingAudio ? <Loader2 className="w-4 h-4 animate-spin" /> : <Volume2 className="w-4 h-4" />}
                  {loadingAudio ? 'Loading voice…' : playCount > 0 ? 'Play again' : 'Play audio'}
                </button>
              ) : (
                <button onClick={stop} className="flex items-center gap-2 rounded-full bg-ink text-white px-4 py-2 text-[15px] font-semibold">
                  <Square className="w-4 h-4" /> Stop
                </button>
              )}
              <button onClick={() => setShowTranscript((s) => !s)} className="btn btn-outline">
                <FileText className="w-4 h-4" /> {showTranscript ? 'Hide' : 'Show'} transcript
              </button>
            </div>

            <div className="flex items-center justify-center gap-1.5">
              <Gauge className="w-3.5 h-3.5 text-sub" />
              {SPEEDS.map((s) => (
                <button
                  key={s.value}
                  onClick={() => {
                    setSpeed(s.value);
                    if (speaking) setPlaybackRate(s.value);
                  }}
                  className={`rounded-full px-2.5 py-1 text-[13px] font-semibold border transition-colors ${
 speed === s.value ? 'bg-ink text-white border-ink' : 'bg-white text-ink border-line hover:bg-mist'
 }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {playCount > 0 && !speaking && (
              <p className="text-[13px] text-sub">Played {playCount} {playCount === 1 ? 'time' : 'times'} — real IELTS plays audio only once!</p>
            )}

            {showTranscript && <p className="text-[13px] text-ink text-left whitespace-pre-line pt-2 border-t border-line">{data.script}</p>}
            <div className="pt-1 flex justify-center">
              <VocabExtractor text={data.script} source={`Listening clip: ${data.title}`} />
            </div>
            {audioNote && <p className="text-[13px] text-sub">{audioNote}</p>}
          </div>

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
            <RefreshCw className="w-4 h-4" /> New clip
          </button>
        </div>
      )}
    </div>
      )}
    </div>
  );
}
