import { ChevronRight } from "lucide-react";
import { fromNow } from "../time.ts";

interface CardProps {
  kind: "lessons" | "reviews";
  title: string;
  count: number;
  /** A kanji drawn large behind the text, in place of WaniKani's mascot art. */
  glyph: string;
  text: string;
  action: string;
  onStart: () => void;
}

function QueueCard({ kind, title, count, glyph, text, action, onStart }: CardProps) {
  const empty = count === 0;
  return (
    <section className={`queue-card ${kind} ${empty ? "empty" : ""}`}>
      <span className="queue-glyph" lang="ja" aria-hidden>
        {glyph}
      </span>
      <div className="queue-text">
        <h2>
          {title} <span className="badge">{count}</span>
        </h2>
        <p>{text}</p>
        <button type="button" className="queue-start" onClick={onStart} disabled={empty}>
          {action} <ChevronRight size={16} aria-hidden />
        </button>
      </div>
    </section>
  );
}

export function LessonsCard({ count, onStart }: { count: number; onStart: () => void }) {
  return (
    <QueueCard
      kind="lessons"
      title="Lessons"
      count={count}
      glyph="新"
      text={count === 0 ? "All caught up. Mine some more words." : "New words from your reading."}
      action="Start Lessons"
      onStart={onStart}
    />
  );
}

export function ReviewsCard({ count, nextReviewAt, onStart }: { count: number; nextReviewAt: number | null; onStart: () => void }) {
  const text = count > 0 ? "Due now. Keep them fresh." : nextReviewAt ? `Next review ${fromNow(nextReviewAt)}.` : "Nothing scheduled yet.";
  return (
    <QueueCard kind="reviews" title="Reviews" count={count} glyph="復" text={text} action="Start Reviews" onStart={onStart} />
  );
}
