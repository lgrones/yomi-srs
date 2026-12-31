import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import type { NoteKind, PracticeSet } from "../shared/types.ts";
import { dashboardLists, itemDetails, practiceSubjects } from "./dashboard.ts";
import { openDb } from "./db.ts";
import { addSynonym, completeLessons, saveNote, dueReviews, lessonQueue, recordReview, summary } from "./store.ts";
import { startWritingStories, storyStatus } from "./story-writer.ts";
import { syncFromAnki } from "./sync.ts";
import { syncWaniKani } from "./wanikani-sync.ts";

const PORT = Number(process.env.PORT ?? 4717);
const DECK = process.env.YOMI_SRS_DECK ?? "Yomitan";

const db = openDb();
const app = new Hono();

app.get("/api/summary", (c) => c.json(summary(db, Date.now())));

app.post("/api/sync", async (c) => {
  const [anki] = await Promise.all([syncFromAnki(db, DECK, Date.now()), syncWaniKani(db, Date.now())]);
  return c.json(anki);
});

app.get("/api/lessons", (c) => c.json(lessonQueue(db, Number(c.req.query("limit") ?? 5), Date.now())));

app.post("/api/lessons", async (c) => {
  const { ids } = await c.req.json<{ ids: number[] }>();
  completeLessons(db, ids, Date.now());
  return c.json({ ok: true });
});

app.get("/api/reviews", (c) => c.json(dueReviews(db, Date.now())));

app.post("/api/reviews", async (c) => {
  const body = await c.req.json<{ subjectId: number; meaningWrong: number; readingWrong: number }>();
  const result = recordReview(db, body.subjectId, { meaning: body.meaningWrong, reading: body.readingWrong }, Date.now());
  return result ? c.json(result) : c.json({ error: "This item is not up for review" }, 409);
});

app.get("/api/stories", (c) => c.json(storyStatus(db)));

app.post("/api/stories", async (c) => {
  const { count } = await c.req.json<{ count: number }>();
  if (!Number.isInteger(count) || count < 1 || count > 100) return c.json({ error: "Count must be 1 to 100" }, 400);
  startWritingStories(db, count);
  return c.json(storyStatus(db));
});

app.get("/api/dashboard", (c) => c.json(dashboardLists(db, Date.now())));

const PRACTICE_SETS: PracticeSet[] = ["recent-lessons", "recent-mistakes", "burned"];

/** Extra Study: quiz on these without touching their SRS stage. */
app.get("/api/practice/:set", (c) => {
  const set = c.req.param("set") as PracticeSet;
  if (!PRACTICE_SETS.includes(set)) return c.json({ error: "Unknown practice set" }, 404);
  return c.json(practiceSubjects(db, set, Date.now()));
});

app.get("/api/subjects/:id", (c) => {
  const details = itemDetails(db, Number(c.req.param("id")));
  return details ? c.json(details) : c.json({ error: "No such item" }, 404);
});

app.post("/api/subjects/:id/notes", async (c) => {
  const { kind, text } = await c.req.json<{ kind: NoteKind; text: string }>();
  if (kind !== "meaning" && kind !== "reading") return c.json({ error: "Unknown note kind" }, 400);
  saveNote(db, Number(c.req.param("id")), kind, text, Date.now());
  return c.json({ ok: true });
});

app.post("/api/subjects/:id/synonyms", async (c) => {
  const { text } = await c.req.json<{ text: string }>();
  addSynonym(db, Number(c.req.param("id")), text);
  return c.json({ ok: true });
});

if (process.env.NODE_ENV === "production") {
  app.use("/*", serveStatic({ root: "./dist" }));
  app.get("*", serveStatic({ path: "./dist/index.html" }));
}

serve({ fetch: app.fetch, port: PORT, hostname: "127.0.0.1" }, (info) => {
  console.log(`yomi-srs on http://localhost:${info.port}`);
});

// WaniKani first: the Anki sync uses its kanji list to decide which kanji get their own item.
const wanikani = await syncWaniKani(db, Date.now());
if (wanikani) console.log(wanikani.error ? `WaniKani sync failed: ${wanikani.error}` : `${wanikani.subjects} WaniKani subjects cached`);

const startup = await syncFromAnki(db, DECK, Date.now());
console.log(startup.error ? `Anki sync failed: ${startup.error}` : `Synced ${startup.notes} notes from "${DECK}"`);
