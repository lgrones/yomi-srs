import { readFileSync } from "node:fs";

/** One entry of data/kanji.json (KANJIDIC2 merged with WaniKani levels, from davidluzgouveia/kanji-data). */
interface KanjiEntry {
  strokes: number | null;
  meanings: string[];
  readings_on: string[];
  readings_kun: string[];
  wk_level: number | null;
}

const KANJI_FILE = new URL("../data/kanji.json", import.meta.url);

let entries: Record<string, KanjiEntry> | null = null;

function load(): Record<string, KanjiEntry> {
  entries ??= JSON.parse(readFileSync(KANJI_FILE, "utf8")) as Record<string, KanjiEntry>;
  return entries;
}

export const isKanji = (char: string) => /[㐀-鿿]/.test(char);

export function kanjiIn(text: string): string[] {
  return [...new Set([...text].filter(isKanji))];
}

/** WaniKani covers it, so you know it already and it gets no item of its own. */
export function taughtByWaniKani(char: string): boolean {
  return load()[char]?.wk_level != null;
}

export interface KanjiFacts {
  meanings: string[];
  onyomi: string[];
  kunyomi: string[];
  /** Every reading accepted as an answer: on'yomi, kun'yomi, and kun'yomi stems without okurigana. */
  readings: string[];
  strokes: number | null;
}

export function kanjiFacts(char: string): KanjiFacts | null {
  const entry = load()[char];
  if (!entry) return null;

  const clean = (reading: string) => reading.replace(/-/g, "");
  const onyomi = entry.readings_on.map(clean);
  const kunyomi = entry.readings_kun.map(clean);
  const kunyomiAnswers = kunyomi.flatMap((reading) => [reading.replace(".", ""), reading.split(".")[0]]);

  return {
    meanings: entry.meanings.map((meaning) => meaning.toLowerCase()),
    onyomi,
    kunyomi,
    readings: [...new Set([...onyomi, ...kunyomiAnswers])],
    strokes: entry.strokes,
  };
}
