import { describe, expect, it } from 'vitest';
import { createCallerCache } from '../server/caller-cache.js';
import { readsAccount } from '../server/mcp-traffic.js';

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;

describe('createCallerCache', () => {
  it('remembers a checked token for a day and no longer', () => {
    const cache = createCallerCache<string>();

    cache.set('token-a', 'alice', null, 1_000);

    expect(cache.get('token-a', 1_000 + HOUR)).toBe('alice');
    expect(cache.get('token-a', 1_000 + DAY - 1)).toBe('alice');
    expect(cache.get('token-a', 1_000 + DAY)).toBeNull();
    expect(cache.size).toBe(0);
  });

  it('keeps it for as long as it is told to', () => {
    const cache = createCallerCache<string>({ ttlMs: HOUR });

    cache.set('token-a', 'alice', null, 0);

    expect(cache.get('token-a', HOUR - 1)).toBe('alice');
    expect(cache.get('token-a', HOUR)).toBeNull();
  });

  it('never outlives the token itself', () => {
    const cache = createCallerCache<string>();

    cache.set('token-a', 'alice', 5_000, 1_000);

    expect(cache.get('token-a', 4_999)).toBe('alice');
    expect(cache.get('token-a', 5_000)).toBeNull();
  });

  it('does not keep a token that has already expired', () => {
    const cache = createCallerCache<string>();

    cache.set('token-a', 'alice', 900, 1_000);

    expect(cache.get('token-a', 1_000)).toBeNull();
    expect(cache.size).toBe(0);
  });

  it('knows nothing about a token nobody checked', () => {
    const cache = createCallerCache<string>();

    cache.set('token-a', 'alice', null, 0);

    expect(cache.get('token-b', 0)).toBeNull();
  });

  it('forgets a token on request', () => {
    const cache = createCallerCache<string>();

    cache.set('token-a', 'alice', null, 0);
    cache.drop('token-a');

    expect(cache.get('token-a', 0)).toBeNull();
  });

  it('a fresh check starts the day again', () => {
    const cache = createCallerCache<string>();

    cache.set('token-a', 'alice', null, 0);
    cache.set('token-a', 'alice', null, DAY - 1);

    expect(cache.get('token-a', DAY + 10)).toBe('alice');
  });

  it('drops the oldest when full, and a refreshed entry is not the oldest', () => {
    const cache = createCallerCache<string>({ max: 2 });

    cache.set('a', 'A', null, 0);
    cache.set('b', 'B', null, 1);
    cache.set('a', 'A', null, 2);
    cache.set('c', 'C', null, 3);

    expect(cache.size).toBe(2);
    expect(cache.get('b', 4)).toBeNull();
    expect(cache.get('a', 4)).toBe('A');
    expect(cache.get('c', 4)).toBe('C');
  });

  it('refreshing an entry in a full cache pushes nobody out', () => {
    const cache = createCallerCache<string>({ max: 2 });

    cache.set('a', 'A', null, 0);
    cache.set('b', 'B', null, 1);
    cache.set('b', 'B', null, 2);

    expect(cache.size).toBe(2);
    expect(cache.get('a', 3)).toBe('A');
  });
});

describe('readsAccount', () => {
  it('is true of a tool call and of nothing else', () => {
    expect(readsAccount('tools/call')).toBe(true);
  });

  it('is false of the handshake and the lists', () => {
    for (const method of ['initialize', 'ping', 'tools/list', 'resources/list', 'resources/read']) {
      expect(readsAccount(method)).toBe(false);
    }
  });

  it('is false of a method this server has never heard of', () => {
    expect(readsAccount('server/discover')).toBe(false);
    expect(readsAccount('')).toBe(false);
  });

  it('does not take a near miss for a tool call', () => {
    expect(readsAccount('tools/call ')).toBe(false);
    expect(readsAccount('Tools/Call')).toBe(false);
  });
});
