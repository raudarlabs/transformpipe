import { describe, expect, it } from 'vitest';
import { bearerOf, clientOf, isNotification, trafficLine } from '../server/mcp-traffic.js';

describe('bearerOf', () => {
  it('takes the token out of the header', () => {
    expect(bearerOf('Bearer abc.def')).toBe('abc.def');
    expect(bearerOf('  Bearer   tp_live_x  ')).toBe('tp_live_x');
  });

  it('is empty without a bearer token', () => {
    expect(bearerOf(undefined)).toBe('');
    expect(bearerOf('')).toBe('');
    expect(bearerOf('Bearer ')).toBe('');
    expect(bearerOf('Basic dXNlcjpwYXNz')).toBe('');
  });
});

describe('isNotification', () => {
  it('is a well-formed message with a method and no id', () => {
    expect(isNotification({ jsonrpc: '2.0', method: 'notifications/initialized' })).toBe(true);
    expect(isNotification({ jsonrpc: '2.0', method: 'notifications/initialized', id: undefined })).toBe(true);
  });

  it('is not a request, even one whose id is null or zero', () => {
    expect(isNotification({ jsonrpc: '2.0', method: 'initialize', id: 1 })).toBe(false);
    expect(isNotification({ jsonrpc: '2.0', method: 'ping', id: 0 })).toBe(false);
    expect(isNotification({ jsonrpc: '2.0', method: 'ping', id: null })).toBe(false);
  });

  it('is not anything malformed', () => {
    expect(isNotification(null)).toBe(false);
    expect(isNotification('notifications/initialized')).toBe(false);
    expect(isNotification({ method: 'notifications/initialized' })).toBe(false);
    expect(isNotification({ jsonrpc: '1.0', method: 'notifications/initialized' })).toBe(false);
    expect(isNotification({ jsonrpc: '2.0' })).toBe(false);
  });
});

describe('clientOf', () => {
  it('keeps the first product token and nothing personal', () => {
    expect(clientOf('Claude-User/1.0 (+https://claude.ai)')).toBe('Claude-User/1.0');
    expect(clientOf('openai-mcp/1.0.0')).toBe('openai-mcp/1.0.0');
  });

  it('says so when there is nothing to go on', () => {
    expect(clientOf(undefined)).toBe('-');
    expect(clientOf('   ')).toBe('-');
    expect(clientOf('()')).toBe('-');
  });

  it('is short', () => {
    expect(clientOf('x'.repeat(200))).toHaveLength(40);
  });
});

describe('trafficLine', () => {
  it('is one greppable line', () => {
    expect(trafficLine('tools/list', 'oauth', 'no', 'openai-mcp/1.0.0', 'hit', 'a1b2')).toBe(
      'mcp method=tools/list via=oauth db=no cache=hit client=openai-mcp/1.0.0 inst=a1b2'
    );
  });

  it('puts a dash where there is nothing to say', () => {
    expect(trafficLine('', 'none', 'no', '-')).toBe(
      'mcp method=- via=none db=no cache=- client=- inst=-'
    );
  });
});
