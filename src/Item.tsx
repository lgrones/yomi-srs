import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { STAGE_NAMES, stageGroup } from "../shared/srs.ts";
import type { ItemDetails } from "../shared/types.ts";
import { api } from "./api.ts";
import { Ruby } from "./Ruby.tsx";
import { SubjectInfo } from "./SubjectInfo.tsx";
import { fromNow } from "./time.ts";

function Status({ details }: { details: ItemDetails }) {
  const { subject, locked, nextReviewAt } = details;
  if (locked) {
    return <p className="item-status muted">Locked until {subject.vocab?.lockedBy.join(", ")} reaches Guru.</p>;
  }
  if (subject.stage === 0) return <p className="item-status muted">Waiting in your lessons.</p>;
  return (
    <p className="item-status">
      <span className={`stage-pill ${stageGroup(subject.stage) ?? ""}`}>{STAGE_NAMES[subject.stage]}</span>
      {nextReviewAt && (
        <span className="muted">{nextReviewAt <= Date.now() ? "Up for review now" : `Next review ${fromNow(nextReviewAt)}`}</span>
      )}
    </p>
  );
}

export function Item({ id, onExit }: { id: number; onExit: () => void }) {
  const [details, setDetails] = useState<ItemDetails | null>(null);

  useEffect(() => {
    void api.item(id).then(setDetails);
  }, [id]);

  if (!details) return <p className="center muted">Loading…</p>;
  const { subject } = details;

  return (
    <div className="lesson item-page">
      <header className="quiz-bar">
        <button type="button" className="link" onClick={onExit}>
          <ArrowLeft size={16} aria-hidden /> Dashboard
        </button>
      </header>
      <div className={`characters ${subject.kind}`} lang="ja">
        {subject.vocab ? <Ruby segments={subject.vocab.furigana} /> : subject.characters}
      </div>
      <Status details={details} />
      <SubjectInfo key={subject.id} subject={subject} />
    </div>
  );
}
