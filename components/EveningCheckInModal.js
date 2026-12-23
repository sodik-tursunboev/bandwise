'use client';

import { useEffect, useState } from 'react';
import { Moon, Send, X, Sparkles } from '@/components/ui/icons';

const QUICK_MOODS = [
  { emoji: '😄', label: 'Great!' },
  { emoji: '🙂', label: 'Pretty good' },
  { emoji: '😐', label: 'So-so' },
  { emoji: '😮‍💨', label: 'Tiring' },
];

const STORAGE_KEY = 'eveningCheckInDate';

/** Evening = 5pm onwards, and only once per calendar day. */
function shouldShowNow() {
  if (typeof window === 'undefined') return false;
  const hour = new Date().getHours();
  if (hour < 17) return false;
  try {
    return localStorage.getItem(STORAGE_KEY) !== new Date().toDateString();
  } catch {
    return false;
  }
}

export default function EveningCheckInModal({ enabled, onSend }) {
  const [show, setShow] = useState(false);
  const [text, setText] = useState('');

  useEffect(() => {
    if (enabled && shouldShowNow()) setShow(true);
  }, [enabled]);

  const markDone = () => {
    try {
      localStorage.setItem(STORAGE_KEY, new Date().toDateString());
    } catch {
      // storage unavailable — worst case it shows again later, harmless
    }
    setShow(false);
  };

  const send = (message) => {
    const finalText = (message ?? text).trim();
    if (!finalText) return;
    markDone();
    onSend?.(finalText);
  };

  if (!show) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/60 px-4">
      <div className="w-full max-w-sm card p-6 space-y-4 animate-pop relative overflow-hidden">
        {/* soft night-time glow */}

        <button onClick={markDone} className="absolute right-4 top-4 text-sub hover:text-ink z-10">
          <X className="w-4 h-4" />
        </button>

        <div className="relative text-center space-y-1">
          <div className="flex items-center justify-center gap-1.5">
            <Moon className="w-6 h-6 text-brand" />
          </div>
          <h2 className="h-display text-[18px] text-ink">How was your day?</h2>
          <p className="text-[13px] text-sub">Tell me about it in English — great speaking practice!</p>
        </div>

        <div className="relative grid grid-cols-2 gap-2">
          {QUICK_MOODS.map((m) => (
            <button
              key={m.label}
              onClick={() => send(`My day was ${m.label.toLowerCase()} ${m.emoji}`)}
              className="rounded-2xl bg-white border border-line px-3 py-2.5 text-[13px] font-semibold text-ink hover:bg-mist transition-all"
            >
              <span className="text-lg block">{m.emoji}</span>
              {m.label}
            </button>
          ))}
        </div>

        <div className="relative space-y-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Or write a few sentences about your day…"
            rows={3}
            className="input resize-none"
          />
          <button
            onClick={() => send()}
            disabled={!text.trim()}
            className="btn btn-primary w-full"
          >
            <Send className="w-4 h-4" /> Tell my AI buddy
          </button>
          <button onClick={markDone} className="w-full text-[13px] text-sub hover:text-ink">
            Maybe later
          </button>
        </div>
      </div>
    </div>
  );
}
