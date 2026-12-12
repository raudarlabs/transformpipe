/*
 * What an MCP request is, decided before anything asks the database.
 *
 * Every message to /api/mcp used to start with `resolveCaller`, which looks the token up in
 * Postgres — the handshake's notification included, which gets an empty 202 and does nothing.
 * On Neon's free plan the database sleeps after five idle minutes and the plan counts the minutes
 * it is awake, so a connector reconnecting every few minutes kept it awake around the clock
 * (December 2026: 25–57 minutes of every hour). These helpers let the endpoint tell the messages
 * that need an account from the ones that do not, and say in the log which was which.
 */

export interface RpcLike {
  jsonrpc?: unknown;
  id?: unknown;
  method?: unknown;
}

/** The token in an `Authorization: Bearer …` header, or '' when there is none. */
export function bearerOf(header: string | undefined | null): string {
  const value = (header ?? '').trim();

  return value.startsWith('Bearer ') ? value.slice(7).trim() : '';
}

/**
 * A JSON-RPC notification: a well-formed message with a method and no `id`, which by the
 * protocol gets no answer at all. `id: null` is a request (an odd one), not a notification.
 */
export function isNotification(body: unknown): boolean {
  if (!body || typeof body !== 'object') {
    return false;
  }

  const message = body as RpcLike;

  return (
    message.jsonrpc === '2.0' &&
    typeof message.method === 'string' &&
    (!('id' in message) || message.id === undefined)
  );
}

/**
 * Who is calling, in a word for the log: enough to tell Claude from ChatGPT from a directory's
 * inspector when counting, nothing that identifies a person.
 */
export function clientOf(userAgent: string | undefined | null): string {
  const ua = (userAgent ?? '').trim();

  if (!ua) {
    return '-';
  }

  return ua.split(/\s+/)[0].replace(/[^\w./-]/g, '').slice(0, 40) || '-';
}

/**
 * One line per request, read back from Vercel's logs to count what the endpoint is asked and how
 * often that reaches the database. Never written to Postgres: a metric that wakes the database is
 * the problem it was added to measure.
 */
export function trafficLine(
  method: string,
  via: string,
  db: 'yes' | 'no',
  client: string,
  cache: 'hit' | 'miss' | '-' = '-'
): string {
  return `mcp method=${method || '-'} via=${via} db=${db} cache=${cache} client=${client}`;
}

/**
 * The messages whose answer is the same for every caller and reads nothing from an account: the
 * handshake, the liveness check, the list of tools and the card templates. For these a token that
 * was checked recently is enough — see `server/caller-cache.ts`. `tools/call` is not here and
 * must never be.
 */
export const STATIC_METHODS: ReadonlySet<string> = new Set([
  'initialize',
  'ping',
  'tools/list',
  'resources/list',
  'resources/templates/list',
  'resources/read',
]);
