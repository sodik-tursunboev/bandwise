'use client';

import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Loader2 } from '@/components/ui/icons';
import { unlockAudio, playUrl, stopAudio } from '@/lib/audioPlayer';
import { fetchAiSpeechUrl, speechRecognitionSupported } from '@/lib/ttsClient';

// Strips emoji and other symbols before speech, since some voices literally
// read them out loud ("smiling face emoji" etc). Belt-and-suspenders on top
// of the system prompt already telling the AI not to use them.
function stripForSpeech(text) {
  return text
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E0}-\u{1F1FF}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}\uFE0F]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export default function LiveSpeechChat({ onExchange }) {
  const [status, setStatus] = useState('idle'); // idle | listening | thinking | speaking | error
  const [errorMsg, setErrorMsg] = useState('');
  const [audioNote, setAudioNote] = useState('');
  const [unsupported, setUnsupported] = useState(false);
  const liveRef = useRef(false);
  const recognitionRef = useRef(null);
  const historyRef = useRef([]);

  useEffect(() => {
    if (!speechRecognitionSupported()) setUnsupported(true);
  }, []);

  // Real human-like voice via Groq's TTS (with automatic retry), played
  // through the pre-unlocked audio element so it works on iPhone too. If it's
  // genuinely unavailable, say so plainly rather than falling back to a
  // robotic browser voice.
  const speak = async (text) => {
    const clean = stripForSpeech(text);
    if (!clean) return;

    let url;
    try {
      url = await fetchAiSpeechUrl(clean);
      setAudioNote('');
      await playUrl(url);
    } catch (err) {
      setAudioNote(`Voice is unavailable right now (${err.message}). Her reply is shown as text below.`);
    } finally {
      if (url) URL.revokeObjectURL(url);
    }
  };

  const listenOnce = () =>
    new Promise((resolve, reject) => {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRecognition) return reject(new Error('unsupported'));
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognitionRef.current = recognition;
      recognition.onresult = (e) => resolve(e.results[0]?.[0]?.transcript || '');
      recognition.onerror = (e) => reject(new Error(e.error || 'recognition error'));
      recognition.onend = () => resolve('');
      recognition.start();
    });

  const loop = async () => {
    while (liveRef.current) {
      setStatus('listening');
      let transcript = '';
      try {
        transcript = await listenOnce();
      } catch (err) {
        if (err.message === 'unsupported') {
          setErrorMsg("Live voice needs Chrome or Android — on iPhone, please type instead.");
          setStatus('error');
          liveRef.current = false;
          return;
        }
        if (err.message === 'not-allowed' || err.message === 'audio-capture' || err.message === 'service-not-allowed') {
          setErrorMsg('Microphone access is blocked. Please allow it in your browser settings and try again.');
          setStatus('error');
          liveRef.current = false;
          return;
        }
        // recoverable recognition errors (silence, no-speech, brief network blip) — just loop again
        continue;
      }
      if (!liveRef.current) break;
      if (!transcript.trim()) continue;

      onExchange?.({ role: 'user', text: transcript });
      historyRef.current = [...historyRef.current, { role: 'user', text: transcript }].slice(-10);

      setStatus('thinking');
      try {
        const res = await fetch('/api/live-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: transcript, history: historyRef.current }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);

        onExchange?.({ role: 'assistant', text: data.reply });
        historyRef.current = [...historyRef.current, { role: 'assistant', text: data.reply }].slice(-10);

        if (!liveRef.current) break;
        setStatus('speaking');
        await speak(data.reply);
      } catch (err) {
        setErrorMsg(err.message || 'Something went wrong.');
      }
    }
    setStatus('idle');
  };

  const start = () => {
    // MUST run synchronously inside the tap so iOS allows audio playback later
    // in the conversation loop (after awaits, the gesture context is gone).
    unlockAudio();
    setErrorMsg('');
    setAudioNote('');
    liveRef.current = true;
    loop();
  };

  const stop = () => {
    liveRef.current = false;
    recognitionRef.current?.stop();
    stopAudio();
    window.speechSynthesis?.cancel();
    setStatus('idle');
  };

  const isLive = status !== 'idle' && status !== 'error';

  const label = {
    idle: 'Go Live',
    listening: 'Listening… speak now',
    thinking: 'Thinking…',
    speaking: 'Speaking…',
  }[status] || 'Go Live';

  if (unsupported) {
    return (
      <div className="flex flex-col items-center gap-1.5 text-center max-w-xs">
        <p className="text-[13px] text-sub">
 Live voice needs Chrome on Android, or Safari on a fairly recent iPhone (iOS 14.5+). This
          browser/device doesn&apos;t support it — please type your message instead, or try the mic button
          for single voice messages below.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full rounded-[20px] bg-mist border border-line shadow-inner p-3 flex flex-col items-center gap-2">
      <div className="flex items-center gap-1.5">
        <p className="text-[13px] font-bold text-ink">Live Voice Chat</p>
      </div>
      <button
        onClick={isLive ? stop : start}
        className={`flex items-center gap-2 rounded-full px-5 py-3 font-semibold text-[15px] transition-all ${
 isLive ? ' bg-ink text-white animate-pulseMic' : 'bg-white text-ink border border-brand hover:bg-mist'
 }`}
      >
        {status === 'thinking' ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : isLive ? (
          <MicOff className="w-4 h-4" />
        ) : (
          <Mic className="w-4 h-4" />
        )}
        {label}
      </button>
      {isLive && <p className="text-[13px] text-sub">Live conversation — tap to end anytime</p>}
      {audioNote && <p className="text-[13px] text-sub text-center max-w-xs">{audioNote}</p>}
      {errorMsg && <p className="text-[13px] text-bad text-center max-w-xs">{errorMsg}</p>}
    </div>
  );
}
