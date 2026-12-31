import { existsSync, readFileSync } from "node:fs";
import { toHiragana } from "wanakana";
import { bestRank } from "../shared/usefulness.ts";

/** JPDB's frequency list, from `pnpm fetch-frequency`. Columns: term, reading, rank, rank when written in kana. */
const FREQUENCY_FILE = new URL("../data/frequency.tsv", import.meta.url);

interface Ranks {
  byReading: Map<string, number>;
  byTerm: Map<string, number>;
}

let ranks: Ranks | null = null;

function load(): Ranks | null {
  if (ranks || !existsSync(FREQUENCY_FILE)) return ranks;
  const loaded: Ranks = { byReading: new Map(), byTerm: new Map() };
  const keepBest = (map: Map<string, number>, key: string, rank: number) => map.set(key, Math.min(rank, map.get(key) ?? Infinity));
  for (const line of readFileSync(FREQUENCY_FILE, "utf8").split("\n").slice(1)) {
    const [term, reading, written, kana] = line.trimEnd().split("\t");
    if (!written) continue;
    const rank = Math.min(Number(written), Number(kana) || Infinity);
    keepBest(loaded.byReading, `${term}\t${toHiragana(reading)}`, rank);
    keepBest(loaded.byTerm, term, rank);
  }
  ranks = loaded;
  return ranks;
}

/** How often a word turns up in Japanese media, 1 being the most frequent. Null when unlisted or without the list. */
export function frequencyRank(term: string, readings: string[]): number | null {
  const list = load();
  if (!list) return null;
  const exact = bestRank(readings.map((reading) => list.byReading.get(`${term}\t${reading}`) ?? null));
  return exact ?? list.byTerm.get(term) ?? null;
}
