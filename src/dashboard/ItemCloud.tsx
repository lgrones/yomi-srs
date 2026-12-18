import type { ReactNode } from "react";
import type { QuickItem } from "../../shared/types.ts";

interface Props {
  icon: ReactNode;
  title: string;
  description: string;
  empty: string;
  items: QuickItem[];
  onItem: (id: number) => void;
}

export function ItemCloud({ icon, title, description, empty, items, onItem }: Props) {
  return (
    <section className="widget item-cloud">
      <h3>
        {icon} {title}
      </h3>
      <p className="muted">{description}</p>
      {items.length === 0 ? (
        <p className="empty-note">{empty}</p>
      ) : (
        <div className="cloud">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              lang="ja"
              className={`cloud-chip ${item.kind}`}
              onClick={() => onItem(item.id)}
              title={item.reading ? `${item.meaning} · ${item.reading}` : item.meaning}
            >
              {item.characters}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
