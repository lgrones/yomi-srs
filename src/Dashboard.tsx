import { Flame, HeartPulse, LockOpen, RefreshCw, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import type { DashboardLists, PracticeSet, Summary } from "../shared/types.ts";
import { api } from "./api.ts";
import { ExtraStudy } from "./dashboard/ExtraStudy.tsx";
import { Forecast } from "./dashboard/Forecast.tsx";
import { ItemCloud } from "./dashboard/ItemCloud.tsx";
import { ItemSpread, KanjiProgressWidget } from "./dashboard/Progress.tsx";
import { LessonGroups } from "./dashboard/LessonGroups.tsx";
import { LessonsCard, ReviewsCard } from "./dashboard/Queues.tsx";
import { RecentMistakes } from "./dashboard/RecentMistakes.tsx";
import { Stories } from "./dashboard/Stories.tsx";
import { clockTime } from "./time.ts";

interface Props {
  onLessons: () => void;
  onReviews: () => void;
  onPractice: (set: PracticeSet) => void;
  onItem: (id: number) => void;
}

export function Dashboard({ onLessons, onReviews, onPractice, onItem }: Props) {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [lists, setLists] = useState<DashboardLists | null>(null);
  const [syncing, setSyncing] = useState(false);

  async function refresh() {
    const [nextSummary, nextLists] = await Promise.all([api.summary(), api.dashboard()]);
    setSummary(nextSummary);
    setLists(nextLists);
  }

  async function sync() {
    setSyncing(true);
    await api.sync();
    await refresh();
    setSyncing(false);
  }

  useEffect(() => {
    void refresh();
    void sync();
  }, []);

  if (!summary || !lists) return <p className="center muted">Loading…</p>;

  const syncLabel = summary.sync.error
    ? summary.sync.error
    : `${summary.sync.notes} notes${summary.sync.onWaniKani ? `, ${summary.sync.onWaniKani} on WaniKani` : ""}` +
      (summary.sync.at ? ` · synced ${clockTime(summary.sync.at)}` : "");

  return (
    <div className="dashboard">
      <header className="topbar">
        <h1 className="wordmark">
          WaniKani <span>Beyond</span>
        </h1>
        <nav className="topbar-queues" aria-label="Queues">
          <button type="button" className="count-pill" onClick={onLessons} disabled={Math.min(summary.lessons, summary.lessonAllowance.available) === 0}>
            <span className="count lessons">{summary.lessons}</span> Lessons
          </button>
          <button type="button" className="count-pill" onClick={onReviews} disabled={summary.reviews === 0}>
            <span className="count reviews">{summary.reviews}</span> Reviews
          </button>
        </nav>
        <button
          type="button"
          className={`link sync ${summary.sync.error && !syncing ? "error" : ""}`}
          onClick={() => void sync()}
          disabled={syncing}
          title={`Sync with Anki. ${syncLabel}`}
        >
          {summary.sync.error && !syncing ? (
            <TriangleAlert size={16} aria-hidden />
          ) : (
            <RefreshCw size={16} className={syncing ? "spin" : undefined} aria-hidden />
          )}
          <span className="sync-label">{syncing ? "Syncing…" : syncLabel}</span>
        </button>
      </header>

      {summary.wanikani?.error && (
        <p className="banner error">
          <TriangleAlert size={16} aria-hidden /> WaniKani: {summary.wanikani.error}. Mnemonics may be out of date.
        </p>
      )}

      <div className="row row-queues">
        <LessonsCard count={summary.lessons} allowance={summary.lessonAllowance} onStart={onLessons} />
        <ReviewsCard count={summary.reviews} nextReviewAt={summary.nextReviewAt} onStart={onReviews} />
        <Forecast forecast={summary.forecast} dueNow={summary.reviews} />
      </div>

      <div className="row row-study">
        <RecentMistakes items={lists.recentMistakes} onItem={onItem} />
        <ExtraStudy counts={lists.practice} onPractice={onPractice} />
      </div>

      <div className="row row-progress">
        <LessonGroups groups={summary.lessonGroups} />
        <div className="widget-stack">
          <Stories syncedAt={summary.sync.at} />
          <KanjiProgressWidget progress={summary.kanjiProgress} />
        </div>
        <ItemSpread spread={summary.spread} />
      </div>

      <div className="row row-clouds">
        <ItemCloud
          icon={<LockOpen size={18} aria-hidden />}
          title="Recently Unlocked"
          description="Words you mined or unlocked in the last 30 days."
          empty="Nothing new in the last 30 days."
          items={lists.recentlyUnlocked}
          onItem={onItem}
        />
        <ItemCloud
          icon={<HeartPulse size={18} aria-hidden />}
          title="Critical Condition Items"
          description="Apprentice items you get right less than 75% of the time."
          empty="Nothing critical. Nice."
          items={lists.critical}
          onItem={onItem}
        />
        <ItemCloud
          icon={<Flame size={18} aria-hidden />}
          title="Recently Burned"
          description="Items you burned in the last 30 days."
          empty="Nothing burned yet. Burning takes almost six months of right answers."
          items={lists.recentlyBurned}
          onItem={onItem}
        />
      </div>
    </div>
  );
}
