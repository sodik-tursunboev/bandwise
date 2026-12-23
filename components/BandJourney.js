'use client';

import Art from './Art';
import { SaraAvatar } from './Sara';

/** Sara walks towards the trophy, one step per session today. */
export default function BandJourney({ current = 0, goal = 3 }) {
  const pct = Math.min(100, goal > 0 ? (current / goal) * 100 : 0);
  const done = current >= goal;
  return (
    <div>
      <div className="flex items-center justify-between">
        <h2 className="h-display text-[18px]">Today's goal</h2>
        <span className="chip bg-ink text-pop tabular-nums">{Math.min(current, goal)} / {goal}</span>
      </div>
      <div className="flex items-center gap-3 mt-5">
        <div className="relative flex-1 h-3 rounded-full bg-mist mx-5">
          <div className="h-full rounded-full bg-brand transition-[width] duration-700" style={{ width: `${pct}%` }} />
          <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-[left] duration-700" style={{ left: `${pct}%` }}>
            <SaraAvatar size={44} mood={done ? 'happy' : 'idle'} className="ring-4 ring-white" />
          </div>
        </div>
        <Art name="trophy" size={44} className={done ? '' : 'grayscale opacity-45'} />
      </div>
      <p className="text-[14px] text-sub mt-5">{done ? 'Goal reached for today. Rest well!' : <>{goal - current} more to go for the trophy.</>}</p>
    </div>
  );
}
