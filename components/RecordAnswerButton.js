'use client';

import { useRef, useState } from 'react';
import { Lightbulb, CheckCircle2, Mic, MicOff, Award, Loader2 } from '@/components/ui/icons';
import { logSession } from '@/lib/logSession';

/**
 * Drop-in "Record my answer" button for any single speaking question.
 * Records continuously (auto-restarting if the browser cuts it off early),
 * then automatically sends the transcript for grading and logs the result —
 * no manual "submit" step needed.
 *
 * Self-contained on purpose: Part 2's cue card already has its own working
 * (and delicate) recording flow tied to its prep/speak timers. Rather than
 * risk breaking that by sharing code, this is an independent, safe-to-drop
 * component for Part 1 and Part 3, where there's no timer to coordinate with.
 */
export default function RecordAnswerButton({ topic, sessionType }) {
  const [recording, setRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [feedbackError, setFeedbackError] = useState('');
  const [loadingFeedback, setLoadingFeedback] = useState(false);
  const [micUnsupported, setMicUnsupported] = useState(false);

  const recognitionRef = useRef(null);
  const transcriptRef = useRef('');
  const wantRecordingRef = useRef(false);

  const startRecording = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setMicUnsupported(true);
      return;
    }
    transcriptRef.current = '';
    setTranscript('');
    setFeedback(null);
    setFeedbackError('');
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
      if (e.error !== 'no-speech' && e.error !== 'network') wantRecordingRef.current = false;
    };
    recognition.onend = () => {
      if (wantRecordingRef.current) {
        try {
          recognition.start();
        } catch {
          wantRecordingRef.current = false;
          setRecording(false);
          finish();
        }
      } else {
        setRecording(false);
        finish();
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

  const finish = async () => {
    if (transcriptRef.current.trim().length < 15) return;

    setLoadingFeedback(true);
    setFeedbackError('');
    try {
      const res = await fetch('/api/speaking-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, transcript: transcriptRef.current }),
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback(data);
        await logSession({ type: sessionType, band: data.band || null, topic: topic?.slice(0, 120) || null });
      } else {
        setFeedbackError(data.error || 'Could not grade your answer right now.');
        await logSession({ type: sessionType, topic: topic?.slice(0, 120) || null });
      }
    } catch {
      setFeedbackError('Could not reach the grading service. Check your connection and try again.');
      await logSession({ type: sessionType, topic: topic?.slice(0, 120) || null });
    } finally {
      setLoadingFeedback(false);
    }
  };

  if (micUnsupported) {
    return <p className="text-[13px] text-sub text-center">Voice recording isn&apos;t supported in this browser — try Chrome for a real band estimate!</p>;
  }

  return (
    <div className="flex flex-col items-center gap-2 w-full">
      <button
        onClick={recording ? stopRecording : startRecording}
        disabled={loadingFeedback}
        className={`flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold transition-all disabled:opacity-60 ${
 recording ? 'bg-ink text-white animate-pulseMic' : 'bg-white border border-brand text-ink hover:bg-mist'
 }`}
      >
        {loadingFeedback ? (
          <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Grading your answer…</>
        ) : recording ? (
          <><MicOff className="w-3.5 h-3.5" /> Stop & get my band</>
        ) : (
          <><Mic className="w-3.5 h-3.5" /> Record my answer</>
        )}
      </button>

      {transcript && !recording && !feedback && !loadingFeedback && (
        <p className="text-[13px] text-sub italic max-w-xs text-center">
          Captured: &quot;{transcript.slice(0, 80)}{transcript.length > 80 ? '…' : ''}&quot;
        </p>
      )}

      {feedbackError && <p className="text-[13px] text-bad text-center">{feedbackError}</p>}

      {feedback && (
        <div className="rounded-2xl bg-good-soft border border-good px-3 py-2.5 space-y-1 w-full animate-pop">
          <p className="text-[13px] font-bold text-ink flex items-center justify-center gap-1">
            <Award className="w-3.5 h-3.5 text-brand" /> Estimated Band: {feedback.band}
          </p>
          <p className="text-[13px] text-ink"><CheckCircle2 className='inline w-4 h-4 -mt-0.5 mr-1 text-good' />{feedback.strengths}</p>
          <p className="text-[13px] text-ink"><Lightbulb className='inline w-4 h-4 -mt-0.5 mr-1 text-brand' />{feedback.improvements}</p>
          {feedback.fluencyNote && <p className="text-[13px] text-ink">{feedback.fluencyNote}</p>}
          <p className="text-[13px] text-sub italic text-center">*A rough practice estimate, not an official score</p>
        </div>
      )}
    </div>
  );
}
