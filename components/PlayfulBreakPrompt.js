'use client';

import { MessageCircle, X } from '@/components/ui/icons';

const MESSAGES = [
  "Getting tired? Let's take a quick break and chat!",
  "Psst... need a breather? I'm always up for a chat!",
  "You're working hard! Want to relax with a quick chat?",
  'Brain feeling full? A little chat break never hurts!',
];

export function shouldShowBreak(chance = 0.3) {
  return Math.random() < chance;
}

export default function PlayfulBreakPrompt({ show, onChat, onDismiss }) {
  if (!show) return null;
  const message = MESSAGES[Math.floor(Math.random() * MESSAGES.length)];
  return (
    <div className="rounded-[20px] bg-mist border border-line px-4 py-3 flex items-center justify-between gap-3 animate-pop">
      <p className="text-[13px] text-ink flex-1">{message}</p>
      <div className="flex items-center gap-1.5 shrink-0">
        <button onClick={onChat} className="btn btn-primary">
          <MessageCircle className="w-3 h-3" /> Chat with AI
        </button>
        <button onClick={onDismiss} className="text-sub hover:text-ink">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
