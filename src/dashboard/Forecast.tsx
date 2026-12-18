import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { clockTime, startOfDay, weekday } from "../time.ts";

const DAY = 24 * 3_600_000;

interface Day {
  start: number;
  count: number;
  hours: { at: number; count: number }[];
}

/** Next 24 hours as the headline, then one row per day for the week, each foldable into its hours. */
export function Forecast({ forecast, dueNow }: { forecast: { at: number; count: number }[]; dueNow: number }) {
  const [open, setOpen] = useState<number | null>(null);
  const now = Date.now();
  const today = startOfDay(now);

  const days: Day[] = Array.from({ length: 7 }, (_, i) => ({ start: today + i * DAY, count: 0, hours: [] }));
  for (const entry of forecast) {
    const day = days.find((d) => entry.at >= d.start && entry.at < d.start + DAY);
    if (!day) continue;
    day.count += entry.count;
    day.hours.push(entry);
  }

  const next24 = forecast.filter((f) => f.at <= now + DAY).reduce((sum, f) => sum + f.count, 0);
  const busiest = Math.max(1, ...days.map((d) => d.count));
  let total = dueNow;

  return (
    <section className="widget forecast-widget">
      <header className="forecast-head">
        <span className="muted">Next 24 Hours:</span>
        <strong>
          +{next24} {next24 === 1 ? "Item" : "Items"}
        </strong>
      </header>
      <ul className="forecast-days">
        {days.map((day, i) => {
          total += day.count;
          const expanded = open === day.start;
          return (
            <li key={day.start}>
              <button
                type="button"
                className={`forecast-day ${day.count === 0 ? "none" : ""}`}
                onClick={() => setOpen(expanded ? null : day.start)}
                disabled={day.count === 0}
                aria-expanded={expanded}
              >
                <span className="day-name">{i === 0 ? "Today" : weekday(day.start)}</span>
                <span className="day-bar">
                  <span style={{ width: `${(day.count / busiest) * 100}%` }} />
                </span>
                <span className="day-added">(+{day.count})</span>
                <span className="day-total">{total}</span>
                <ChevronRight size={15} className="day-chevron" aria-hidden />
              </button>
              {expanded && (
                <ul className="forecast-hours">
                  {day.hours.map((hour) => (
                    <li key={hour.at}>
                      <span>{clockTime(hour.at)}</span>
                      <span className="day-added">+{hour.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
