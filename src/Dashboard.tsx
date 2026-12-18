import { BookOpen, RefreshCw, Repeat, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { STAGE_GROUPS } from "../shared/srs.ts";
import type { Summary } from "../shared/types.ts";
import { api } from "./api.ts";

const STAGE_LABELS = { apprentice: "Apprentice", guru: "Guru", master: "Master", enlightened: "Enlightened", burned: "Burned" };

const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

function relative(at: number): string {
  const hours = Math.round((at - Date.now()) / 3_600_000);
  if (hours < 1) return "within the hour";
  if (hours < 24) return `in ${hours} h, at ${time(at)}`;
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

  const busiestHour = Math.max(1, ...summary.forecast.map((f) => f.count));
  let cumulative = summary.reviews;

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <h1>
          yomi<span>srs</span>
        </h1>
        <button
          type="button"
          className={`link sync ${summary.sync.error && !syncing ? "error" : ""}`}
          onClick={() => void sync()}
          disabled={syncing}
          title="Sync with Anki"
        >
          {syncing ? (
            <>
              <RefreshCw size={15} className="spin" aria-hidden /> Syncing with Anki
            </>
          ) : summary.sync.error ? (
            <>
              <TriangleAlert size={15} aria-hidden /> {summary.sync.error}
            </>
          ) : (
            <>
              <RefreshCw size={15} aria-hidden /> {summary.sync.notes} notes
              {summary.sync.onWaniKani ? `, ${summary.sync.onWaniKani} on WaniKani` : ""}
              {summary.sync.at ? ` · ${time(summary.sync.at)}` : ""}
            </>
          )}
        </button>
      </header>

      {summary.wanikani?.error && (
        <p className="sync error wk-error">
          <TriangleAlert size={15} aria-hidden /> WaniKani: {summary.wanikani.error}. Mnemonics may be out of date.
        </p>
      )}

      <div className="queues">
        <button type="button" className="queue lessons" onClick={onLessons} disabled={summary.lessons === 0}>
          <span className="label">
            <BookOpen size={18} aria-hidden /> Lessons
          </span>
          <span className="count">{summary.lessons}</span>
          {summary.lessons === 0 && <span className="next">All caught up</span>}
        </button>
        <button type="button" className="queue reviews" onClick={onReviews} disabled={summary.reviews === 0}>
          <span className="label">
            <Repeat size={18} aria-hidden /> Reviews
          </span>
          <span className="count">{summary.reviews}</span>
          {summary.reviews === 0 && (
            <span className="next">{summary.nextReviewAt ? `Next ${relative(summary.nextReviewAt)}` : "Nothing scheduled"}</span>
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
            <p className="muted">Nothing scheduled. Do some lessons to fill it.</p>
          ) : (
            <table className="forecast">
              <tbody>
                {summary.forecast.map(({ at, count }) => (
                  <tr key={at}>
                    <td className="when">{time(at)}</td>
                    <td className="bar-cell">
                      <span className="bar" style={{ width: `${(count / busiestHour) * 100}%` }} />
                    </td>
                    <td className="added">+{count}</td>
                    <td className="total muted">{(cumulative += count)}</td>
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
