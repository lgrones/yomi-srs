import { toHiragana } from "wanakana";
import type { Segment, Story, Subject } from "../shared/types.ts";

export interface WrittenStory extends Story {
  id: number;
}

export const STORY_SCHEMA = {
  type: "object",
  properties: {
    stories: {
      type: "array",
      items: {
        type: "object",
        properties: { id: { type: "integer" }, meaning: { type: "string" }, reading: { type: ["string", "null"] } },
        required: ["id", "meaning", "reading"],
      },
    },
  },
  required: ["stories"],
};

export const STORY_SYSTEM_PROMPT = `You write mnemonics for an English-speaking learner of Japanese, in the manner of WaniKani: second person, playful, concrete, a little absurd. The learner mined these words from their own reading. They know WaniKani's kanji but keep forgetting the words, so each story has one job: next time they see the item, the story comes back and hands them the answer.

For every item write:

"meaning": 2 to 4 sentences leading from what the learner sees to the main meaning.
- Kanji words: start from the kanji meanings given, and say how they add up to this word. If the logic is plain, say so briefly and add one vivid image that pins the exact nuance. If it isn't, invent a scene that connects them. Never pretend an invented scene is the real etymology.
- Kana words: use the sound. Tie how it sounds to a scene with that meaning.
- Single kanji: build the story from the components that are really visible in the character. Name a component only if you are certain it is there.
- Fit the sense used in the example sentence, and mention what sets the word apart from its near-synonyms when that is what people mix up.

"reading": 1 to 3 sentences that make the first reading given stick, or null when the item has no readings.
- Always spell the complete first reading in hiragana inside a <ja> tag.
- When it is made of the kanji's usual readings, show the split per kanji in hiragana, then spend the words on whatever is easy to get wrong: a rarer reading, a voiced sound, a small っ, a long vowel.
- When a part isn't guessable, give an English sound-alike for it and put it in the same scene as the meaning story. Sound-alikes must truly sound like the Japanese. If none is close, use a related Japanese word instead of forcing one.

Markup, used as WaniKani does and sparingly: <radical>, <kanji> and <vocabulary> around English names of components, kanji and the word's meaning; <reading> around the sound-alike; <ja> around Japanese text. Tags never nest. No other tags, no markdown.

Being right matters more than being funny. Don't state invented facts about Japanese. Keep it friendly: no sexual content or gore.`;

const plain = (segments: Segment[]) => segments.map((segment) => segment.text).join("");

/** What Claude gets to know about each item. WaniKani's own mnemonics stay out: only names and readings go in. */
export function storyPrompt(subjects: Subject[]): string {
  const items = subjects.map((subject) => ({
    id: subject.id,
    item: subject.characters,
    type: subject.kind === "kanji" ? "single kanji" : "word",
    meanings: subject.meanings.slice(0, 6),
    readings: subject.readings.slice(0, 4),
    sentence: subject.vocab ? plain(subject.vocab.sentence) || undefined : undefined,
    kanji: subject.wanikani?.kanji.map((entry) => ({
      kanji: entry.characters,
      meaning: entry.meanings[0],
      usualReadings: entry.readings.filter((reading) => reading.primary).map((reading) => reading.reading),
    })),
    usedInWords: subject.kanji?.usedIn,
  }));
  return `Write the stories for these ${items.length} items. Return each one under its id.\n\n${JSON.stringify(items, null, 1)}`;
}

const TAG = /<\/?([a-z]+)>/g;
const KNOWN_TAGS = new Set(["radical", "kanji", "vocabulary", "reading", "meaning", "ja"]);

/** Why a story can't be used, or null when it can. The reading must be spelled out, so a misread word never gets in. */
export function checkStory(subject: Subject, story: WrittenStory): string | null {
  if (!story.meaning.trim()) return "the meaning story is empty";
  const text = `${story.meaning} ${story.reading ?? ""}`;
  const unknown = [...text.matchAll(TAG)].find((match) => !KNOWN_TAGS.has(match[1]));
  if (unknown) return `unknown tag ${unknown[0]}`;
  if (subject.readings.length === 0) return story.reading ? "it has a reading story but no reading" : null;
  if (!story.reading) return "the reading story is missing";
  const spelled = [...story.reading.matchAll(/<ja>(.*?)<\/ja>/g)].map((match) => toHiragana(match[1]));
  return spelled.some((japanese) => japanese.includes(subject.readings[0])) ? null : `its reading story never spells ${subject.readings[0]}`;
}
