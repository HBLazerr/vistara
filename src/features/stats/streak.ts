/** Local calendar day, so a streak follows the user's own midnight. */
export function dayKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function previousDay(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  // Calendar arithmetic, not minus 24h: days are 23 or 25 hours long at clock changes.
  return dayKey(new Date(y!, m! - 1, d! - 1, 12).getTime());
}

/** Consecutive days ending today, or yesterday if nothing has been reviewed yet today. */
export function currentStreak(days: ReadonlySet<string>, now: number): number {
  let day = dayKey(now);
  if (!days.has(day)) day = previousDay(day);
  let n = 0;
  while (days.has(day)) {
    n++;
    day = previousDay(day);
  }
  return n;
}

export function longestStreak(days: ReadonlySet<string>): number {
  let best = 0;
  let run = 0;
  let last = '';
  for (const day of [...days].sort()) {
    run = last && previousDay(day) === last ? run + 1 : 1;
    best = Math.max(best, run);
    last = day;
  }
  return best;
}
