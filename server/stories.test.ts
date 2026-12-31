import assert from "node:assert/strict";
import { test } from "node:test";
import type { Subject } from "../shared/types.ts";
import { checkStory } from "./stories.ts";

const word = { characters: "無口", readings: ["むくち"] } as Subject;
const kana = { characters: "ふと", readings: [] as string[] } as Subject;

test("checkStory_SpellsTheReading_Passes", () => {
  assert.equal(checkStory(word, { id: 1, meaning: "No mouth.", reading: "<ja>む</ja> plus <ja>くち</ja>: <ja>むくち</ja>." }), null);
});

test("checkStory_WrongOrMissingReading_Rejected", () => {
  assert.match(checkStory(word, { id: 1, meaning: "No mouth.", reading: "<ja>むこう</ja>." }) ?? "", /never spells むくち/);
  assert.match(checkStory(word, { id: 1, meaning: "No mouth.", reading: null }) ?? "", /missing/);
});

test("checkStory_KanaWord_WantsNoReadingStory", () => {
  assert.equal(checkStory(kana, { id: 1, meaning: "Suddenly.", reading: null }), null);
  assert.match(checkStory(kana, { id: 1, meaning: "Suddenly.", reading: "<ja>ふと</ja>" }) ?? "", /no reading/);
});

test("checkStory_UnknownTag_Rejected", () => {
  assert.match(checkStory(kana, { id: 1, meaning: "<b>Suddenly</b>.", reading: null }) ?? "", /unknown tag/);
});
