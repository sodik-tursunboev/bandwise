const TIPS = [
  { emoji: '📖', text: "In Reading, always read the questions before the passage — you'll know exactly what to hunt for." },
  { emoji: '🎧', text: 'In Listening, use the pause before each section to read ahead — predicting answers saves crucial seconds.' },
  { emoji: '✍️', text: "For Writing Task 2, spend 5 minutes planning before you write. A clear structure beats a rushed, unplanned essay every time." },
  { emoji: '🎤', text: "In Speaking Part 2, don't panic if you run out of points — add a personal example or feeling to fill the time naturally." },
  { emoji: '💡', text: 'Swap "very good" for words like "exceptional", "remarkable", or "outstanding" — small upgrades add up fast.' },
  { emoji: '⏱️', text: 'In Reading, never spend more than 20 minutes per passage. If stuck, guess and move on — every question is worth the same.' },
  { emoji: '🔗', text: 'Linking words like "however", "consequently", and "in contrast" boost your Coherence score — use a different one each paragraph.' },
  { emoji: '🗣️', text: "Practice speaking OUT LOUD, not just in your head — silent practice doesn't build real fluency." },
  { emoji: '📝', text: 'For Writing, always paraphrase the question in your introduction — copying it word-for-word can cost you Task Achievement marks.' },
  { emoji: '🎯', text: 'In Listening, watch out for distractors — speakers often correct themselves ("actually, make that Thursday"). Listen to the end!' },
  { emoji: '🌟', text: "Band 9 isn't about big words everywhere — it's about the RIGHT word in the right place, used naturally." },
  { emoji: '📚', text: 'Read something in English every day, even just a short article — passive exposure builds your instinct for natural phrasing.' },
  { emoji: '🧩', text: "In Reading's True/False/Not Given questions, remember: 'Not Given' means the info truly isn't there — don't assume." },
  { emoji: '💬', text: 'In Speaking, it\'s okay to pause and think — a thoughtful short pause sounds far better than filling silence with "um, um, um".' },
  { emoji: '✨', text: "Grammar mistakes under pressure are normal — examiners care more about RANGE (trying complex structures) than perfection." },
  { emoji: '🕐', text: 'Practice under real time pressure at least once a week — timing anxiety is often the real enemy, not the English itself.' },
  { emoji: '🎨', text: "For Task 1 (Academic), spend time identifying the overall TREND before describing every single data point." },
  { emoji: '🤝', text: 'In Speaking Part 3, it\'s fine to say "That\'s an interesting question, let me think..." — buying a second to organize your answer.' },
  { emoji: '📐', text: 'A well-organized essay with clear paragraphs (Intro, Body 1, Body 2, Conclusion) instantly signals strong Coherence.' },
  { emoji: '🔍', text: 'Review your own mistakes weekly — noticing your OWN patterns is more powerful than any generic tip (even this one!).' },
];

/** Same tip all day, changes automatically at midnight — zero API cost. */
export function getDailyTip() {
  const dayIndex = Math.floor(Date.now() / 86400000);
  return TIPS[dayIndex % TIPS.length];
}
