import { ChevronRight } from "lucide-react";
import { APPRENTICE_CAP, DAILY_LESSONS } from "../../shared/srs.ts";
import type { LessonAllowance } from "../../shared/types.ts";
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
  disabled?: boolean;
}

function QueueCard({ kind, title, count, glyph, text, action, onStart, disabled = count === 0 }: CardProps) {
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
        <button type="button" className="queue-start" onClick={onStart} disabled={disabled}>
          {action} <ChevronRight size={16} aria-hidden />
        </button>
      </div>
    </section>
  );
}

/** Why lessons are paused, or null while some may start. */
export function lessonPauseText(allowance: LessonAllowance): string | null {
  if (allowance.reason === "daily") return `That's today's ${DAILY_LESSONS} lessons. More tomorrow.`;
  if (allowance.reason === "apprentice")
    return `${allowance.apprentice} items in Apprentice, the limit is ${APPRENTICE_CAP}. Get some to Guru first.`;
  return null;
}

export function LessonsCard({ count, allowance, onStart }: { count: number; allowance: LessonAllowance; onStart: () => void }) {
  const text =
    count === 0
      ? "All caught up. Mine some more words."
      : (lessonPauseText(allowance) ??
        (allowance.available < count ? `New words from your reading. ${allowance.available} more today.` : "New words from your reading."));
  return (
    <QueueCard
      kind="lessons"
      title="Lessons"
      count={count}
      glyph="新"
      text={text}
      action="Start Lessons"
      onStart={onStart}
      disabled={Math.min(count, allowance.available) === 0}
    />
  );
}

export function ReviewsCard({ count, nextReviewAt, onStart }: { count: number; nextReviewAt: number | null; onStart: () => void }) {
  const text = count > 0 ? "Due now. Keep them fresh." : nextReviewAt ? `Next review ${fromNow(nextReviewAt)}.` : "Nothing scheduled yet.";
  return (
    <QueueCard kind="reviews" title="Reviews" count={count} glyph="復" text={text} action="Start Reviews" onStart={onStart} />
  );
}
