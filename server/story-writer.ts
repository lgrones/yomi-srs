import { execFile } from "node:child_process";
import { tmpdir } from "node:os";
import type { StoryStatus, Subject } from "../shared/types.ts";
import { transaction, type Db } from "./db.ts";
import { checkStory, STORY_SCHEMA, STORY_SYSTEM_PROMPT, storyPrompt, type WrittenStory } from "./stories.ts";
import { LESSON_ORDER, SUBJECT_COLUMNS, toSubject, type SubjectRow } from "./store.ts";

const BATCH_SIZE = 12;
const PARALLEL = 6;

/** Items already in review come first, then lessons in the order they will be taught. Burned items need none. */
const WITHOUT_STORY = `FROM subject s LEFT JOIN assignment a ON a.subject_id = s.id
  WHERE s.removed = 0 AND COALESCE(a.stage, 0) < 9 AND NOT EXISTS (SELECT 1 FROM story WHERE subject_id = s.id)`;

function subjectsWithoutStory(db: Db, limit: number): Subject[] {
  const rows = db
    .prepare(
      `SELECT ${SUBJECT_COLUMNS.replace("a.stage", "COALESCE(a.stage, -1) AS stage")} ${WITHOUT_STORY}
       ORDER BY CASE WHEN a.stage > 0 THEN 0 WHEN a.stage = 0 THEN 1 ELSE 2 END, ${LESSON_ORDER}
       LIMIT ?`,
    )
    .all(limit) as unknown as SubjectRow[];
  return rows.map((row) => toSubject(db, row));
}

/** Safe mode and an empty tool list: only our prompt counts, not the user's hooks, plugins or CLAUDE.md. */
function askClaude(prompt: string): Promise<WrittenStory[]> {
  const args = ["-p", "--safe-mode", "--tools", "", "--no-session-persistence", "--model", "opus", "--output-format", "json"];
  args.push("--json-schema", JSON.stringify(STORY_SCHEMA), "--system-prompt", STORY_SYSTEM_PROMPT);
  return new Promise((resolve, reject) => {
    const child = execFile("claude", args, { cwd: tmpdir(), maxBuffer: 16 * 1024 * 1024 }, (error, stdout) => {
      if (error) return reject(new Error("claude failed", { cause: { error: error.message.slice(0, 300), stdout: stdout.slice(0, 500) } }));
      try {
        const { structured_output: output } = JSON.parse(stdout) as { structured_output?: { stories: WrittenStory[] } };
        if (!output) throw new Error("claude returned no stories", { cause: stdout.slice(0, 500) });
        resolve(output.stories);
      } catch (cause) {
        reject(cause as Error);
      }
    });
    // Without the CLI installed the pipe breaks too; the callback above already reports that.
    child.stdin!.on("error", () => {});
    child.stdin!.end(prompt);
  });
}

export interface WriteProgress {
  total: number;
  saved: number;
}

/** Writes stories for the next `count` items without one. A batch that fails is logged and leaves its items without a story. */
export async function writeStories(db: Db, count: number, onProgress: (progress: WriteProgress) => void): Promise<WriteProgress> {
  const subjects = subjectsWithoutStory(db, count);
  const batches = Array.from({ length: Math.ceil(subjects.length / BATCH_SIZE) }, (_, i) =>
    subjects.slice(i * BATCH_SIZE, (i + 1) * BATCH_SIZE),
  );
  const progress: WriteProgress = { total: subjects.length, saved: 0 };
  const insert = db.prepare("INSERT OR REPLACE INTO story (subject_id, meaning, reading, created_at) VALUES (?, ?, ?, ?)");
  onProgress({ ...progress });

  async function writeBatch(batch: Subject[]): Promise<void> {
    const stories = new Map((await askClaude(storyPrompt(batch))).map((story) => [story.id, story]));
    let saved = 0;
    transaction(db, () => {
      for (const subject of batch) {
        const story = stories.get(subject.id);
        const problem = story ? checkStory(subject, story) : "no story came back";
        if (!story || problem) {
          console.warn(`${subject.characters}: skipped, ${problem}`);
          continue;
        }
        insert.run(subject.id, story.meaning.trim(), story.reading?.trim() ?? null, Date.now());
        saved += 1;
      }
    });
    progress.saved += saved;
    onProgress({ ...progress });
  }

  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      for (let batch = batches.shift(); batch; batch = batches.shift()) {
        try {
          await writeBatch(batch);
        } catch (error) {
          console.error(`Story batch starting at ${batch[0].characters} failed:`, error);
        }
      }
    }),
  );
  return progress;
}

let writing: WriteProgress | null = null;
let lastRun: WriteProgress | null = null;

/** Starts writing in the background, one run at a time. Only ever called because someone pressed the button. */
export function startWritingStories(db: Db, count: number): void {
  if (writing) return;
  writing = { total: 0, saved: 0 };
  lastRun = null;
  writeStories(db, count, (progress) => (writing = progress))
    .then((result) => (lastRun = result))
    .catch((error) => {
      console.error("Writing stories failed:", error);
      lastRun = { total: count, saved: 0 };
    })
    .finally(() => (writing = null));
}

export function storyStatus(db: Db): StoryStatus {
  const queue = db
    .prepare(
      `SELECT EXISTS (SELECT 1 FROM story WHERE subject_id = s.id) AS told
       FROM subject s JOIN assignment a ON a.subject_id = s.id
       WHERE s.removed = 0 AND a.stage = 0 ORDER BY ${LESSON_ORDER}`,
    )
    .all() as { told: number }[];
  const firstUntold = queue.findIndex((lesson) => !lesson.told);
  return {
    lessonsAhead: firstUntold === -1 ? queue.length : firstUntold,
    lessons: queue.length,
    missing: (db.prepare(`SELECT COUNT(*) AS n ${WITHOUT_STORY}`).get() as { n: number }).n,
    writing,
    failed: lastRun ? lastRun.total - lastRun.saved : 0,
  };
}
