import { BookOpenCheck, ChevronRight, Flame, ListX } from "lucide-react";
import type { ReactNode } from "react";
import type { PracticeSet } from "../../shared/types.ts";

const SETS: { set: PracticeSet; label: string; icon: ReactNode }[] = [
  { set: "recent-lessons", label: "Recent Lessons", icon: <BookOpenCheck size={17} aria-hidden /> },
  { set: "recent-mistakes", label: "Recent Mistakes", icon: <ListX size={17} aria-hidden /> },
  { set: "burned", label: "Burned Items", icon: <Flame size={17} aria-hidden /> },
];

export function ExtraStudy({ counts, onPractice }: { counts: Record<PracticeSet, number>; onPractice: (set: PracticeSet) => void }) {
  return (
    <section className="widget extra-study">
      <h3>Extra Study</h3>
      <p className="muted">Practice outside your regular reviews. Answers here don't move SRS stages.</p>
      <ul>
        {SETS.map(({ set, label, icon }) => (
          <li key={set}>
            <button type="button" className="study-row" onClick={() => onPractice(set)} disabled={counts[set] === 0}>
              {icon}
              <span className="study-label">{label}</span>
              <span className="study-count">{counts[set]}</span>
              <ChevronRight size={16} aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
