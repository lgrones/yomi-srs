import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, Info, Undo2, X, Zap } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { bind, toKana, unbind } from "wanakana";
import { checkMeaning, checkReading, type Verdict } from "../../shared/answer.ts";
import { STAGE_NAMES, nextStage, stageGroup } from "../../shared/srs.ts";
import type { Subject } from "../../shared/types.ts";
import { SubjectInfo } from "../SubjectInfo.tsx";
import { advance, startQuiz, wrapUp, type QuizItem, type QuizState } from "./quiz.ts";

interface Props {
  subjects: Subject[];
  /** Reviews move SRS stages; lessons and practice don't. */
  mode: "lesson" | "review" | "practice";
  onItemDone: (item: QuizItem) => void;
  onFinish: () => void;
  onExit: () => void;
}

const INVALID_HINT = { meaning: "Answer in English", reading: "Answer in kana" };

/** Double-Check's defaults: no moving on for a moment after a mistake, stage popup in lightning mode. */
const WRONG_DELAY_MS = 1500;
const SRS_POPUP_MS = 1200;
const LIGHTNING_KEY = "yomi-srs:lightning";

interface StagePopup {
  from: number;
  to: number;
}

export function Quiz({ subjects, mode, onItemDone, onFinish, onExit }: Props) {
  const [state, setState] = useState<QuizState>(() => startQuiz(subjects));
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [showInfo, setShowInfo] = useState(false);
  const [shake, setShake] = useState<string | null>(null);
  const [extraSynonyms, setExtraSynonyms] = useState<Record<number, string[]>>({});
  const [answered, setAnswered] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [lightning, setLightning] = useState(() => localStorage.getItem(LIGHTNING_KEY) !== "false");
  const [blockedUntil, setBlockedUntil] = useState(0);
  const [popup, setPopup] = useState<StagePopup | null>(null);
  const [, rerender] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const current = state.current;
  const passed = verdict === "correct" || verdict === "close";
  const blocked = blockedUntil > Date.now();

  useEffect(() => {
    if (!current) onFinish();
  }, [current, onFinish]);

  // Romaji → kana while typing a reading.
  useEffect(() => {
    const input = inputRef.current;
    if (!input || current?.type !== "reading") return;
    bind(input, { IMEMode: true });
    return () => unbind(input);
  }, [current]);

  useEffect(() => {
    if (!verdict) inputRef.current?.focus();
  }, [verdict, current]);

  // Re-render once the wrong-answer delay is over, so Continue enables itself.
  useEffect(() => {
    if (!blocked) return;
    const timer = setTimeout(() => rerender((n) => n + 1), blockedUntil - Date.now());
    return () => clearTimeout(timer);
  }, [blocked, blockedUntil]);

  useEffect(() => {
    if (!popup) return;
    const timer = setTimeout(() => setPopup(null), SRS_POPUP_MS);
    return () => clearTimeout(timer);
  }, [popup]);

  function toggleLightning() {
    localStorage.setItem(LIGHTNING_KEY, String(!lightning));
    setLightning(!lightning);
  }

  /** Records the answer for the current question and moves to the next one. */
  function next(correct: boolean) {
    if (!current) return;
    const { state: nextState, completed } = advance(state, correct);
    setAnswered((n) => n + 1);
    if (correct) setCorrectCount((n) => n + 1);
    if (completed) {
      onItemDone(completed);
      if (mode === "review" && lightning) {
        const { stage } = completed.subject;
        const to = nextStage(stage, completed.meaningWrong + completed.readingWrong);
        if (worthAPopup(stage, to)) setPopup({ from: stage, to });
      }
    }
    setState(nextState);
    setVerdict(null);
    setShowInfo(false);
    setBlockedUntil(0);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!current || verdict) return;
    const input = inputRef.current!;
    const { subject } = current.item;

    const result =
      current.type === "meaning"
        ? checkMeaning(input.value, [...subject.meanings, ...subject.synonyms, ...(extraSynonyms[subject.id] ?? [])])
        : checkReading(input.value, subject.readings);

    if (result === "invalid") {
      setShake(INVALID_HINT[current.type]);
      setTimeout(() => setShake(null), 1200);
      return;
    }
    setShake(null);
    if (current.type === "reading") input.value = toKana(input.value);

    if (lightning && (result === "correct" || result === "close")) return next(true);

    setVerdict(result);
    if (result === "wrong") {
      setBlockedUntil(Date.now() + WRONG_DELAY_MS);
      setShowInfo(mode === "lesson");
    }
  }

  function continueOn() {
    if (!verdict || blocked) return;
    next(passed);
  }

  /** Double-Check's retype: forget this answer and ask again. */
  function retype() {
    setVerdict(null);
    setShowInfo(false);
    setBlockedUntil(0);
    inputRef.current!.value = "";
    setTimeout(() => inputRef.current?.focus());
  }

  function mark(correct: boolean) {
    if (!verdict) return;
    setVerdict(correct ? "correct" : "wrong");
    setBlockedUntil(0);
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.key === "l") {
        event.preventDefault();
        toggleLightning();
        return;
      }
      if (!verdict) return;
      // Focused buttons handle Enter themselves; other inputs (synonyms) keep their keys.
      if (event.target instanceof HTMLButtonElement && event.key === "Enter") return;
      if (event.target instanceof HTMLTextAreaElement) return;
      if (event.target instanceof HTMLInputElement && event.target !== inputRef.current) return;

      if (event.key === "Enter") continueOn();
      else if (event.key === "f" || event.key === "F") setShowInfo((shown) => !shown);
      else if (event.key === "Backspace" || event.key === "Escape") retype();
      else if (event.key === "+") mark(true);
      else if (event.key === "-") mark(false);
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!current) return null;
  const { subject } = current.item;
  const kindLabel = subject.kind === "kanji" ? "Kanji" : "Vocabulary";
  const showsAccuracy = mode !== "lesson" && answered > 0;

  return (
    <div className="quiz">
      <header className="quiz-bar">
        <button type="button" className="link" onClick={onExit}>
          <ArrowLeft size={16} aria-hidden /> Dashboard
        </button>
        <span className="stats">
          {showsAccuracy && <span>{Math.round((correctCount / answered) * 100)}%</span>}
          <span>
            {state.finished} / {state.total}
          </span>
          {mode !== "lesson" && state.backlog.length > 0 && (
            <button type="button" className="link" onClick={() => setState(wrapUp(state))}>
              Wrap up
            </button>
          )}
          <button
            type="button"
            className={`link lightning ${lightning ? "on" : ""}`}
            onClick={toggleLightning}
            aria-pressed={lightning}
            title="Lightning mode: move on straight after a right answer (Ctrl+L)"
          >
            <Zap size={17} aria-hidden fill={lightning ? "currentColor" : "none"} />
            <span className="sr-only">Lightning mode</span>
          </button>
        </span>
      </header>

      <div className={`characters ${subject.kind}`} lang="ja">
        {subject.characters}
        {popup && <StagePopupPill popup={popup} />}
      </div>

      <div className={`prompt ${current.type}`}>
        {kindLabel} <strong>{current.type === "meaning" ? "Meaning" : "Reading"}</strong>
      </div>

      <form onSubmit={submit} className={`answer ${verdict ?? ""} ${shake ? "shake" : ""}`}>
        <input
          key={`${subject.id}-${current.type}-${state.finished}-${answered}`}
          ref={inputRef}
          lang={current.type === "reading" ? "ja" : "en"}
          placeholder={current.type === "reading" ? "答え" : "Your answer"}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          readOnly={verdict !== null}
        />
        <button type="submit" aria-label="Submit answer">
          <ArrowRight size={26} aria-hidden />
        </button>
      </form>

      <div className="feedback" aria-live="polite">
        {shake && <span className="hint">{shake}</span>}
        {verdict === "close" && <span className="hint">Close enough. Check for typos.</span>}
        {verdict && (
          <div className="actions">
            <button type="button" onClick={() => setShowInfo(!showInfo)}>
              <Info size={16} aria-hidden /> Item info <kbd>F</kbd>
            </button>
            <button type="button" onClick={retype}>
              <Undo2 size={16} aria-hidden /> Retype <kbd>⌫</kbd>
            </button>
            {passed ? (
              <button type="button" onClick={() => mark(false)}>
                <X size={16} aria-hidden /> Mark wrong <kbd>-</kbd>
              </button>
            ) : (
              <button type="button" onClick={() => mark(true)}>
                <Check size={16} aria-hidden /> Mark right <kbd>+</kbd>
              </button>
            )}
            <button type="button" className="primary" onClick={continueOn} disabled={blocked}>
              Continue <kbd>↵</kbd>
            </button>
          </div>
        )}
      </div>

      {verdict && showInfo && (
        <SubjectInfo
          key={subject.id}
          subject={{ ...subject, synonyms: [...subject.synonyms, ...(extraSynonyms[subject.id] ?? [])] }}
          onSynonymAdded={(text) =>
            setExtraSynonyms({ ...extraSynonyms, [subject.id]: [...(extraSynonyms[subject.id] ?? []), text] })
          }
        />
      )}
    </div>
  );
}

/** Like WaniKani: every drop, but a rise only into a new group (Guru, Master, Enlightened, Burned). */
function worthAPopup(from: number, to: number): boolean {
  return to < from || stageGroup(to) !== stageGroup(from);
}

function StagePopupPill({ popup }: { popup: StagePopup }) {
  const up = popup.to > popup.from;
  return (
    <span className={`srs-popup ${up ? "up" : "down"}`} role="status">
      {up ? <ArrowUp size={16} aria-hidden /> : <ArrowDown size={16} aria-hidden />}
      {STAGE_NAMES[popup.to]}
    </span>
  );
}
