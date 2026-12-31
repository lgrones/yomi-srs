import { BookOpen, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { DAILY_LESSONS } from "../../shared/srs.ts";
import type { StoryStatus } from "../../shared/types.ts";
import { api } from "../api.ts";

const WRITE_COUNT = 3 * DAILY_LESSONS;
const POLL_EVERY = 2000;

function aheadText({ lessonsAhead, lessons }: StoryStatus): string {
  if (lessons === 0) return "No lessons waiting.";
  if (lessonsAhead === lessons) return "Every waiting lesson has a story.";
  if (lessonsAhead === 0) return "Your next lesson has no story yet.";
  const days = Math.floor(lessonsAhead / DAILY_LESSONS);
  const pace = days === 0 ? "less than a day" : days === 1 ? "about a day" : `about ${days} days`;
  return `Your next ${lessonsAhead} ${lessonsAhead === 1 ? "lesson has a story" : "lessons have stories"}: ${pace} at ${DAILY_LESSONS} a day.`;
}

/** How many lessons are left before one without a story, and the button that has Claude write more. */
export function Stories({ syncedAt }: { syncedAt: number | null }) {
  const [status, setStatus] = useState<StoryStatus | null>(null);
  const [error, setError] = useState(false);
  const writing = status?.writing ?? null;

  // A sync can bring in new words without a story.
  useEffect(() => {
    api.stories().then(setStatus, () => setError(true));
  }, [syncedAt]);

  useEffect(() => {
    if (!writing) return;
    const timer = setTimeout(() => {
      api.stories().then(
        (next) => {
          setStatus(next);
          setError(false);
        },
        () => {
          setError(true);
          setStatus((current) => current && { ...current, writing: null });
        },
      );
    }, POLL_EVERY);
    return () => clearTimeout(timer);
  }, [writing]);

  async function write() {
    setError(false);
    try {
      setStatus(await api.writeStories(WRITE_COUNT));
    } catch {
      setError(true);
    }
  }

  const low = status !== null && status.lessonsAhead < Math.min(DAILY_LESSONS, status.lessons);
  const share = !status || status.lessons === 0 ? 1 : status.lessonsAhead / status.lessons;
  const count = Math.min(WRITE_COUNT, status?.missing ?? 0);

  return (
    <section className={`widget stories ${low ? "low" : ""}`}>
      <header className="widget-head">
        <h3>
          <BookOpen size={18} aria-hidden /> Stories
        </h3>
        {status && (
          <span className="muted">
            {status.lessonsAhead}/{status.lessons} lessons
          </span>
        )}
      </header>
      {status && (
        <>
          <div
            className="progress-track"
            role="progressbar"
            aria-label="Lessons before one without a story"
            aria-valuemin={0}
            aria-valuemax={status.lessons}
            aria-valuenow={status.lessonsAhead}
          >
            <span style={{ width: `${share * 100}%` }} />
          </div>
          <p className="progress-note">{aheadText(status)}</p>
          {status.missing > 0 && (
            <button type="button" className="stories-write" onClick={() => void write()} disabled={writing !== null}>
              {writing ? `Writing… ${writing.saved}/${writing.total || count}` : `Write ${count} more`}
            </button>
          )}
        </>
      )}
      {!writing && status !== null && status.failed > 0 && (
        <p className="stories-error">
          <TriangleAlert size={14} aria-hidden /> {status.failed} couldn't be written. Try again; the server log says why.
        </p>
      )}
      {error && (
        <p className="stories-error">
          <TriangleAlert size={14} aria-hidden /> Couldn't reach the server.
        </p>
      )}
    </section>
  );
}
