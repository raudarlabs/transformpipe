import { createHash } from 'node:crypto';

/*
 * A memory of tokens already checked, for the MCP messages that touch no account.
 *
 * A connector reconnecting sends `initialize`, a notification and `tools/list`: fixed answers,
 * the same for everybody, and each used to look its token up in Postgres first. One client doing
 * that every five minutes kept Neon awake around the clock (December 2026, 266 handshakes a day
 * against 60 real calls). A token that passed the full check within the day is taken at its
 * word for those messages, and only those. `tools/call` asks the database every time, so
 * nothing that reads or changes an account is ever served from here.
 *
 * A day, not an hour, since 13 December 2026: with an hour, a connector that reconnects around
 * the clock paid one lookup an hour for nothing, and a token lives thirty days. What a revoked
 * token can still get within the day is the list of tools and the server's name, both printed in
 * the documentation. A token is never kept past its own expiry, a refusal is never kept at all
 * (a token issued a second ago must work), and the key is the token's hash, so a dump of this
 * map is not a list of credentials.
 *
 * In memory, per process: Vercel keeps a warm function alive between requests, and when it does
 * not, the cost is one lookup, which is where this started.
 */

export interface CallerCacheOptions {
  /** How long a checked token is trusted for static messages. */
  ttlMs?: number;
  /** Entries kept; past this the oldest goes. */
  max?: number;
}

export interface CallerCache<T> {
  get(token: string, now?: number): T | null;
  /** `expiresAt` is the token's own expiry in epoch milliseconds, when it has one. */
  set(token: string, value: T, expiresAt?: number | null, now?: number): void;
  drop(token: string): void;
  readonly size: number;
}

const keyOf = (token: string) => createHash('sha256').update(token).digest('hex');

export function createCallerCache<T>(options: CallerCacheOptions = {}): CallerCache<T> {
  const ttlMs = options.ttlMs ?? 24 * 60 * 60_000;
  const max = options.max ?? 1000;
  const entries = new Map<string, { value: T; until: number }>();

  return {
    get(token, now = Date.now()) {
      const key = keyOf(token);
      const entry = entries.get(key);

      if (!entry) {
        return null;
      }

      if (now >= entry.until) {
        entries.delete(key);

        return null;
      }

      return entry.value;
    },

    set(token, value, expiresAt = null, now = Date.now()) {
      const key = keyOf(token);
      const until = Math.min(now + ttlMs, expiresAt ?? Infinity);

      // Re-inserted so that insertion order is age order, which is what eviction reads.
      entries.delete(key);

      if (until <= now) {
        return;
      }

      while (entries.size >= max) {
        const oldest = entries.keys().next().value;

        if (oldest === undefined) {
          break;
        }

        entries.delete(oldest);
      }

      entries.set(key, { value, until });
    },

    drop(token) {
      entries.delete(keyOf(token));
    },

    get size() {
      return entries.size;
    },
  };
}
