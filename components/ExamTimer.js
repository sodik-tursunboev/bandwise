'use client';

import { useEffect, useRef, useState } from 'react';
import { Timer, Pause, Play } from '@/components/ui/icons';

/**
 * A prominent countdown timer for Full Exam mode. Auto-fires onExpire once
 * when it hits zero. Designed to run continuously in the background while
 * the user works through multiple passages/tasks/sections.
 */
export default function ExamTimer({ totalSeconds, onExpire, paused = false }) {
  const [seconds, setSeconds] = useState(totalSeconds);
  const firedRef = useRef(false);
  const [running, setRunning] = useState(true);

  useEffect(() => {
    if (paused || !running) return;
    if (seconds <= 0) {
      if (!firedRef.current) {
        firedRef.current = true;
        onExpire?.();
      }
      return;
    }
    const id = setInterval(() => setSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seconds, running, paused]);

  const mm = Math.floor(seconds / 60).toString().padStart(2, '0');
  const ss = (seconds % 60).toString().padStart(2, '0');
  const urgent = seconds <= 60 && seconds > 0;
  const expired = seconds <= 0;

  return (
    <div
      className={`sticky top-2 z-20 flex items-center justify-center gap-2 rounded-full px-4 py-2 font-display font-bold text-[15px] transition-colors ${
 expired ? 'bg-ink text-white' : urgent ? 'bg-bad-soft text-ink animate-pulse' : 'bg-ink text-white'
 }`}
    >
      <Timer className="w-4 h-4" />
      {expired ? "Time's up!" : `${mm}:${ss} remaining`}
      {!expired && (
        <button onClick={() => setRunning((r) => !r)} className="ml-1 opacity-80 hover:opacity-100">
          {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
        </button>
      )}
    </div>
  );
}
