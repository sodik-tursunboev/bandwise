'use client';

import { X, Heart } from '@/components/ui/icons';

export default function AboutModal({ show, onClose }) {
  if (!show) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 px-4" onClick={onClose}>
      <div className="w-full max-w-sm card p-6 text-center space-y-3 relative" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="absolute right-4 top-4 text-sub hover:text-ink">
          <X className="w-5 h-5" />
        </button>
        <Heart className="w-7 h-7 text-brand mx-auto animate-pop" />
        <h2 className="h-display text-[18px] text-ink">About this app</h2>
        <p className="text-[15px] text-ink leading-relaxed">
          This app is built by Sodik Tursunboev to help you reach your best IELTS score.
        </p>
        <p className="text-[13px] text-sub">Made with lots of care.</p>
      </div>
    </div>
  );
}
