import type { DashboardLists, ItemDetails, PracticeSet, QuickItem } from "../shared/types.ts";
import type { Db } from "./db.ts";
import { SUBJECT_COLUMNS, toSubject, type SubjectRow } from "./store.ts";

const DAY = 24 * 3_600_000;

/** WaniKani's line: Apprentice items answered right less than this often are in critical condition. */
const CRITICAL_ACCURACY = 0.75;

interface QuickRow {
  id: number;
  kind: "vocab" | "kanji";
  characters: string;
  meanings: string;
  readings: string;
}

const QUICK_COLUMNS = "s.id, s.kind, s.characters, s.meanings, s.readings";

function toQuick(row: QuickRow): QuickItem {
  return {
    id: row.id,
    kind: row.kind,
    characters: row.characters,
    meaning: (JSON.parse(row.meanings) as string[])[0] ?? "",
    reading: (JSON.parse(row.readings) as string[])[0] ?? null,
  };
}

/** The WHERE clause and parameters behind each Extra Study set, shared by its count and its quiz. */
function practiceFilter(set: PracticeSet, now: number): { from: string; params: number[] } {
  switch (set) {
    case "recent-lessons":
      return {
        from: `FROM subject s JOIN assignment a ON a.subject_id = s.id
               WHERE s.removed = 0 AND a.started_at >= ? ORDER BY a.started_at DESC`,
        params: [now - 7 * DAY],
      };
    case "recent-mistakes":
      return {
        from: `FROM subject s JOIN assignment a ON a.subject_id = s.id
               WHERE s.removed = 0 AND s.id IN (
                 SELECT subject_id FROM review WHERE reviewed_at >= ? AND meaning_wrong + reading_wrong > 0)
               ORDER BY (SELECT MAX(reviewed_at) FROM review r WHERE r.subject_id = s.id) DESC`,
        params: [now - DAY],
      };
    case "burned":
      return {
        from: "FROM subject s JOIN assignment a ON a.subject_id = s.id WHERE s.removed = 0 AND a.stage = 9 ORDER BY RANDOM()",
        params: [],
      };
  }
}

export function practiceSubjects(db: Db, set: PracticeSet, now: number) {
  const { from, params } = practiceFilter(set, now);
  const rows = db.prepare(`SELECT ${SUBJECT_COLUMNS} ${from} LIMIT 100`).all(...params) as unknown as SubjectRow[];
  return rows.map((row) => toSubject(db, row));
}

export function dashboardLists(db: Db, now: number): DashboardLists {
  const quick = (from: string, params: number[], limit: number) =>
    (db.prepare(`SELECT ${QUICK_COLUMNS} ${from} LIMIT ${limit}`).all(...params) as unknown as QuickRow[]).map(toQuick);
  const practiceCount = (set: PracticeSet) => {
    const { from, params } = practiceFilter(set, now);
    return (db.prepare(`SELECT COUNT(*) AS n ${from}`).get(...params) as { n: number }).n;
  };

  const { from: mistakes, params: mistakeParams } = practiceFilter("recent-mistakes", now);

  // Accuracy per answer, like WaniKani: each review answers 1 or 2 questions right, plus its mistakes.
  const critical = db
    .prepare(
      `SELECT ${QUICK_COLUMNS},
         SUM(CASE WHEN json_array_length(s.readings) > 0 THEN 2 ELSE 1 END) AS answered,
         SUM(r.meaning_wrong + r.reading_wrong) AS wrong
       FROM review r JOIN subject s ON s.id = r.subject_id JOIN assignment a ON a.subject_id = s.id
       WHERE s.removed = 0 AND a.stage BETWEEN 1 AND 4
       GROUP BY s.id
       HAVING answered * 1.0 / (answered + wrong) < ?
       ORDER BY answered * 1.0 / (answered + wrong)
       LIMIT 12`,
    )
    .all(CRITICAL_ACCURACY) as unknown as (QuickRow & { answered: number; wrong: number })[];

  return {
    recentMistakes: quick(mistakes, mistakeParams, 10),
    recentlyUnlocked: quick(
      `FROM subject s JOIN assignment a ON a.subject_id = s.id
       WHERE s.removed = 0 AND a.unlocked_at >= ? ORDER BY a.unlocked_at DESC, s.added_at DESC`,
      [now - 30 * DAY],
      12,
    ),
    critical: critical.map((row) => ({ ...toQuick(row), accuracy: row.answered / (row.answered + row.wrong) })),
    recentlyBurned: quick(
      `FROM subject s JOIN assignment a ON a.subject_id = s.id
       WHERE s.removed = 0 AND a.burned_at >= ? ORDER BY a.burned_at DESC`,
      [now - 30 * DAY],
      12,
    ),
    practice: {
      "recent-lessons": practiceCount("recent-lessons"),
      "recent-mistakes": practiceCount("recent-mistakes"),
      burned: practiceCount("burned"),
    },
  };
}

export function itemDetails(db: Db, id: number): ItemDetails | null {
  const row = db
    .prepare(
      `SELECT ${SUBJECT_COLUMNS.replace("a.stage", "COALESCE(a.stage, -1) AS stage")}, a.available_at, a.subject_id AS assigned
       FROM subject s LEFT JOIN assignment a ON a.subject_id = s.id WHERE s.id = ?`,
    )
    .get(id) as (SubjectRow & { available_at: number | null; assigned: number | null }) | undefined;
  if (!row) return null;
  return { subject: toSubject(db, row), locked: row.assigned === null, nextReviewAt: row.available_at };
}
