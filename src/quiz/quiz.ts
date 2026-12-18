import type { Subject } from "../../shared/types.ts";

export type QuestionType = "meaning" | "reading";

export interface QuizItem {
  subject: Subject;
  pending: QuestionType[];
  meaningWrong: number;
  readingWrong: number;
}

export interface QuizState {
  backlog: Subject[];
  active: QuizItem[];
  current: { item: QuizItem; type: QuestionType } | null;
  finished: number;
  total: number;
}

/** Like WaniKani: at most this many items in play at once, so both questions of an item come up close together. */
const ACTIVE_SIZE = 10;

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const pickRandom = <T>(items: T[]): T => items[Math.floor(Math.random() * items.length)];

function toItem(subject: Subject): QuizItem {
  return { subject, pending: subject.readings.length > 0 ? ["meaning", "reading"] : ["meaning"], meaningWrong: 0, readingWrong: 0 };
}

function fillAndPick(state: QuizState, previous?: QuizItem): QuizState {
  const room = ACTIVE_SIZE - state.active.length;
  const active = [...state.active, ...state.backlog.slice(0, room).map(toItem)];
  const backlog = state.backlog.slice(room);
  if (active.length === 0) return { ...state, active, backlog, current: null };

  // Avoid asking about the same item twice in a row when there's a choice.
  const candidates = active.length > 1 ? active.filter((item) => item !== previous) : active;
  const item = pickRandom(candidates);
  return { ...state, active, backlog, current: { item, type: pickRandom(item.pending) } };
}

export function startQuiz(subjects: Subject[]): QuizState {
  return fillAndPick({ backlog: shuffle(subjects), active: [], current: null, finished: 0, total: subjects.length });
}

/**
 * Applies the answer to the current question. A wrong answer keeps the question pending.
 * Returns the item if this answer completed it.
 */
export function advance(state: QuizState, correct: boolean): { state: QuizState; completed: QuizItem | null } {
  if (!state.current) return { state, completed: null };
  const { item, type } = state.current;

  const updated: QuizItem = correct
    ? { ...item, pending: item.pending.filter((t) => t !== type) }
    : { ...item, [type === "meaning" ? "meaningWrong" : "readingWrong"]: item[type === "meaning" ? "meaningWrong" : "readingWrong"] + 1 };

  const completed = updated.pending.length === 0 ? updated : null;
  const active = state.active.flatMap((i) => (i === item ? (completed ? [] : [updated]) : [i]));
  const next = fillAndPick({ ...state, active, finished: state.finished + (completed ? 1 : 0) }, updated);
  return { state: next, completed };
}

/** Finish what's in play, take nothing new. */
export function wrapUp(state: QuizState): QuizState {
  return { ...state, backlog: [], total: state.finished + state.active.length };
}
