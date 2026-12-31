import type { StageGroup } from "./srs.ts";
import type { Usefulness } from "./usefulness.ts";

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

export type NoteKind = "meaning" | "reading";

/** A mnemonic in WaniKani's markup, for what WaniKani doesn't teach. */
export interface Story {
  meaning: string;
  reading: string | null;
}

export interface StoryStatus {
  /** Lessons you can do, in order, before reaching one without a story. */
  lessonsAhead: number;
  /** All waiting lessons. */
  lessons: number;
  /** Items without a story, locked ones included. */
  missing: number;
  /** The run in progress, if any. */
  writing: { total: number; saved: number } | null;
  /** Items the last run since the server started could not write. */
  failed: number;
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
  notes: Record<NoteKind, string | null>;
  story: Story | null;
  usefulness: Usefulness;
  /** Frequency rank in Japanese media, 1 being the most used. A kanji has its best word's. */
  rank: number | null;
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

export interface StageSpread {
  kanji: number;
  vocab: number;
}

export interface KanjiProgress {
  /** Kanji items: kanji in your words that WaniKani doesn't teach. */
  total: number;
  /** Of those, how many have reached Guru at least once. */
  passed: number;
  /** Words still waiting for one of them. */
  lockedWords: number;
}

export interface LessonAllowance {
  doneToday: number;
  /** Items in Apprentice I to IV. */
  apprentice: number;
  /** Lessons that may start now, before counting how many are waiting. */
  available: number;
  /** Why none may start, when none may. */
  reason: "daily" | "apprentice" | null;
}

export interface Summary {
  lessons: number;
  /** Waiting lessons per group, in the order they are taught. */
  lessonGroups: Record<Usefulness, number>;
  lessonAllowance: LessonAllowance;
  reviews: number;
  locked: number;
  spread: Record<StageGroup, StageSpread>;
  kanjiProgress: KanjiProgress;
  /** Reviews coming up in the next 7 days, one entry per hour that has any. */
  forecast: { at: number; count: number }[];
  nextReviewAt: number | null;
  sync: SyncStatus;
  /** Null when there is no WaniKani token. */
  wanikani: WaniKaniStatus | null;
}

/** Just enough of an item for a chip or a flashcard. */
export interface QuickItem {
  id: number;
  kind: SubjectKind;
  characters: string;
  meaning: string;
  reading: string | null;
}

export type PracticeSet = "recent-lessons" | "recent-mistakes" | "burned";

export interface DashboardLists {
  recentMistakes: QuickItem[];
  recentlyUnlocked: QuickItem[];
  critical: (QuickItem & { accuracy: number })[];
  recentlyBurned: QuickItem[];
  practice: Record<PracticeSet, number>;
}

export interface ItemDetails {
  subject: Subject;
  /** Waiting for a kanji item to reach Guru. */
  locked: boolean;
  nextReviewAt: number | null;
}

export interface ReviewResult {
  stage: number;
  previousStage: number;
  nextReviewAt: number | null;
}
