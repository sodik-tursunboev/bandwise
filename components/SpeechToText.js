'use client';

import { useRef, useState } from 'react';
import { Mic, MicOff, Loader2 } from '@/components/ui/icons';

export default function SpeechToText({ onResult, label = 'Talk with AI' }) {
  const [listening, setListening] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const recognitionRef = useRef(null);

  const getRecognition = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setUnsupported(true);
      return null;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    return recognition;
  };

  const start = () => {
    const recognition = getRecognition();
    if (!recognition) return;
    recognitionRef.current = recognition;

    recognition.onstart = () => setListening(true);
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript;
      if (transcript) onResult(transcript);
    };

    recognition.start();
  };

  const stop = () => {
    recognitionRef.current?.stop();
    setListening(false);
  };

  if (unsupported) {
    return <p className="text-[13px] text-sub text-center">Voice input isn't supported in this browser — try Chrome or the Android app, or just type instead!</p>;
  }

  return (
    <button
      onClick={listening ? stop : start}
      className={`flex items-center gap-2 rounded-full px-5 py-3 font-semibold text-[15px] transition-all ${
 listening ? 'bg-ink text-white animate-pulseMic' : 'bg-white text-ink border border-brand hover:bg-mist'
 }`}
    >
      {listening ? (
        <>
          <MicOff className="w-4 h-4" /> Listening… tap to stop
        </>
      ) : (
        <>
          <Mic className="w-4 h-4" /> {label}
        </>
      )}
    </button>
  );
}
