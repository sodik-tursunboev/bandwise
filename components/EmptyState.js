'use client';

import RobotMascot from './RobotMascot';

/**
 * Friendly empty state — used anywhere a list is empty, instead of leaving
 * a blank gap or a dry "no data" line.
 */
export default function EmptyState({
  message = "Oops! It's super quiet in here. Let's learn some new Band 9 words to wake me up!",
  emoji = '',
}) {
  return (
    <div className="flex flex-col items-center gap-2 py-6 text-center animate-rise">
      <div className="relative">
        <RobotMascot inline mood="idle" size={64} />
        <span className="absolute -top-1 -right-2 text-lg">{emoji}</span>
      </div>
      <p className="text-[13px] text-sub max-w-[240px] leading-relaxed">{message}</p>
    </div>
  );
}
