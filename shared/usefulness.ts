/** Lesson groups, taught in this order. */
export const USEFULNESS_GROUPS = ["common", "uncommon", "rare", "one-off"] as const;

export type Usefulness = (typeof USEFULNESS_GROUPS)[number];

export const USEFULNESS_LABELS: Record<Usefulness, string> = {
  common: "Common words",
  uncommon: "Less common words",
  rare: "Rare words",
  "one-off": "One-off kanji",
};

/** Highest frequency rank (1 = the most used word in Japanese media) that still counts as common, or as uncommon. */
export const COMMON_RANK = 10_000;
export const UNCOMMON_RANK = 30_000;

/** Unranked words are mostly phrases and inflected forms, not obscure ones, so they sit in the middle. */
export function wordUsefulness(rank: number | null): Usefulness {
  if (rank === null) return "uncommon";
  if (rank <= COMMON_RANK) return "common";
  return rank <= UNCOMMON_RANK ? "uncommon" : "rare";
}

export function bestRank(ranks: (number | null)[]): number | null {
  const known = ranks.filter((rank) => rank !== null);
  return known.length > 0 ? Math.min(...known) : null;
}

/** A kanji is as useful as the best word it unlocks, but one that unlocks a single word waits until last. */
export function kanjiUsefulness(wordRanks: (number | null)[]): Usefulness {
  return wordRanks.length < 2 ? "one-off" : wordUsefulness(bestRank(wordRanks));
}
