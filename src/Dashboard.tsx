import { useEffect, useState } from "react";
import { STAGE_GROUPS } from "../shared/srs.ts";
import type { Summary } from "../shared/types.ts";
import { api } from "./api.ts";

const STAGE_LABELS = { apprentice: "Apprentice", guru: "Guru", master: "Master", enlightened: "Enlightened", burned: "Burned" };

const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

function relative(at: number): string {
  const hours = Math.round((at - Date.now()) / 3_600_000);
  if (hours < 1) return "within the hour";
  if (hours < 24) return `in ${hours} h`;
  return `in ${Math.round(hours / 24)} days`;
}

export function Dashboard({ onLessons, onReviews }: { onLessons: () => void; onReviews: () => void }) {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [syncing, setSyncing] = useState(false);

  async function sync() {
    setSyncing(true);
    await api.sync();
    setSummary(await api.summary());
    setSyncing(false);
  }

  useEffect(() => {
    void api.summary().then(setSummary);
    void sync();
  }, []);

  if (!summary) return <p className="center muted">Loading…</p>;

  let cumulative = summary.reviews;
  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <h1>
          yomi<span>srs</span>
        </h1>
        <button type="button" className="link" onClick={() => void sync()} disabled={syncing}>
          {syncing
            ? "Syncing…"
            : summary.sync.error
              ? `⚠ ${summary.sync.error}`
              : `${summary.sync.notes} notes from Anki${summary.sync.at ? ` · ${time(summary.sync.at)}` : ""}`}
        </button>
      </header>

      <div className="queues">
        <button type="button" className="queue lessons" onClick={onLessons} disabled={summary.lessons === 0}>
          <span className="label">Lessons</span>
          <span className="count">{summary.lessons}</span>
        </button>
        <button type="button" className="queue reviews" onClick={onReviews} disabled={summary.reviews === 0}>
          <span className="label">Reviews</span>
          <span className="count">{summary.reviews}</span>
          {summary.reviews === 0 && summary.nextReviewAt && (
            <span className="next">next {relative(summary.nextReviewAt)}</span>
          )}
        </button>
      </div>

      <div className="stages">
        {STAGE_GROUPS.map((group) => (
          <div key={group} className={`stage ${group}`}>
            <span className="count">{summary.stages[group]}</span>
            <span className="label">{STAGE_LABELS[group]}</span>
          </div>
        ))}
      </div>

      <div className="panels">
        <section className="panel">
          <h3>Next 24 hours</h3>
          {summary.forecast.length === 0 ? (
            <p className="muted">Nothing scheduled.</p>
          ) : (
            <table className="forecast">
              <tbody>
                {summary.forecast.map(({ at, count }) => (
                  <tr key={at}>
                    <td>{time(at)}</td>
                    <td>+{count}</td>
                    <td className="muted">{(cumulative += count)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        {summary.locked > 0 && (
          <section className="panel">
            <h3>Locked</h3>
            <p>
              <strong>{summary.locked}</strong> words wait for a kanji WaniKani doesn't teach to reach Guru.
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
