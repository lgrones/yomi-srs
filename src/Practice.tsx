import { useCallback, useEffect, useState } from "react";
import type { PracticeSet, Subject } from "../shared/types.ts";
import { api } from "./api.ts";
import { Quiz } from "./quiz/Quiz.tsx";
import type { QuizItem } from "./quiz/quiz.ts";

const TITLES: Record<PracticeSet, string> = {
  "recent-lessons": "Recent Lessons",
  "recent-mistakes": "Recent Mistakes",
  burned: "Burned Items",
};

/** Extra Study: a normal quiz whose answers are never sent to the server. */
export function Practice({ set, onExit }: { set: PracticeSet; onExit: () => void }) {
  const [subjects, setSubjects] = useState<Subject[] | null>(null);
  const [done, setDone] = useState<QuizItem[]>([]);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    void api.practice(set).then(setSubjects);
  }, [set]);

  const onItemDone = useCallback((item: QuizItem) => setDone((all) => [...all, item]), []);
  const onFinish = useCallback(() => setFinished(true), []);

  if (!subjects) return <p className="center muted">Loading…</p>;

  if (finished || subjects.length === 0) {
    const clean = done.filter((item) => item.meaningWrong + item.readingWrong === 0).length;
    return (
      <div className="center done">
        <h2>{done.length === 0 ? `No ${TITLES[set].toLowerCase()} to practice` : `${clean} / ${done.length} right first time`}</h2>
        <p className="muted">{TITLES[set]} practice. SRS stages are unchanged.</p>
        <div className="actions">
          <button type="button" className="primary" onClick={onExit} autoFocus>
            Dashboard
          </button>
        </div>
      </div>
    );
  }

  return <Quiz subjects={subjects} mode="practice" onItemDone={onItemDone} onFinish={onFinish} onExit={onExit} />;
}
