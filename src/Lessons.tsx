import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { lessonAllowance } from "../shared/srs.ts";
import { USEFULNESS_LABELS } from "../shared/usefulness.ts";
import type { LessonAllowance, Subject } from "../shared/types.ts";
import { api } from "./api.ts";
import { lessonPauseText } from "./dashboard/Queues.tsx";
import { Quiz } from "./quiz/Quiz.tsx";
import { Ruby } from "./Ruby.tsx";
import { SubjectInfo } from "./SubjectInfo.tsx";

const BATCH_SIZE = 5;

type Phase = "loading" | "learn" | "quiz" | "done";

export function Lessons({ onExit }: { onExit: () => void }) {
  const [batch, setBatch] = useState<Subject[]>([]);
  const [phase, setPhase] = useState<Phase>("loading");
  const [index, setIndex] = useState(0);
  const [learned, setLearned] = useState(0);
  const [allowance, setAllowance] = useState<LessonAllowance | null>(null);

  const load = useCallback(async () => {
    setPhase("loading");
    const { subjects, allowance } = await api.lessons(BATCH_SIZE);
    setBatch(subjects);
    setAllowance(allowance);
    setIndex(0);
    setPhase(subjects.length > 0 ? "learn" : "done");
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const finishQuiz = useCallback(async () => {
    await api.completeLessons(batch.map((s) => s.id));
    setLearned((n) => n + batch.length);
    // The batch counts towards today and lands in Apprentice: what the server would say now.
    setAllowance((a) => a && lessonAllowance(a.doneToday + batch.length, a.apprentice + batch.length));
    setPhase("done");
  }, [batch]);

  useEffect(() => {
    if (phase !== "learn") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      if (event.key === "Enter" && event.target instanceof HTMLButtonElement) return;
      if (event.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
      else if (event.key === "ArrowRight" || event.key === "Enter") {
        // Otherwise the keypress lands in the quiz's freshly focused input and submits an empty answer.
        event.preventDefault();
        if (index === batch.length - 1) setPhase("quiz");
        else setIndex(index + 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, index, batch.length]);

  if (phase === "loading") return <p className="center muted">Loading…</p>;

  if (phase === "done") {
    const pause = allowance && lessonPauseText(allowance);
    const available = allowance?.available ?? 0;
    return (
      <div className="center done">
        <h2>{learned > 0 ? `${learned} new items in Apprentice` : pause ? "Lessons paused" : "No lessons left"}</h2>
        {learned > 0 && <p className="muted">Their first review comes up in about 4 hours.</p>}
        {pause && <p className="muted">{pause}</p>}
        <div className="actions">
          <button type="button" onClick={onExit}>
            Dashboard
          </button>
          {learned > 0 && available > 0 && (
            <button type="button" className="primary" onClick={() => void load()}>
              Next {Math.min(BATCH_SIZE, available)}
            </button>
          )}
        </div>
      </div>
    );
  }

  if (phase === "quiz") {
    return <Quiz subjects={batch} mode="lesson" onItemDone={() => {}} onFinish={finishQuiz} onExit={onExit} />;
  }

  /** Keeps the batch in step, so the lesson quiz accepts a synonym added while learning. */
  function addSynonym(subjectId: number, text: string) {
    setBatch(batch.map((s) => (s.id === subjectId ? { ...s, synonyms: [...s.synonyms, text] } : s)));
  }

  const subject = batch[index];
  return (
    <div className="lesson">
      <header className="quiz-bar">
        <button type="button" className="link" onClick={onExit}>
          <ArrowLeft size={16} aria-hidden /> Dashboard
        </button>
        <span className="stats">
          {USEFULNESS_LABELS[subject.usefulness]} · Lesson {index + 1} / {batch.length}
        </span>
      </header>

      <div className={`characters ${subject.kind}`} lang="ja">
        {subject.vocab ? <Ruby segments={subject.vocab.furigana} /> : subject.characters}
      </div>

      <SubjectInfo key={subject.id} subject={subject} onSynonymAdded={(text) => addSynonym(subject.id, text)} />

      <nav className="lesson-nav">
        {batch.map((s, i) => (
          <button
            key={s.id}
            type="button"
            lang="ja"
            className={`chip ${s.kind} ${i === index ? "active" : ""}`}
            onClick={() => setIndex(i)}
          >
            {s.characters}
          </button>
        ))}
        <button
          type="button"
          className="primary"
          onClick={() => (index === batch.length - 1 ? setPhase("quiz") : setIndex(index + 1))}
        >
          {index === batch.length - 1 ? "Start quiz" : "Next"} <kbd>↵</kbd>
        </button>
      </nav>
    </div>
  );
}
