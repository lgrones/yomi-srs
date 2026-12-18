const HOUR = 3_600_000;

export const clockTime = (at: number) => new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export const weekday = (at: number) => new Date(at).toLocaleDateString([], { weekday: "short" });

/** "within the hour", "in 3 h, at 01:00", "in 2 days". */
export function fromNow(at: number): string {
  const hours = Math.round((at - Date.now()) / HOUR);
  if (hours < 1) return "within the hour";
  if (hours < 24) return `in ${hours} h, at ${clockTime(at)}`;
  return `in ${Math.round(hours / 24)} days`;
}

/** Midnight of the local day `at` falls on. */
export function startOfDay(at: number): number {
  const date = new Date(at);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}
