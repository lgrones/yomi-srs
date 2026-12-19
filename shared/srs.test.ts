import { test } from "node:test";
import assert from "node:assert/strict";
import { APPRENTICE_CAP, BURNED, DAILY_LESSONS, lessonAllowance, nextReviewAt, nextStage } from "./srs.ts";
import { checkMeaning, checkReading } from "./answer.ts";

test("nextStage_CleanReview_MovesUpOneStage", () => {
  assert.equal(nextStage(1, 0), 2);
  assert.equal(nextStage(8, 0), BURNED);
});

test("nextStage_WrongBelowGuru_DropsByHalfTheMistakes", () => {
  assert.equal(nextStage(4, 1), 3);
  assert.equal(nextStage(4, 3), 2);
  assert.equal(nextStage(2, 4), 1);
});

test("nextStage_WrongFromGuruUp_DropsDouble", () => {
  assert.equal(nextStage(7, 1), 5);
  assert.equal(nextStage(8, 2), 6);
  assert.equal(nextStage(5, 5), 1);
});

test("nextReviewAt_ApprenticeOne_FourHoursRoundedDownToTheHour", () => {
  const now = Date.UTC(2026, 11, 18, 21, 40);
  assert.equal(nextReviewAt(1, now), Date.UTC(2026, 11, 19, 1, 0));
  assert.equal(nextReviewAt(BURNED, now), null);
});

test("checkMeaning_ParentheticalAndVerbPrefix_AcceptedWithOrWithout", () => {
  const accepted = ["to make up (a story)", "cheek (of the face)"];
  assert.equal(checkMeaning("make up", accepted), "correct");
  assert.equal(checkMeaning("to make up a story", accepted), "correct");
  assert.equal(checkMeaning("Cheek", accepted), "correct");
});

test("checkMeaning_SmallTypo_IsClose", () => {
  assert.equal(checkMeaning("fabricte", ["to fabricate"]), "close");
  assert.equal(checkMeaning("cat", ["car"]), "wrong");
});

test("checkMeaning_JapaneseInput_IsInvalid", () => {
  assert.equal(checkMeaning("ほお", ["cheek"]), "invalid");
});

test("checkReading_RomajiAndKatakana_NormalizedToHiragana", () => {
  assert.equal(checkReading("hoo", ["ほお"]), "correct");
  assert.equal(checkReading("ホオ", ["ほお"]), "correct");
  assert.equal(checkReading("ほほ", ["ほお"]), "wrong");
  assert.equal(checkReading("cheek", ["ほお"]), "invalid");
});

test("lessonAllowance_RoomForBoth_TheSmallerHeadroomWins", () => {
  assert.equal(lessonAllowance(0, 0).available, Math.min(DAILY_LESSONS, APPRENTICE_CAP));
  assert.equal(lessonAllowance(DAILY_LESSONS - 4, 0).available, 4);
  assert.equal(lessonAllowance(0, APPRENTICE_CAP - 3).available, 3);
  assert.equal(lessonAllowance(0, 0).reason, null);
});

test("lessonAllowance_DailyCountReached_StopsWithDailyReason", () => {
  assert.deepEqual(lessonAllowance(DAILY_LESSONS, APPRENTICE_CAP + 5), {
    doneToday: DAILY_LESSONS,
    apprentice: APPRENTICE_CAP + 5,
    available: 0,
    reason: "daily",
  });
});

test("lessonAllowance_ApprenticeFull_StopsWithApprenticeReason", () => {
  const allowance = lessonAllowance(2, APPRENTICE_CAP);
  assert.equal(allowance.available, 0);
  assert.equal(allowance.reason, "apprentice");
});
