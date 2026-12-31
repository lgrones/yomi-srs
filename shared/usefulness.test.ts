import assert from "node:assert/strict";
import { test } from "node:test";
import { bestRank, kanjiUsefulness, wordUsefulness } from "./usefulness.ts";

test("wordUsefulness_Rank_PicksTheGroup", () => {
  assert.equal(wordUsefulness(10_000), "common");
  assert.equal(wordUsefulness(10_001), "uncommon");
  assert.equal(wordUsefulness(30_001), "rare");
  assert.equal(wordUsefulness(null), "uncommon");
});

test("kanjiUsefulness_OneCommonWord_IsOneOff", () => {
  assert.equal(kanjiUsefulness([500]), "one-off");
});

test("kanjiUsefulness_SeveralWords_TakesTheBestOne", () => {
  assert.equal(kanjiUsefulness([90_000, null, 500]), "common");
  assert.equal(bestRank([null, null]), null);
});
