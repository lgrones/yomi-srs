import { ChevronLeft, ChevronRight, ExternalLink, ListX } from "lucide-react";
import { useEffect, useState } from "react";
import type { QuickItem } from "../../shared/types.ts";

/** Flashcards of the last day's mistakes: answer hidden until you reveal it. A/D flip through, S reveals. */
export function RecentMistakes({ items, onItem }: { items: QuickItem[]; onItem: (id: number) => void }) {
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const item = items[index];

  const go = (step: number) => {
    setIndex((i) => (i + step + items.length) % items.length);
    setRevealed(false);
  };

  useEffect(() => {
    if (items.length === 0) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === "a") go(-1);
      else if (event.key === "d") go(1);
      else if (event.key === "s") setRevealed((r) => !r);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <section className="widget mistakes-widget">
      <h3>
        <ListX size={18} aria-hidden /> Recent Mistakes
      </h3>
      {!item ? (
        <p className="muted empty-note">No mistakes in the last 24 hours.</p>
      ) : (
        <>
          <div className={`flashcard ${item.kind}`}>
            <button type="button" className="flashcard-open" onClick={() => onItem(item.id)} title="Open item">
              <ExternalLink size={17} aria-hidden />
              <span className="sr-only">Open {item.characters}</span>
            </button>
            <button type="button" className="flashcard-face" onClick={() => setRevealed(!revealed)} aria-pressed={revealed}>
              <span className="flashcard-characters" lang="ja">
                {item.characters}
              </span>
              <span className={`flashcard-answer ${revealed ? "revealed" : ""}`}>
                <span>{item.meaning}</span>
                {item.reading && <span lang="ja">{item.reading}</span>}
              </span>
            </button>
          </div>
          <footer className="flashcard-nav">
            <span className="keys" aria-hidden>
              <kbd>A</kbd>
              <kbd>S</kbd>
              <kbd>D</kbd>
            </span>
            <span className="pager">
              <button type="button" className="link" onClick={() => go(-1)} aria-label="Previous">
                <ChevronLeft size={18} aria-hidden />
              </button>
              {index + 1}/{items.length}
              <button type="button" className="link" onClick={() => go(1)} aria-label="Next">
                <ChevronRight size={18} aria-hidden />
              </button>
            </span>
          </footer>
        </>
      )}
    </section>
  );
}
