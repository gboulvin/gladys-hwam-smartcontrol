import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PHASE,
  SAFETY_ALARMS,
  createStoveClient,
  decodeAlarms,
  parseStoveData,
} from '../src/stove.js';
import { RAW_DATA, createFakeStove } from './fake-stove.js';

test('parseStoveData converts hundredths and decodes the values', () => {
  const data = parseStoveData(RAW_DATA);
  assert.equal(data.stoveTemperature, 250);
  assert.equal(data.roomTemperature, 22); // 21.50 rounded
  assert.equal(data.oxygen, 13);
  assert.equal(data.burnLevel, 3);
  assert.equal(data.minutesToRefuel, 90);
  assert.equal(data.firmware, '2.4.1');
  assert.equal(data.nightLowering, false);
  assert.equal(data.refillAlarm, false);
});

test('the raw phases map to the four phases, the three burn steps collapsing', () => {
  const phases = [0, 1, 2, 3, 4, 5].map((phase) => parseStoveData({ ...RAW_DATA, phase }).phase);
  assert.deepEqual(phases, [
    PHASE.IGNITION,
    PHASE.BURN,
    PHASE.BURN,
    PHASE.BURN,
    PHASE.GLOW,
    PHASE.STANDBY,
  ]);
});

test('parseStoveData refuses an answer that is not stove data', () => {
  assert.throws(() => parseStoveData({ ...RAW_DATA, phase: 9 }), /phase/);
  assert.throws(() => parseStoveData({ ...RAW_DATA, oxygen_level: undefined }), /Missing/);
});

test('night lowering counts as active for the raw values 2 and 3', () => {
  assert.equal(parseStoveData({ ...RAW_DATA, night_lowering: 2 }).nightLowering, true);
  assert.equal(parseStoveData({ ...RAW_DATA, night_lowering: 3 }).nightLowering, true);
});

test('decodeAlarms lists the set bits, without duplicates', () => {
  assert.deepEqual(decodeAlarms(0, SAFETY_ALARMS), []);
  assert.deepEqual(decodeAlarms(1 << 10, SAFETY_ALARMS), ['Chimney Overheat']);
  // Bits 0 and 1 are both "Valve Fault".
  assert.deepEqual(decodeAlarms(0b11, SAFETY_ALARMS), ['Valve Fault']);
});

test('the client reads the data and the identification', async () => {
  const fake = createFakeStove();
  const client = createStoveClient('stove.local', fake.fetch);
  assert.equal((await client.getData()).stoveTemperature, 250);
  assert.deepEqual(await client.getIdentification(), {
    name: 'My HWAM',
    ip: '192.168.1.50',
    mdns: 'HWAM-1234',
  });
});

test('the client sends the commands the way the stove expects them', async () => {
  const fake = createFakeStove();
  const client = createStoveClient('stove.local', fake.fetch);
  await client.start();
  await client.setBurnLevel(4);
  await client.setNightLowering(true);
  await client.setNightLowering(false);
  await client.setTime(new Date(2026, 0, 31, 8, 5, 9));
  assert.deepEqual(fake.requests, [
    { path: '/start', method: 'GET', body: undefined },
    { path: '/set_burn_level', method: 'POST', body: { level: 4 } },
    { path: '/set_night_lowering_on', method: 'GET', body: undefined },
    { path: '/set_night_lowering_off', method: 'GET', body: undefined },
    {
      path: '/set_time',
      method: 'POST',
      // January is month 0 for the stove.
      body: { year: 2026, month: 0, day: 31, hours: 8, minutes: 5, seconds: 9 },
    },
  ]);
});

test('a refused command and an unreachable stove are errors', async () => {
  const fake = createFakeStove();
  const client = createStoveClient('stove.local', fake.fetch);
  fake.refuse = true;
  await assert.rejects(client.start(), /refused/);
  fake.down = true;
  await assert.rejects(client.getData());
  await assert.rejects(createStoveClient('', fake.fetch).getData(), /No stove address/);
});
