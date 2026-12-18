import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Info, Undo2 } from "lucide-react";
import { bind, toKana, unbind } from "wanakana";
import { checkMeaning, checkReading, type Verdict } from "../../shared/answer.ts";
import { SubjectInfo } from "../SubjectInfo.tsx";
import { advance, startQuiz, wrapUp, type QuizItem, type QuizState } from "./quiz.ts";
import type { Subject } from "../../shared/types.ts";

interface Props {
  subjects: Subject[];
  /** Lessons show the item info straight away after a mistake and allow wrapping up only in reviews. */
  mode: "lesson" | "review";
  onItemDone: (item: QuizItem) => void;
  onFinish: () => void;
  onExit: () => void;
}

const INVALID_HINT = { meaning: "Answer in English", reading: "Answer in kana" };

export function Quiz({ subjects, mode, onItemDone, onFinish, onExit }: Props) {
  const [state, setState] = useState<QuizState>(() => startQuiz(subjects));
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [showInfo, setShowInfo] = useState(false);
  const [shake, setShake] = useState<string | null>(null);
  const [extraSynonyms, setExtraSynonyms] = useState<Record<number, string[]>>({});
  const [answered, setAnswered] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const current = state.current;
  const answeredRight = verdict === "correct" || verdict === "close";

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
    setVerdict(result);
    setShowInfo(mode === "lesson" && result === "wrong");
  }

  function next() {
    if (!verdict) return;
    const { state: nextState, completed } = advance(state, answeredRight);
    setAnswered(answered + 1);
    if (answeredRight) setCorrectCount(correctCount + 1);
    if (completed) onItemDone(completed);
    setState(nextState);
    setVerdict(null);
    setShowInfo(false);
  }

  /** For typos: forget the answer and ask again. */
  function undo() {
    setVerdict(null);
    setShowInfo(false);
    inputRef.current!.value = "";
    setTimeout(() => inputRef.current?.focus());
  }

  useEffect(() => {
    if (!verdict) return;
    const onKey = (event: KeyboardEvent) => {
      // Focused buttons handle Enter themselves; other inputs (synonyms) keep their keys.
      if (event.target instanceof HTMLButtonElement) return;
      if (event.target instanceof HTMLInputElement && event.target !== inputRef.current) return;
      if (event.key === "Enter") next();
      else if (event.key === "f") setShowInfo((shown) => !shown);
      else if (event.key === "Backspace" && verdict === "wrong") undo();
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    if (!verdict) inputRef.current?.focus();
  }, [verdict, current]);

  if (!current) return null;
  const { subject } = current.item;
  const kindLabel = subject.kind === "kanji" ? "Kanji" : "Vocabulary";

  return (
    <div className="quiz">
      <header className="quiz-bar">
        <button type="button" className="link" onClick={onExit}>
          <ArrowLeft size={16} aria-hidden /> Dashboard
        </button>
        <span className="stats">
          {mode === "review" && answered > 0 && <span>{Math.round((correctCount / answered) * 100)}% correct</span>}
          <span>
            {state.finished} / {state.total}
          </span>
          {mode === "review" && state.backlog.length > 0 && (
            <button type="button" className="link" onClick={() => setState(wrapUp(state))}>
              Wrap up
            </button>
          )}
        </span>
      </header>

      <div className={`characters ${subject.kind}`} lang="ja">
        {subject.characters}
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
            {verdict === "wrong" && (
              <button type="button" onClick={undo}>
                <Undo2 size={16} aria-hidden /> Undo <kbd>⌫</kbd>
              </button>
            )}
            <button type="button" className="primary" onClick={next}>
              Continue <kbd>↵</kbd>
            </button>
          </div>
        )}
      </div>

      {verdict && showInfo && (
        <SubjectInfo
          key={subject.id}
          subject={subject}
          onSynonymAdded={(text) =>
            setExtraSynonyms({ ...extraSynonyms, [subject.id]: [...(extraSynonyms[subject.id] ?? []), text] })
          }
        />
      )}
    </div>
  );
}
