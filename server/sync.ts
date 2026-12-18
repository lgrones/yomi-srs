import { toHiragana } from "wanakana";
import type { KanjiDetails, SyncStatus, VocabDetails } from "../shared/types.ts";
import { fetchDeckNotes, type AnkiNote } from "./anki.ts";
import { transaction, writeMeta, type Db } from "./db.ts";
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
  const vocab = notes.map((note) => toVocab(note, isTaught)).filter((item): item is VocabItem => item !== null);

  // A kanji item is ordered with the first word that needs it.
  const kanjiAddedAt = new Map<string, number>();
  for (const item of vocab) {
    for (const char of item.details.lockedBy) {
      kanjiAddedAt.set(char, Math.min(kanjiAddedAt.get(char) ?? Infinity, item.noteId));
    }
  }

  const upsert = db.prepare(
    `INSERT INTO subject (key, kind, characters, meanings, readings, details, added_at, removed)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0)
     ON CONFLICT(key) DO UPDATE SET characters = excluded.characters, meanings = excluded.meanings,
       readings = excluded.readings, details = excluded.details, added_at = excluded.added_at, removed = 0
     RETURNING id`,
  );
  const depend = db.prepare("INSERT OR IGNORE INTO dependency (subject_id, requires_id) VALUES (?, ?)");

  transaction(db, () => {
    db.exec("UPDATE subject SET removed = 1; DELETE FROM dependency;");

    const kanjiIds = new Map<string, number>();
    for (const [char, addedAt] of kanjiAddedAt) {
      const facts = kanjiFacts(char)!;
      const details: Omit<KanjiDetails, "usedIn"> = { onyomi: facts.onyomi, kunyomi: facts.kunyomi, strokes: facts.strokes };
      const row = upsert.get(`kanji:${char}`, "kanji", char, JSON.stringify(facts.meanings), JSON.stringify(facts.readings), JSON.stringify(details), addedAt) as { id: number };
      kanjiIds.set(char, row.id);
    }

    for (const item of vocab) {
      const row = upsert.get(
        `note:${item.noteId}`,
        "vocab",
        item.expression,
        JSON.stringify(item.meanings),
        JSON.stringify(item.readings),
        JSON.stringify(item.details),
        item.noteId,
      ) as { id: number };
      for (const char of item.details.lockedBy) depend.run(row.id, kanjiIds.get(char)!);
    }

    unlockReady(db, now);
  });

  const status: SyncStatus = { at: now, error: null, notes: vocab.length };
  writeMeta(db, "sync", status);
  return status;
}
