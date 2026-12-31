import assert from "node:assert/strict";
import { test } from "node:test";
import { openDb } from "./db.ts";
import { storyStatus } from "./story-writer.ts";

/** Lessons in teaching order; true when the item has a story. */
function lessons(told: boolean[]) {
  const db = openDb(":memory:");
  told.forEach((hasStory, i) => {
    const id = i + 1;
    db.prepare("INSERT INTO subject (id, key, kind, characters, meanings, readings, details, added_at) VALUES (?, ?, 'vocab', 'x', '[]', '[]', '{}', ?)").run(id, `note:${id}`, id);
    db.prepare("INSERT INTO assignment (subject_id, stage, unlocked_at) VALUES (?, 0, 0)").run(id);
    if (hasStory) db.prepare("INSERT INTO story (subject_id, meaning, created_at) VALUES (?, 'm', 0)").run(id);
  });
  return db;
}

test("storyStatus_GapInTheQueue_CountsOnlyLessonsBeforeIt", () => {
  const status = storyStatus(lessons([true, true, false, true]));
  assert.equal(status.lessonsAhead, 2);
  assert.equal(status.missing, 1);
});

test("storyStatus_EveryLessonHasAStory_CountsThemAll", () => {
  assert.equal(storyStatus(lessons([true, true])).lessonsAhead, 2);
});
