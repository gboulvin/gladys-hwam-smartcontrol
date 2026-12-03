import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { resetStoveState, TRIGGERS } from '../src/devices/stove.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { normalizeConfig } from '../src/config.js';
import { mockStove } from './fake-stove.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig({ host: 'stove.local' });
const declared = (key) => manifest.scene_actions.find((a) => a.key === key);

beforeEach(() => resetStoveState());

async function setup(t) {
  const fake = mockStove(t);
  const gladys = createFakeGladys();
  await buildDiscoveredDevices(gladys, config);
  fake.requests.length = 0;
  return { fake, gladys };
}

test('start_ignition, set_burn_level, set_night_lowering and sync_time reach the stove', async (t) => {
  const { fake, gladys } = await setup(t);
  const run = (key, fields = {}) => SCENE_ACTIONS[key](gladys, { fields, config });
  assert.deepEqual(await run('start_ignition'), { success: true });
  assert.deepEqual(await run('set_burn_level', { level: 2 }), { success: true });
  assert.deepEqual(await run('set_night_lowering', { state: 'off' }), { success: true });
  assert.deepEqual(await run('sync_time'), { success: true });
  assert.deepEqual(
    fake.requests.map((r) => r.path),
    ['/start', '/set_burn_level', '/set_night_lowering_off', '/set_time'],
  );
});

test('every output of a scene action is declared in the manifest', async (t) => {
  const { gladys } = await setup(t);
  for (const key of Object.keys(SCENE_ACTIONS)) {
    const outputs = await SCENE_ACTIONS[key](gladys, { fields: { level: 1, state: 'on' }, config });
    const keys = declared(key).outputs.map((o) => o.key);
    for (const name of Object.keys(outputs)) {
      assert.ok(keys.includes(name), `${key}: output "${name}" would be dropped by the core`);
    }
  }
});

test('a stove that cannot be reached is reported by the output, not thrown', async (t) => {
  const { fake, gladys } = await setup(t);
  fake.down = true;
  assert.deepEqual(await SCENE_ACTIONS.start_ignition(gladys, { fields: {}, config }), {
    success: false,
  });
});

test('without an address the action fails', async (t) => {
  const { gladys } = await setup(t);
  await assert.rejects(
    SCENE_ACTIONS.start_ignition(gladys, { fields: {}, config: normalizeConfig() }),
    /address/,
  );
});

test('trigger data only carries the keys the trigger declares', async (t) => {
  const fake = mockStove(t);
  const gladys = createFakeGladys();
  await buildDiscoveredDevices(gladys, config);
  const { stove } = await import('../src/devices/stove.js');
  await stove.onPoll(gladys, config);
  Object.assign(fake.data, { safety_alarms: 1 << 11, refill_alarm: 1, phase: 5 });
  await stove.onPoll(gladys, config);
  fake.down = true;
  await assert.rejects(stove.onPoll(gladys, config));
  assert.equal(gladys.fake.sceneEvents.length, Object.keys(TRIGGERS).length);
  for (const { key, data } of gladys.fake.sceneEvents) {
    const trigger = manifest.scene_triggers.find((x) => x.key === key);
    const allowed = [...trigger.fields, ...(trigger.variables ?? [])].map((f) => f.key);
    for (const [name, value] of Object.entries(data)) {
      assert.ok(allowed.includes(name), `${key}: data.${name} would be dropped by the core`);
      assert.notEqual(typeof value, 'object');
    }
    // A phase filter option must match the value sent.
    const filter = trigger.fields.find((f) => f.key === 'phase');
    if (filter) {
      assert.ok(filter.options.some((o) => o.value === data.phase));
    }
  }
});
