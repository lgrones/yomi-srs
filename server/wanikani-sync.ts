import type { WaniKaniEntry, WaniKaniInfo, WaniKaniStatus } from "../shared/types.ts";
import { readMeta, transaction, writeMeta, type Db } from "./db.ts";
import { kanjiIn } from "./kanji.ts";
import { fetchMaxLevel, fetchSubjects, readToken, type WkSubject } from "./wanikani.ts";

const REFRESH_EVERY = 24 * 3_600_000;

interface WkMeta extends WaniKaniStatus {
  /** data_updated_at of the last fetch: the next one asks only for what changed since. */
  updatedAt: string | null;
  maxLevel: number;
}

let inFlight: Promise<WaniKaniStatus | null> | null = null;

/**
 * Caches WaniKani's subjects locally, at most once a day as the API asks.
 * Does nothing without data/wanikani.token. Failures are recorded, never thrown.
 */
export function syncWaniKani(db: Db, now: number): Promise<WaniKaniStatus | null> {
  inFlight ??= refresh(db, now).finally(() => (inFlight = null));
  return inFlight;
}

async function refresh(db: Db, now: number): Promise<WaniKaniStatus | null> {
  const token = readToken();
  if (!token) return null;

  const previous = readMeta<WkMeta>(db, "wanikani");
  if (previous && !previous.error && previous.at && now - previous.at < REFRESH_EVERY) return previous;

  try {
    const maxLevel = await fetchMaxLevel(token);
    const { subjects, updatedAt } = await fetchSubjects(token, previous?.error ? null : (previous?.updatedAt ?? null));

    const upsert = db.prepare(
      `INSERT INTO wk_subject (id, type, characters, level, data) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET type = excluded.type, characters = excluded.characters,
         level = excluded.level, data = excluded.data`,
    );
    const remove = db.prepare("DELETE FROM wk_subject WHERE id = ?");
    transaction(db, () => {
      for (const subject of subjects) {
        if (subject.data.hidden_at) remove.run(subject.id);
        else upsert.run(subject.id, subject.object, subject.data.characters, subject.data.level, JSON.stringify(subject.data));
      }
    });

    const count = (db.prepare("SELECT COUNT(*) AS n FROM wk_subject").get() as { n: number }).n;
    const status: WkMeta = { at: now, error: null, subjects: count, updatedAt: updatedAt ?? previous?.updatedAt ?? null, maxLevel };
    writeMeta(db, "wanikani", status);
    return status;
  } catch (error) {
    const status: WkMeta = {
      at: now,
      error: (error as Error).message,
      subjects: previous?.subjects ?? 0,
      updatedAt: previous?.updatedAt ?? null,
      maxLevel: previous?.maxLevel ?? 3,
    };
    writeMeta(db, "wanikani", status);
    return status;
  }
}

export function wanikaniStatus(db: Db): WaniKaniStatus | null {
  if (!readToken()) return null;
  return readMeta<WkMeta>(db, "wanikani") ?? { at: null, error: null, subjects: 0 };
}

type WkRow = { id: number; type: WaniKaniEntry["type"]; data: string };

function toEntry(db: Db, row: WkRow): WaniKaniEntry {
  const data = JSON.parse(row.data) as WkSubject["data"];
  const radicalIds = row.type === "kanji" ? (data.component_subject_ids ?? []) : [];
  const radicals = radicalIds.flatMap((id) => {
    const radical = db.prepare("SELECT data FROM wk_subject WHERE id = ? AND type = 'radical'").get(id) as
      | { data: string }
      | undefined;
    const name = radical && (JSON.parse(radical.data) as WkSubject["data"]).meanings.find((m) => m.primary)?.meaning;
    return name ? [name] : [];
  });

  return {
    type: row.type,
    characters: data.characters ?? "",
    level: data.level,
    url: data.document_url,
    meanings: [...data.meanings].sort((a, b) => Number(b.primary) - Number(a.primary)).map((m) => m.meaning),
    readings: (data.readings ?? []).map(({ reading, primary, type }) => ({ reading, primary, type })),
    radicals,
    meaningMnemonic: data.meaning_mnemonic,
    meaningHint: data.meaning_hint ?? null,
    readingMnemonic: data.reading_mnemonic ?? null,
    readingHint: data.reading_hint ?? null,
  };
}

/** WaniKani's entries for a word and for each of its kanji, within the levels the account may see. */
export function wanikaniFor(db: Db, characters: string): WaniKaniInfo | undefined {
  const meta = readMeta<WkMeta>(db, "wanikani");
  if (!meta || meta.subjects === 0) return undefined;

  const find = (chars: string, types: string) =>
    db
      .prepare(`SELECT id, type, data FROM wk_subject WHERE characters = ? AND type IN (${types}) AND level <= ? LIMIT 1`)
      .get(chars, meta.maxLevel) as WkRow | undefined;

  const vocab = find(characters, "'vocabulary', 'kana_vocabulary'");
  const kanji = kanjiIn(characters).flatMap((char) => {
    const row = find(char, "'kanji'");
    return row ? [toEntry(db, row)] : [];
  });

  if (!vocab && kanji.length === 0) return undefined;
  return { vocab: vocab ? toEntry(db, vocab) : null, kanji };
}
