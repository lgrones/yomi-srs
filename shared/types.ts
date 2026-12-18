import type { StageGroup } from "./srs.ts";

export type SubjectKind = "vocab" | "kanji";

/** A run of text, optionally with furigana, optionally the highlighted word in a sentence. */
export interface Segment {
  text: string;
  ruby?: string;
  highlight?: boolean;
}

export interface Sense {
  partsOfSpeech: string[];
  glosses: string[];
}

export interface VocabDetails {
  furigana: Segment[];
  sentence: Segment[];
  sentenceFurigana: Segment[];
  senses: Sense[];
  /** Kanji in this word that have their own item (kanji WaniKani doesn't teach). */
  lockedBy: string[];
}

export interface KanjiDetails {
  onyomi: string[];
  kunyomi: string[];
  strokes: number | null;
  usedIn: string[];
}

export interface WaniKaniEntry {
  type: "kanji" | "vocabulary" | "kana_vocabulary";
  characters: string;
  level: number;
  url: string;
  /** Primary meaning first. */
  meanings: string[];
  readings: { reading: string; primary: boolean; type?: "onyomi" | "kunyomi" | "nanori" }[];
  /** Names of the radicals a kanji is built from, as the mnemonics call them. */
  radicals: string[];
  /** In WaniKani's markup: <radical>, <kanji>, <vocabulary>, <reading>, <meaning>, <ja>. */
  meaningMnemonic: string;
  meaningHint: string | null;
  readingMnemonic: string | null;
  readingHint: string | null;
}

/** What WaniKani teaches about a word: the word itself if it has it, and each of its kanji it has. */
export interface WaniKaniInfo {
  vocab: WaniKaniEntry | null;
  kanji: WaniKaniEntry[];
}

export interface WaniKaniStatus {
  at: number | null;
  error: string | null;
  subjects: number;
}

export interface Subject {
  id: number;
  kind: SubjectKind;
  characters: string;
  /** Every accepted meaning; the first is shown as the main one. */
  meanings: string[];
  /** Every accepted reading in hiragana. Empty for kana-only words: those get no reading question. */
  readings: string[];
  synonyms: string[];
  stage: number;
  vocab?: VocabDetails;
  kanji?: KanjiDetails;
  wanikani?: WaniKaniInfo;
}

export interface SyncStatus {
  at: number | null;
  error: string | null;
  notes: number;
  /** Notes left out because WaniKani teaches the same word. */
  onWaniKani?: number;
}

export interface Summary {
  lessons: number;
  reviews: number;
  locked: number;
  stages: Record<StageGroup, number>;
  /** Reviews coming up in the next 24 hours, one entry per hour that has any. */
  forecast: { at: number; count: number }[];
  nextReviewAt: number | null;
  sync: SyncStatus;
  /** Null when there is no WaniKani token. */
  wanikani: WaniKaniStatus | null;
}

export interface ReviewResult {
  stage: number;
  previousStage: number;
  nextReviewAt: number | null;
}
