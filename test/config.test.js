import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, cleanHost, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('cleanHost drops the scheme, the path and the spaces', () => {
  assert.equal(cleanHost(' http://192.168.1.50/ '), '192.168.1.50');
  assert.equal(cleanHost('https://hwam.local/index.html'), 'hwam.local');
  assert.equal(cleanHost('192.168.1.50:8080'), '192.168.1.50:8080');
  assert.equal(cleanHost(undefined), '');
});

test('normalizeConfig coerces numeric strings and never polls faster than once a minute', () => {
  assert.equal(normalizeConfig({ poll_frequency: '600' }).poll_frequency, 600);
  assert.equal(normalizeConfig({ poll_frequency: 5 }).poll_frequency, 60);
  assert.equal(normalizeConfig({ poll_frequency: 'abc' }).poll_frequency, 60);
});
