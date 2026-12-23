const TIERS = [
  {
    min: 1,
    band: '8.5–9',
    tips: [
      'Outstanding! Try pushing your vocabulary even further with topic-specific idioms.',
      'Brilliant work! At this level, focus on nuance — synonyms that carry subtle shades of meaning.',
    ],
  },
  {
    min: 0.75,
    band: '7–7.5',
    tips: [
      'Great result! Review the question you missed carefully — small detail traps are common at this level.',
      'Strong performance! Practice skimming for specific details a bit faster next time.',
    ],
  },
  {
    min: 0.5,
    band: '6–6.5',
    tips: [
      'Solid effort! Try reading/listening for the overall gist first, then hunt for specific answers.',
      'Good progress! Watch out for distractor options that sound similar to the correct answer.',
    ],
  },
  {
    min: 0,
    band: '4.5–5.5',
    tips: [
      "Keep practicing! Try this one again after a short break — it really helps with retention.",
      'Every attempt builds your skill! Focus on picking out keywords in the questions before you start.',
    ],
  },
];

export function estimateBand(score, total) {
  const pct = total > 0 ? score / total : 0;
  const tier = TIERS.find((t) => pct >= t.min) || TIERS[TIERS.length - 1];
  const tip = tier.tips[Math.floor(Math.random() * tier.tips.length)];
  return { band: tier.band, tip };
}
