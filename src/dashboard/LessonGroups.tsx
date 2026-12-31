import { COMMON_RANK, UNCOMMON_RANK, USEFULNESS_GROUPS, USEFULNESS_LABELS, type Usefulness } from "../../shared/usefulness.ts";

const DESCRIPTION: Record<Usefulness, string> = {
  common: `Among the ${COMMON_RANK.toLocaleString("en")} most used`,
  uncommon: `Up to ${UNCOMMON_RANK.toLocaleString("en")}, and phrases`,
  rare: "Everything after that",
  "one-off": "Kanji that unlock a single word",
};

/** What is waiting in lessons, in the order it will be taught. */
export function LessonGroups({ groups }: { groups: Record<Usefulness, number> }) {
  const next = USEFULNESS_GROUPS.find((group) => groups[group] > 0);
  return (
    <section className="widget lesson-groups">
      <h3>Lesson Order</h3>
      <p className="muted">Most useful first, by how often words turn up in Japanese media.</p>
      <ol>
        {USEFULNESS_GROUPS.map((group) => (
          <li key={group} className={group === next ? "next" : undefined}>
            <span>
              <strong>{USEFULNESS_LABELS[group]}</strong>
              <span className="muted">{DESCRIPTION[group]}</span>
            </span>
            <span className="lesson-group-count">{groups[group]}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
