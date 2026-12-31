import { BURNED, GURU, STAGE_GROUPS, lessonAllowance, nextReviewAt, nextStage, stageGroup, type StageGroup } from "../shared/srs.ts";
import { USEFULNESS_GROUPS, type Usefulness } from "../shared/usefulness.ts";
import type { KanjiDetails, LessonAllowance, NoteKind, ReviewResult, StageSpread, Story, Subject, Summary, SyncStatus, VocabDetails } from "../shared/types.ts";
import { readMeta, transaction, type Db } from "./db.ts";
import { wanikaniFor, wanikaniStatus } from "./wanikani-sync.ts";

export interface SubjectRow {
  id: number;
  kind: "vocab" | "kanji";
  characters: string;
  meanings: string;
  readings: string;
  details: string;
  usefulness: Usefulness;
  rank: number | null;
  stage: number;
}

export const SUBJECT_COLUMNS = "s.id, s.kind, s.characters, s.meanings, s.readings, s.details, s.usefulness, s.rank, a.stage";

export function toSubject(db: Db, row: SubjectRow): Subject {
  const synonyms = db.prepare("SELECT text FROM synonym WHERE subject_id = ?").all(row.id) as { text: string }[];
  const notes = db.prepare("SELECT kind, text FROM note WHERE subject_id = ?").all(row.id) as { kind: NoteKind; text: string }[];
  const story = db.prepare("SELECT meaning, reading FROM story WHERE subject_id = ?").get(row.id) as Story | undefined;
  const subject: Subject = {
    id: row.id,
    kind: row.kind,
    characters: row.characters,
    meanings: JSON.parse(row.meanings),
    readings: JSON.parse(row.readings),
    synonyms: synonyms.map((s) => s.text),
    notes: {
      meaning: notes.find((n) => n.kind === "meaning")?.text ?? null,
      reading: notes.find((n) => n.kind === "reading")?.text ?? null,
    },
    story: story ?? null,
    usefulness: row.usefulness,
    rank: row.rank,
    stage: row.stage,
  };

  if (row.kind === "vocab") {
    subject.vocab = JSON.parse(row.details) as VocabDetails;
    subject.wanikani = wanikaniFor(db, row.characters);
  } else {
    const usedIn = db
      .prepare(
        `SELECT v.characters FROM dependency d JOIN subject v ON v.id = d.subject_id
         WHERE d.requires_id = ? AND v.removed = 0 ORDER BY v.added_at`,
      )
      .all(row.id) as { characters: string }[];
    subject.kanji = { ...(JSON.parse(row.details) as Omit<KanjiDetails, "usedIn">), usedIn: usedIn.map((u) => u.characters) };
  }
  return subject;
}

/** Gives every subject whose required kanji have all reached Guru a place in the lesson queue. */
export function unlockReady(db: Db, now: number): void {
  db.prepare(
    `INSERT INTO assignment (subject_id, stage, unlocked_at)
     SELECT s.id, 0, ? FROM subject s
     WHERE s.removed = 0
       AND NOT EXISTS (SELECT 1 FROM assignment a WHERE a.subject_id = s.id)
       AND NOT EXISTS (
         SELECT 1 FROM dependency d LEFT JOIN assignment a ON a.subject_id = d.requires_id
         WHERE d.subject_id = s.id AND a.passed_at IS NULL)`,
  ).run(now);
}

/** Lessons started since local midnight and items in Apprentice decide how many more may start. */
export function currentLessonAllowance(db: Db, now: number): LessonAllowance {
  const midnight = new Date(now).setHours(0, 0, 0, 0);
  const live = "FROM assignment a JOIN subject s ON s.id = a.subject_id WHERE s.removed = 0";
  const count = (where: string, ...params: number[]) =>
    (db.prepare(`SELECT COUNT(*) AS n ${live} AND ${where}`).get(...params) as { n: number }).n;
  return lessonAllowance(count("a.started_at >= ?", midnight), count("a.stage BETWEEN 1 AND 4"));
}

/** Most useful group first, then oldest Anki notes. One-off kanji go by how common their word is. */
const GROUP_ORDER = `CASE s.usefulness ${USEFULNESS_GROUPS.map((group, i) => `WHEN '${group}' THEN ${i}`).join(" ")} END`;
export const LESSON_ORDER = `${GROUP_ORDER}, CASE WHEN s.usefulness = 'one-off' THEN COALESCE(s.rank, 1e9) END, s.added_at, s.kind = 'vocab', s.id`;

/** The next lessons, never more than the allowance lets start. */
export function lessonQueue(db: Db, limit: number, now: number): { subjects: Subject[]; allowance: LessonAllowance } {
  const allowance = currentLessonAllowance(db, now);
  const rows = db
    .prepare(
      `SELECT ${SUBJECT_COLUMNS} FROM subject s JOIN assignment a ON a.subject_id = s.id
       WHERE s.removed = 0 AND a.stage = 0
       ORDER BY ${LESSON_ORDER}
       LIMIT ?`,
    )
    .all(Math.min(limit, allowance.available)) as unknown as SubjectRow[];
  return { subjects: rows.map((row) => toSubject(db, row)), allowance };
}

export function completeLessons(db: Db, ids: number[], now: number): void {
  const start = db.prepare("UPDATE assignment SET stage = 1, started_at = ?, available_at = ? WHERE subject_id = ? AND stage = 0");
  transaction(db, () => ids.forEach((id) => start.run(now, nextReviewAt(1, now), id)));
}

export function dueReviews(db: Db, now: number): Subject[] {
  const rows = db
    .prepare(
      `SELECT ${SUBJECT_COLUMNS} FROM subject s JOIN assignment a ON a.subject_id = s.id
       WHERE s.removed = 0 AND a.stage BETWEEN 1 AND 8 AND a.available_at <= ?`,
    )
    .all(now) as unknown as SubjectRow[];
  return rows.map((row) => toSubject(db, row));
}

/** Returns null when the subject isn't due, so a double submit can't move it twice. */
export function recordReview(
  db: Db,
  subjectId: number,
  wrong: { meaning: number; reading: number },
  now: number,
): ReviewResult | null {
  return transaction(db, () => {
    const assignment = db
      .prepare("SELECT stage, available_at FROM assignment WHERE subject_id = ?")
      .get(subjectId) as { stage: number; available_at: number | null } | undefined;
    if (!assignment || assignment.stage < 1 || assignment.stage >= BURNED || (assignment.available_at ?? Infinity) > now) {
      return null;
    }

    const stage = nextStage(assignment.stage, wrong.meaning + wrong.reading);
    const availableAt = nextReviewAt(stage, now);
    db.prepare(
      `UPDATE assignment SET stage = ?, available_at = ?,
         passed_at = COALESCE(passed_at, CASE WHEN ? >= ? THEN ? END),
         burned_at = CASE WHEN ? >= ? THEN ? END
       WHERE subject_id = ?`,
    ).run(stage, availableAt, stage, GURU, now, stage, BURNED, now, subjectId);
    db.prepare(
      `INSERT INTO review (subject_id, reviewed_at, start_stage, end_stage, meaning_wrong, reading_wrong)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(subjectId, now, assignment.stage, stage, wrong.meaning, wrong.reading);
    unlockReady(db, now);

    return { stage, previousStage: assignment.stage, nextReviewAt: availableAt };
  });
}

/** An empty note deletes it. */
export function saveNote(db: Db, subjectId: number, kind: NoteKind, text: string, now: number): void {
  const trimmed = text.trim();
  if (!trimmed) {
    db.prepare("DELETE FROM note WHERE subject_id = ? AND kind = ?").run(subjectId, kind);
    return;
  }
  db.prepare(
    `INSERT INTO note (subject_id, kind, text, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(subject_id, kind) DO UPDATE SET text = excluded.text, updated_at = excluded.updated_at`,
  ).run(subjectId, kind, trimmed, now);
}

export function addSynonym(db: Db, subjectId: number, text: string): void {
  db.prepare("INSERT OR IGNORE INTO synonym (subject_id, text) VALUES (?, ?)").run(subjectId, text.trim());
}

export function summary(db: Db, now: number): Summary {
  const count = (sql: string, ...params: number[]) => (db.prepare(sql).get(...params) as { n: number }).n;
  const live = "FROM assignment a JOIN subject s ON s.id = a.subject_id WHERE s.removed = 0";

  const spread = Object.fromEntries(STAGE_GROUPS.map((group) => [group, { kanji: 0, vocab: 0 }])) as Record<
    StageGroup,
    StageSpread
  >;
  const byStage = db.prepare(`SELECT a.stage, s.kind, COUNT(*) AS n ${live} AND a.stage > 0 GROUP BY a.stage, s.kind`).all() as {
    stage: number;
    kind: "kanji" | "vocab";
    n: number;
  }[];
  for (const row of byStage) {
    const group = stageGroup(row.stage);
    if (group) spread[group][row.kind] += row.n;
  }

  const lessonGroups = Object.fromEntries(USEFULNESS_GROUPS.map((group) => [group, 0])) as Record<Usefulness, number>;
  const byGroup = db.prepare(`SELECT s.usefulness, COUNT(*) AS n ${live} AND a.stage = 0 GROUP BY s.usefulness`).all() as {
    usefulness: Usefulness;
    n: number;
  }[];
  for (const row of byGroup) lessonGroups[row.usefulness] = row.n;

  const locked = count(
    "SELECT COUNT(*) AS n FROM subject s WHERE s.removed = 0 AND NOT EXISTS (SELECT 1 FROM assignment a WHERE a.subject_id = s.id)",
  );

  const forecast = db
    .prepare(
      `SELECT a.available_at AS at, COUNT(*) AS count ${live} AND a.stage BETWEEN 1 AND 8
       AND a.available_at > ? AND a.available_at <= ? GROUP BY a.available_at ORDER BY a.available_at`,
    )
    .all(now, now + 7 * 24 * 3_600_000) as { at: number; count: number }[];

  const next = db
    .prepare(`SELECT MIN(a.available_at) AS at ${live} AND a.stage BETWEEN 1 AND 8 AND a.available_at > ?`)
    .get(now) as { at: number | null };

  return {
    lessons: count(`SELECT COUNT(*) AS n ${live} AND a.stage = 0`),
    lessonGroups,
    lessonAllowance: currentLessonAllowance(db, now),
    reviews: count(`SELECT COUNT(*) AS n ${live} AND a.stage BETWEEN 1 AND 8 AND a.available_at <= ?`, now),
    locked,
    spread,
    kanjiProgress: {
      total: count("SELECT COUNT(*) AS n FROM subject WHERE removed = 0 AND kind = 'kanji'"),
      passed: count(`SELECT COUNT(*) AS n ${live} AND s.kind = 'kanji' AND a.passed_at IS NOT NULL`),
      lockedWords: locked,
    },
    forecast,
    nextReviewAt: next.at,
    sync: readMeta<SyncStatus>(db, "sync") ?? { at: null, error: null, notes: 0 },
    wanikani: wanikaniStatus(db),
  };
}
