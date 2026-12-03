import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  buildDiscoveredDevices,
  createPoller,
  findBlueprintByDevice,
} from '../src/devices/index.js';
import { FEATURE, TRIGGERS, lastReading, resetStoveState, stove } from '../src/devices/stove.js';
import { normalizeConfig } from '../src/config.js';
import { mockStove } from './fake-stove.js';

const config = normalizeConfig({ host: 'stove.local' });

beforeEach(() => resetStoveState());

test('Gladys accepts the discovery payload, built on the id the module reports', async (t) => {
  mockStove(t);
  const gladys = createFakeGladys();
  const devices = await buildDiscoveredDevices(gladys, config);
  await gladys.publishDiscoveredDevices(devices);
  assert.equal(gladys.fake.discoveredDevices.length, 1);
  // The mDNS name, not the address: the address can change, the id never.
  assert.equal(devices[0].external_id, gladys.externalIds('stove', 'hwam-1234').device);
});

test('every feature carries the columns Gladys needs to create it', async (t) => {
  mockStove(t);
  const [device] = await buildDiscoveredDevices(createFakeGladys(), config);
  for (const feature of device.features) {
    const where = feature.name ?? feature.external_id;
    assert.ok(feature.name, `${where}: name`);
    assert.ok(Number.isFinite(feature.min) && Number.isFinite(feature.max), `${where}: range`);
    assert.ok(feature.min <= feature.max, `${where}: min must not exceed max`);
    assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
    assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
  }
});

test('discovery fails when the stove cannot be reached, instead of guessing an id', async (t) => {
  const fake = mockStove(t);
  fake.down = true;
  await assert.rejects(buildDiscoveredDevices(createFakeGladys(), config));
});

test('a poll publishes every value of the stove', async (t) => {
  mockStove(t);
  const gladys = createFakeGladys();
  const [device] = await buildDiscoveredDevices(gladys, config);
  await stove.onPoll(gladys, config);
  const ids = gladys.externalIds('stove', 'hwam-1234');
  const last = (key) => gladys.fake.lastState(ids.feature(key));
  assert.equal(last(FEATURE.STOVE_TEMPERATURE), 250);
  assert.equal(last(FEATURE.ROOM_TEMPERATURE), 22);
  assert.equal(last(FEATURE.BURN_LEVEL), 3);
  assert.equal(last(FEATURE.SAFETY_ALARM), 0);
  assert.equal(last(FEATURE.MINUTES_TO_REFUEL), 90);
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.equal(findBlueprintByDevice(gladys, device), stove);
});

test('the poller honours the refresh interval of the config', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 0 });
  const fake = mockStove(t);
  const gladys = createFakeGladys();
  const [device] = await buildDiscoveredDevices(gladys, config);
  const pollDevice = createPoller();
  const slow = normalizeConfig({ host: 'stove.local', poll_frequency: 300 });
  assert.equal(await pollDevice(gladys, device, slow), true);
  t.mock.timers.tick(60_000);
  assert.equal(await pollDevice(gladys, device, slow), false, 'skipped: not due');
  t.mock.timers.tick(240_000);
  assert.equal(await pollDevice(gladys, device, slow), true);
  assert.equal(fake.requests.filter((r) => r.path === '/get_stove_data').length, 2);
});

test('the first read fires no trigger, then each transition fires its own', async (t) => {
  const fake = mockStove(t, { refill_alarm: 0 });
  const gladys = createFakeGladys();
  await buildDiscoveredDevices(gladys, config);
  await stove.onPoll(gladys, config);
  assert.equal(gladys.fake.sceneEvents.length, 0);

  // Chimney overheat (bit 10), refuel request, phase burn (2) -> glow (4).
  Object.assign(fake.data, { safety_alarms: 1 << 10, refill_alarm: 1, phase: 4 });
  await stove.onPoll(gladys, config);
  const events = Object.fromEntries(gladys.fake.sceneEvents.map((e) => [e.key, e.data]));
  const device = gladys.externalIds('stove', 'hwam-1234').device;
  assert.deepEqual(events[TRIGGERS.SAFETY_ALARM], { device, alarms: 'Chimney Overheat' });
  assert.deepEqual(events[TRIGGERS.REFILL_NEEDED], { device, stove_temperature: 250 });
  assert.deepEqual(events[TRIGGERS.PHASE_CHANGED], {
    device,
    phase: 'glow',
    previous_phase: 'burn',
  });

  // Same state again: nothing new.
  const fired = gladys.fake.sceneEvents.length;
  await stove.onPoll(gladys, config);
  assert.equal(gladys.fake.sceneEvents.length, fired);
});

test('an outage fires stove_offline once, and the status goes back on recovery', async (t) => {
  const fake = mockStove(t);
  const gladys = createFakeGladys();
  await buildDiscoveredDevices(gladys, config);
  await stove.onPoll(gladys, config);
  fake.down = true;
  await assert.rejects(stove.onPoll(gladys, config));
  await assert.rejects(stove.onPoll(gladys, config));
  const offline = gladys.fake.sceneEvents.filter((e) => e.key === TRIGGERS.STOVE_OFFLINE);
  assert.equal(offline.length, 1, 'one event per outage');
  assert.equal(gladys.fake.connectionStatus.connected, false);
  fake.down = false;
  await stove.onPoll(gladys, config);
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.ok(lastReading());
});

test('onSetValue drives the burn level, the night lowering and the ignition button', async (t) => {
  const fake = mockStove(t);
  const gladys = createFakeGladys();
  const [device] = await buildDiscoveredDevices(gladys, config);
  const feature = (key) => device.features.find((f) => f.external_id.endsWith(key));
  fake.requests.length = 0;
  const set = (key, value) => stove.onSetValue(gladys, { feature: feature(key), value, config });

  await set(FEATURE.BURN_LEVEL, 9); // clamped to the maximum
  await set(FEATURE.NIGHT_LOWERING, 1);
  await set(FEATURE.IGNITE, 1);
  assert.deepEqual(
    fake.requests.map((r) => [r.path, r.body]),
    [
      ['/set_burn_level', { level: 5 }],
      ['/set_night_lowering_on', undefined],
      ['/start', undefined],
    ],
  );
  assert.equal(gladys.fake.lastState(feature(FEATURE.BURN_LEVEL).external_id), 5);
  await assert.rejects(set(FEATURE.STOVE_TEMPERATURE, 1), /read-only/);
});

test('the test_connection action reports the stove, or why it fails', async (t) => {
  const fake = mockStove(t);
  const gladys = createFakeGladys();
  const message = await stove.actions.test_connection(gladys, { config });
  assert.match(message.en, /My HWAM.*2\.4\.1/);
  assert.ok(message.fr && message.de && message.es);
  fake.down = true;
  assert.match((await stove.actions.test_connection(gladys, { config })).en, /does not answer/);
  assert.match(
    (await stove.actions.test_connection(gladys, { config: normalizeConfig() })).en,
    /address/,
  );
});
