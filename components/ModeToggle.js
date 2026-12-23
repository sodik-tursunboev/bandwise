'use client';

import { Zap, GraduationCap } from '@/components/ui/icons';

export default function ModeToggle({ mode, onChange }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <button
        onClick={() => onChange('practice')}
        className={`flex items-center justify-center gap-1.5 rounded-2xl py-2.5 text-[13px] sm:text-sm font-semibold border transition-all ${
 mode === 'practice' ? 'bg-ink text-white border-ink ' : 'bg-white border-line text-ink hover:bg-mist'
 }`}
      >
        <Zap className="w-4 h-4" /> Quick Practice
      </button>
      <button
        onClick={() => onChange('exam')}
        className={`flex items-center justify-center gap-1.5 rounded-2xl py-2.5 text-[13px] sm:text-sm font-semibold border transition-all ${
 mode === 'exam' ? 'bg-ink text-white border-ink ' : 'bg-white border-line text-ink hover:bg-mist'
 }`}
      >
        <GraduationCap className="w-4 h-4" /> Full Exam
      </button>
    </div>
  );
}
