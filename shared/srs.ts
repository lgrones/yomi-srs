const HOUR = 3_600_000;

export const LESSON = 0;
export const GURU = 5;
export const BURNED = 9;

/** Hours until the next review once an item reaches a stage (index = stage). WaniKani's table. */
export const INTERVAL_HOURS = [0, 4, 8, 23, 47, 167, 335, 719, 2879];

export const STAGE_NAMES = [
  "Lesson",
  "Apprentice I",
  "Apprentice II",
  "Apprentice III",
  "Apprentice IV",
  "Guru I",
  "Guru II",
  "Master",
  "Enlightened",
  "Burned",
];

export type StageGroup = "apprentice" | "guru" | "master" | "enlightened" | "burned";

export const STAGE_GROUPS: StageGroup[] = ["apprentice", "guru", "master", "enlightened", "burned"];

export function stageGroup(stage: number): StageGroup | null {
  if (stage <= LESSON) return null;
  if (stage <= 4) return "apprentice";
  if (stage <= 6) return "guru";
  if (stage === 7) return "master";
  if (stage === 8) return "enlightened";
  return "burned";
}

/**
 * WaniKani's rule: a clean review moves up one stage. Otherwise drop
 * ceil(wrong / 2) stages, doubled from Guru up, never below Apprentice I.
 */
export function nextStage(stage: number, wrongAnswers: number): number {
  if (wrongAnswers === 0) return Math.min(stage + 1, BURNED);
  const penalty = stage >= GURU ? 2 : 1;
  return Math.max(1, stage - Math.ceil(wrongAnswers / 2) * penalty);
}

/** When an item at `stage` comes up next, rounded down to the hour like WaniKani. Burned items never do. */
export function nextReviewAt(stage: number, now: number): number | null {
  if (stage >= BURNED) return null;
  const at = now + INTERVAL_HOURS[stage] * HOUR;
  return at - (at % HOUR);
}
