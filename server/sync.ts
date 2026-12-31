import { toHiragana } from "wanakana";
import type { KanjiDetails, SyncStatus, VocabDetails } from "../shared/types.ts";
import { bestRank, kanjiUsefulness, wordUsefulness } from "../shared/usefulness.ts";
import { fetchDeckNotes, type AnkiNote } from "./anki.ts";
import { transaction, writeMeta, type Db } from "./db.ts";
import { frequencyRank } from "./frequency.ts";
import { parseGlossary, stripHtml, toSegments } from "./glossary.ts";
import { kanjiFacts, kanjiIn, taughtByWaniKani } from "./kanji.ts";
import { unlockReady } from "./store.ts";

interface VocabItem {
  noteId: number;
  expression: string;
  meanings: string[];
  readings: string[];
  details: VocabDetails;
}

const field = (note: AnkiNote, name: string) => note.fields[name]?.value ?? "";

type IsTaught = (char: string) => boolean;

/** The live WaniKani kanji list when it's cached, else the static one in data/kanji.json. */
function waniKaniTeaches(db: Db): IsTaught {
  const rows = db.prepare("SELECT characters FROM wk_subject WHERE type = 'kanji'").all() as { characters: string }[];
  if (rows.length === 0) return taughtByWaniKani;
  const kanji = new Set(rows.map((row) => row.characters));
  return (char) => kanji.has(char);
}

/**
 * Words WaniKani teaches itself: same spelling and a shared reading. Spelling alone isn't enough:
 * 額 read ひたい is not WaniKani's 額 (がく). Kana-only words match on spelling.
 */
function waniKaniWords(db: Db): (item: VocabItem) => boolean {
  const readings = new Map<string, Set<string>>();
  const rows = db
    .prepare("SELECT characters, type, data FROM wk_subject WHERE type IN ('vocabulary', 'kana_vocabulary')")
    .all() as { characters: string; type: string; data: string }[];
  for (const row of rows) {
    const known = readings.get(row.characters) ?? new Set<string>();
    const data = JSON.parse(row.data) as { readings?: { reading: string }[] };
    for (const { reading } of data.readings ?? []) known.add(toHiragana(reading));
    if (row.type === "kana_vocabulary") known.add(toHiragana(row.characters));
    readings.set(row.characters, known);
  }

  return (item) => {
    const known = readings.get(item.expression);
    if (!known) return false;
    if (item.readings.length === 0) return true;
    return item.readings.some((reading) => known.has(reading));
  };
}

function toVocab(note: AnkiNote, isTaught: IsTaught): VocabItem | null {
  const expression = stripHtml(field(note, "Expression"));
  if (!expression) return null;

  const { senses, readings: formReadings } = parseGlossary(field(note, "Glossary"), expression);
  const meanings = [...new Set(senses.flatMap((sense) => sense.glosses))];
  const reading = stripHtml(field(note, "ExpressionReading"));
  const hasKanji = kanjiIn(expression).length > 0;

  return {
    noteId: note.noteId,
    expression,
    meanings: meanings.length > 0 ? meanings : [stripHtml(field(note, "MainDefinition"))].filter(Boolean),
    readings: hasKanji ? [...new Set([reading, ...formReadings].filter(Boolean).map((r) => toHiragana(r)))] : [],
    details: {
      furigana: toSegments(field(note, "ExpressionFurigana") || expression),
      sentence: toSegments(field(note, "Sentence")),
      sentenceFurigana: toSegments(field(note, "SentenceFurigana")),
      senses,
      lockedBy: kanjiIn(expression).filter((char) => !isTaught(char) && kanjiFacts(char)),
    },
  };
}

/**
 * Pulls every note of the deck from Anki and mirrors it into subjects. Anki is only read, never written.
 * Progress survives: subjects are matched by Anki note id (vocab) or character (kanji).
 */
export async function syncFromAnki(db: Db, deck: string, now: number): Promise<SyncStatus> {
  let notes: AnkiNote[];
  try {
    notes = await fetchDeckNotes(deck);
  } catch (error) {
    const status: SyncStatus = { at: now, error: (error as Error).message, notes: 0 };
    writeMeta(db, "sync", status);
    return status;
  }

  const isTaught = waniKaniTeaches(db);
  const onWaniKani = waniKaniWords(db);
  const all = notes.map((note) => toVocab(note, isTaught)).filter((item): item is VocabItem => item !== null);
  // Words WaniKani teaches stay out: you learn them there. They come back if they ever leave WaniKani.
  const vocab = all.filter((item) => !onWaniKani(item));

  const ranks = new Map(vocab.map((item) => [item.noteId, frequencyRank(item.expression, item.readings)]));

  const wordsByKanji = new Map<string, VocabItem[]>();
  for (const item of vocab) {
    for (const char of item.details.lockedBy) wordsByKanji.set(char, [...(wordsByKanji.get(char) ?? []), item]);
  }

  const upsert = db.prepare(
    `INSERT INTO subject (key, kind, characters, meanings, readings, details, added_at, usefulness, rank, removed)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
     ON CONFLICT(key) DO UPDATE SET characters = excluded.characters, meanings = excluded.meanings,
       readings = excluded.readings, details = excluded.details, added_at = excluded.added_at,
       usefulness = excluded.usefulness, rank = excluded.rank, removed = 0
     RETURNING id`,
  );
  const depend = db.prepare("INSERT OR IGNORE INTO dependency (subject_id, requires_id) VALUES (?, ?)");

  transaction(db, () => {
    db.exec("UPDATE subject SET removed = 1; DELETE FROM dependency;");

    const kanjiIds = new Map<string, number>();
    for (const [char, words] of wordsByKanji) {
      const facts = kanjiFacts(char)!;
      const details: Omit<KanjiDetails, "usedIn"> = { onyomi: facts.onyomi, kunyomi: facts.kunyomi, strokes: facts.strokes };
      const wordRanks = words.map((word) => ranks.get(word.noteId) ?? null);
      const row = upsert.get(
        `kanji:${char}`,
        "kanji",
        char,
        JSON.stringify(facts.meanings),
        JSON.stringify(facts.readings),
        JSON.stringify(details),
        Math.min(...words.map((word) => word.noteId)),
        kanjiUsefulness(wordRanks),
        bestRank(wordRanks),
      ) as { id: number };
      kanjiIds.set(char, row.id);
    }

    for (const item of vocab) {
      const rank = ranks.get(item.noteId) ?? null;
      const row = upsert.get(
        `note:${item.noteId}`,
        "vocab",
        item.expression,
        JSON.stringify(item.meanings),
        JSON.stringify(item.readings),
        JSON.stringify(item.details),
        item.noteId,
        wordUsefulness(rank),
        rank,
      ) as { id: number };
      for (const char of item.details.lockedBy) depend.run(row.id, kanjiIds.get(char)!);
    }

    unlockReady(db, now);
  });

  const status: SyncStatus = { at: now, error: null, notes: all.length, onWaniKani: all.length - vocab.length };
  writeMeta(db, "sync", status);
  return status;
}
