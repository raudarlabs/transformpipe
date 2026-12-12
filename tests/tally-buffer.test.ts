import { describe, expect, it } from 'vitest';
import { createTallyBuffer } from '../server/tally-buffer.js';

const view = (key: string) => ({ event: 'view', key, lang: 'en', source: 'direct', campaign: '' });
const at = (iso: string) => new Date(iso).getTime();

describe('createTallyBuffer', () => {
  it('adds the same view up and keeps different ones apart', () => {
    const held = createTallyBuffer();
    const now = at('2026-12-12T10:00:00Z');

    held.add(view('/'), now);
    held.add(view('/'), now + 1);
    held.add(view('/docs'), now + 2);
    held.add({ ...view('/'), lang: 'de' }, now + 3);

    expect(held.drain()).toEqual([
      { ...view('/'), day: '2026-12-12', count: 2 },
      { ...view('/docs'), day: '2026-12-12', count: 1 },
      { ...view('/'), lang: 'de', day: '2026-12-12', count: 1 },
    ]);
  });

  it('counts a view on the UTC day it happened, not the day it is written', () => {
    const held = createTallyBuffer();

    held.add(view('/'), at('2026-12-12T23:59:59Z'));
    held.add(view('/'), at('2026-12-13T00:00:01Z'));

    expect(held.drain().map((row) => [row.day, row.count])).toEqual([
      ['2026-12-12', 1],
      ['2026-12-13', 1],
    ]);
  });

  it('is due an hour after the oldest view, not the newest', () => {
    const held = createTallyBuffer();
    const start = at('2026-12-12T10:00:00Z');

    expect(held.due(start)).toBe(false);

    held.add(view('/'), start);
    held.add(view('/docs'), start + 59 * 60_000);

    expect(held.due(start + 60 * 60_000 - 1)).toBe(false);
    expect(held.due(start + 60 * 60_000)).toBe(true);
  });

  it('is empty and not due after it is drained', () => {
    const held = createTallyBuffer();
    const start = at('2026-12-12T10:00:00Z');

    held.add(view('/'), start);
    held.drain();

    expect(held.size).toBe(0);
    expect(held.drain()).toEqual([]);
    expect(held.due(start + 5 * 60 * 60_000)).toBe(false);
  });

  it('stops taking new keys when full but still counts the ones it has', () => {
    const held = createTallyBuffer({ max: 2 });

    held.add(view('/a'), 0);
    held.add(view('/b'), 0);
    held.add(view('/c'), 0);
    held.add(view('/a'), 0);

    expect(held.drain().map((row) => [row.key, row.count])).toEqual([
      ['/a', 2],
      ['/b', 1],
    ]);
  });
});
