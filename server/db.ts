import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

const DEFAULT_PATH = fileURLToPath(new URL("../data/yomi-srs.db", import.meta.url));

export type Db = DatabaseSync;

export function openDb(path = process.env.YOMI_SRS_DB ?? DEFAULT_PATH): Db {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;                      -- pnpm stories writes while the server runs

    CREATE TABLE IF NOT EXISTS subject (
      id          INTEGER PRIMARY KEY,
      key         TEXT NOT NULL UNIQUE,              -- 'note:<anki note id>' or 'kanji:<char>'
      kind        TEXT NOT NULL CHECK (kind IN ('vocab', 'kanji')),
      characters  TEXT NOT NULL,
      meanings    TEXT NOT NULL,                     -- JSON string[]
      readings    TEXT NOT NULL,                     -- JSON string[]
      details     TEXT NOT NULL,                     -- JSON VocabDetails | KanjiDetails (without usedIn)
      added_at    INTEGER NOT NULL,                  -- lesson order
      removed     INTEGER NOT NULL DEFAULT 0,        -- gone from Anki; progress kept in case it comes back
      usefulness  TEXT NOT NULL DEFAULT 'uncommon',  -- Usefulness: the lesson group
      rank        INTEGER                            -- frequency rank, lower is more frequent; NULL when unlisted
    );

    -- subject_id stays locked until requires_id has reached Guru once.
    CREATE TABLE IF NOT EXISTS dependency (
      subject_id  INTEGER NOT NULL REFERENCES subject(id),
      requires_id INTEGER NOT NULL REFERENCES subject(id),
      PRIMARY KEY (subject_id, requires_id)
    );

    CREATE TABLE IF NOT EXISTS assignment (
      subject_id   INTEGER PRIMARY KEY REFERENCES subject(id),
      stage        INTEGER NOT NULL,                 -- 0 = waiting in lessons, 1-8 = in reviews, 9 = burned
      unlocked_at  INTEGER NOT NULL,
      started_at   INTEGER,
      passed_at    INTEGER,
      burned_at    INTEGER,
      available_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS review (
      id            INTEGER PRIMARY KEY,
      subject_id    INTEGER NOT NULL REFERENCES subject(id),
      reviewed_at   INTEGER NOT NULL,
      start_stage   INTEGER NOT NULL,
      end_stage     INTEGER NOT NULL,
      meaning_wrong INTEGER NOT NULL,
      reading_wrong INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS synonym (
      subject_id INTEGER NOT NULL REFERENCES subject(id),
      text       TEXT NOT NULL,
      PRIMARY KEY (subject_id, text)
    );

    -- Your own notes on an item, like WaniKani's meaning and reading notes.
    CREATE TABLE IF NOT EXISTS note (
      subject_id INTEGER NOT NULL REFERENCES subject(id),
      kind       TEXT NOT NULL CHECK (kind IN ('meaning', 'reading')),
      text       TEXT NOT NULL,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (subject_id, kind)
    );

    -- Mnemonic stories in WaniKani's markup, written by pnpm stories.
    CREATE TABLE IF NOT EXISTS story (
      subject_id INTEGER PRIMARY KEY REFERENCES subject(id),
      meaning    TEXT NOT NULL,
      reading    TEXT,                               -- NULL for items without a reading question
      created_at INTEGER NOT NULL
    );

    -- Cached WaniKani subjects (radicals, kanji, vocab). Their content is WaniKani's: local use only.
    CREATE TABLE IF NOT EXISTS wk_subject (
      id         INTEGER PRIMARY KEY,
      type       TEXT NOT NULL,
      characters TEXT,
      level      INTEGER NOT NULL,
      data       TEXT NOT NULL                       -- JSON WkSubject["data"]
    );
    CREATE INDEX IF NOT EXISTS wk_subject_characters ON wk_subject (characters, type);

    CREATE TABLE IF NOT EXISTS meta (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
  // Databases from before lesson groups. The next Anki sync fills these in.
  const columns = db.prepare("SELECT name FROM pragma_table_info('subject')").all() as { name: string }[];
  if (!columns.some((column) => column.name === "usefulness")) {
    db.exec("ALTER TABLE subject ADD COLUMN usefulness TEXT NOT NULL DEFAULT 'uncommon'; ALTER TABLE subject ADD COLUMN rank INTEGER;");
  }
  return db;
}

export function transaction<T>(db: Db, work: () => T): T {
  db.exec("BEGIN");
  try {
    const result = work();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function readMeta<T>(db: Db, key: string): T | null {
  const row = db.prepare("SELECT value FROM meta WHERE key = ?").get(key) as { value: string } | undefined;
  return row ? (JSON.parse(row.value) as T) : null;
}

export function writeMeta(db: Db, key: string, value: unknown): void {
  db.prepare("INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(
    key,
    JSON.stringify(value),
  );
}
