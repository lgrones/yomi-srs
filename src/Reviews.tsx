import { ArrowDown, ArrowRight, ArrowUp } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { STAGE_NAMES, stageGroup } from "../shared/srs.ts";
import type { ReviewResult, Subject } from "../shared/types.ts";
import { api } from "./api.ts";
import { Quiz } from "./quiz/Quiz.tsx";
import type { QuizItem } from "./quiz/quiz.ts";

interface Outcome {
  subject: Subject;
  result: ReviewResult;
}

export function Reviews({ onExit }: { onExit: () => void }) {
  const [queue, setQueue] = useState<Subject[] | null>(null);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    void api.reviews().then(setQueue);
  }, []);

  const onItemDone = useCallback(async (item: QuizItem) => {
    const result = await api.submitReview(item.subject.id, item.meaningWrong, item.readingWrong);
    setOutcomes((all) => [...all, { subject: item.subject, result }]);
  }, []);

  const onFinish = useCallback(() => setFinished(true), []);

  if (!queue) return <p className="center muted">Loading…</p>;

  if (finished || queue.length === 0) {
    const right = outcomes.filter((o) => o.result.stage > o.result.previousStage);
    const wrong = outcomes.filter((o) => o.result.stage <= o.result.previousStage);
    return (
      <div className="center done">
        <h2>{outcomes.length === 0 ? "No reviews right now" : `${right.length} / ${outcomes.length} right`}</h2>
        {wrong.length > 0 && <OutcomeList direction="down" outcomes={wrong} />}
        {right.length > 0 && <OutcomeList direction="up" outcomes={right} />}
        <div className="actions">
          <button type="button" className="primary" onClick={onExit} autoFocus>
            Dashboard
          </button>
        </div>
      </div>
    );
  }

  return <Quiz subjects={queue} mode="review" onItemDone={onItemDone} onFinish={onFinish} onExit={onExit} />;
}

function StagePill({ stage }: { stage: number }) {
  return <span className={`stage-pill ${stageGroup(stage) ?? ""}`}>{STAGE_NAMES[stage]}</span>;
}

function OutcomeList({ direction, outcomes }: { direction: "up" | "down"; outcomes: Outcome[] }) {
  return (
    <section className={`outcomes ${direction}`}>
      <h3>
        {direction === "up" ? <ArrowUp size={18} aria-hidden /> : <ArrowDown size={18} aria-hidden />}
        {direction === "up" ? "Went up" : "Went down"} · {outcomes.length}
      </h3>
      <ul>
        {outcomes.map(({ subject, result }) => (
          <li key={subject.id}>
            <span lang="ja" className={`chip ${subject.kind}`}>
              {subject.characters}
            </span>
            <StagePill stage={result.previousStage} />
            <ArrowRight size={14} className="muted" aria-label="to" />
            <StagePill stage={result.stage} />
          </li>
        ))}
      </ul>
    </section>
  );
}
