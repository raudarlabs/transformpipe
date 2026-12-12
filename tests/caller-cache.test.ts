import { describe, expect, it } from 'vitest';
import { createCallerCache } from '../server/caller-cache.js';
import { STATIC_METHODS } from '../server/mcp-traffic.js';

const HOUR = 60 * 60_000;

describe('createCallerCache', () => {
  it('remembers a checked token for an hour and no longer', () => {
    const cache = createCallerCache<string>();

    cache.set('token-a', 'alice', null, 1_000);

    expect(cache.get('token-a', 1_000 + HOUR - 1)).toBe('alice');
    expect(cache.get('token-a', 1_000 + HOUR)).toBeNull();
    expect(cache.size).toBe(0);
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

  it('a fresh check starts the hour again', () => {
    const cache = createCallerCache<string>();

    cache.set('token-a', 'alice', null, 0);
    cache.set('token-a', 'alice', null, HOUR - 1);

    expect(cache.get('token-a', HOUR + 10)).toBe('alice');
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

describe('STATIC_METHODS', () => {
  it('holds the handshake and the lists', () => {
    for (const method of ['initialize', 'ping', 'tools/list', 'resources/list', 'resources/read']) {
      expect(STATIC_METHODS.has(method)).toBe(true);
    }
  });

  it('never holds anything that reads or changes an account', () => {
    expect(STATIC_METHODS.has('tools/call')).toBe(false);
    expect([...STATIC_METHODS].some((method) => method.includes('call'))).toBe(false);
  });
});
