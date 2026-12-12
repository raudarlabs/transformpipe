/*
 * Page views, held until the database is awake anyway.
 *
 * Every view used to be its own insert, and on Neon's free plan an insert into a sleeping
 * database is five minutes of compute: 130 views a day woke it 130 times to add one to a number
 * nobody reads to the minute. They are added up here instead and written in one go — when
 * something else has just used the database (a tool call, the hourly cron), or when the oldest
 * of them has waited an hour.
 *
 * The price is honest: counts held by a process that Vercel retires before the next write are
 * lost, so a day's views can read a little low. They are daily totals for the owner, not a
 * ledger. The day is fixed when the view happens, not when it is written, so a view at 23:59
 * does not move to tomorrow.
 */

export interface TallyRow {
  event: string;
  key: string;
  lang: string;
  source: string;
  campaign: string;
}

export interface TallyCount extends TallyRow {
  /** UTC, `YYYY-MM-DD`. */
  day: string;
  count: number;
}

export interface TallyBuffer {
  add(row: TallyRow, now?: number): void;
  /** Whether the oldest held count has waited long enough to be written on its own. */
  due(now?: number): boolean;
  /** Everything held, emptied out. */
  drain(): TallyCount[];
  readonly size: number;
}

const SEP = '\u0000';

export function createTallyBuffer(options: { maxAgeMs?: number; max?: number } = {}): TallyBuffer {
  const maxAgeMs = options.maxAgeMs ?? 60 * 60_000;
  const max = options.max ?? 2000;
  const held = new Map<string, TallyCount>();
  let oldest: number | null = null;

  return {
    add(row, now = Date.now()) {
      const day = new Date(now).toISOString().slice(0, 10);
      const id = [day, row.event, row.key, row.lang, row.source, row.campaign].join(SEP);
      const seen = held.get(id);

      if (seen) {
        seen.count += 1;
      } else if (held.size < max) {
        // Bounded: past this a flood of distinct keys is dropped rather than growing the map.
        held.set(id, { ...row, day, count: 1 });
      }

      oldest ??= now;
    },

    due(now = Date.now()) {
      return oldest !== null && now - oldest >= maxAgeMs;
    },

    drain() {
      const all = [...held.values()];

      held.clear();
      oldest = null;

      return all;
    },

    get size() {
      return held.size;
    },
  };
}
