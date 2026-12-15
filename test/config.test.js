import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG, isConfigured } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), { ...DEFAULT_CONFIG });
});

test('normalizeConfig cleans the host and trims the text fields', () => {
  const config = normalizeConfig({ host: ' http://192.168.1.20/ ', username: ' me@x.fr ' });
  assert.equal(config.host, '192.168.1.20');
  assert.equal(config.username, 'me@x.fr');
});

test('normalizeConfig coerces and bounds the numbers', () => {
  assert.equal(normalizeConfig({ poll_frequency: '60' }).poll_frequency, 60);
  assert.equal(normalizeConfig({ poll_frequency: 1 }).poll_frequency, 10);
  assert.equal(normalizeConfig({ poll_frequency: 99999 }).poll_frequency, 300);
  assert.equal(normalizeConfig({ poll_frequency: 'abc' }).poll_frequency, 30);
  assert.equal(normalizeConfig({ battery_threshold: 500 }).battery_threshold, 99);
});

test('isConfigured needs the host and the account', () => {
  assert.equal(isConfigured(normalizeConfig()), false);
  assert.equal(isConfigured(normalizeConfig({ host: 'h', username: 'u', password: 'p' })), true);
});
