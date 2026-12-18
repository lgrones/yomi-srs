import { toHiragana, toKana } from "wanakana";

/** `close` counts as correct (a typo within tolerance); `invalid` means "wrong kind of answer, try again". */
export type Verdict = "correct" | "close" | "wrong" | "invalid";

const JAPANESE = /[぀-ヿ㐀-鿿々]/;
const LEADING_WORD = /^(to|a|an|the) /;

function normalizeMeaning(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(LEADING_WORD, "")
    .replace(/ /g, "");
}

/** "to make up (a story)" accepts both "make up a story" and "make up". */
function meaningVariants(gloss: string): string[] {
  const withoutParens = gloss.replace(/\([^)]*\)/g, " ");
  return [...new Set([normalizeMeaning(gloss), normalizeMeaning(withoutParens)])].filter(Boolean);
}

/** WaniKani's typo tolerance, by length of the accepted answer. */
export function typoTolerance(length: number): number {
  if (length <= 3) return 0;
  if (length <= 5) return 1;
  if (length <= 7) return 2;
  return 2 + Math.floor(length / 7);
}

export function checkMeaning(input: string, accepted: string[]): Verdict {
  if (JAPANESE.test(input)) return "invalid";
  const given = normalizeMeaning(input);
  if (!given) return "invalid";

  let close = false;
  for (const answer of accepted.flatMap(meaningVariants)) {
    if (answer === given) return "correct";
    if (levenshtein(answer, given) <= typoTolerance(answer.length)) close = true;
  }
  return close ? "close" : "wrong";
}

export function normalizeReading(text: string): string {
  return toHiragana(toKana(text.trim())).replace(/[\s・.\-]/g, "");
}

export function checkReading(input: string, accepted: string[]): Verdict {
  const given = normalizeReading(input);
  if (!given || /[a-z]/i.test(given)) return "invalid";
  return accepted.some((reading) => normalizeReading(reading) === given) ? "correct" : "wrong";
}

function levenshtein(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      const substitution = previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1);
      current.push(Math.min(previous[j] + 1, current[j - 1] + 1, substitution));
    }
    previous = current;
  }
  return previous[b.length];
}
