import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { resetStoveState, stove } from '../src/devices/stove.js';
import { STOVE_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';
import { mockStove } from './fake-stove.js';

const config = normalizeConfig({ host: 'stove.local' });
const widget = WIDGETS[STOVE_STATUS_WIDGET];
const getContent = (gladys) =>
  widget.get(gladys, { settings: {}, language: 'en', units: 'metric', config });

beforeEach(() => resetStoveState());

async function setup(t, overrides) {
  const fake = mockStove(t, overrides);
  const gladys = createFakeGladys();
  await buildDiscoveredDevices(gladys, config);
  return { fake, gladys };
}

test('the content is valid before the first read, and after it', async (t) => {
  const { gladys } = await setup(t);
  assert.deepEqual(validateWidgetContent(await getContent(gladys)), []);
  await stove.onPoll(gladys, config);
  assert.deepEqual(validateWidgetContent(await getContent(gladys)), []);
});

test('an alarm and an outage show up in the status rows', async (t) => {
  const { fake, gladys } = await setup(t, { safety_alarms: 1 << 10 });
  await stove.onPoll(gladys, config);
  const rows = async () =>
    (await getContent(gladys)).components.find((c) => c.type === 'status').items;
  const alarms = (await rows()).find((i) => i.value === 'Chimney Overheat');
  assert.equal(alarms.color, 'danger');
  fake.down = true;
  await assert.rejects(stove.onPoll(gladys, config));
  assert.equal((await rows())[0].color, 'danger');
  assert.deepEqual(validateWidgetContent(await getContent(gladys)), []);
});

test('the live tiles reference features the integration publishes', async (t) => {
  const { gladys } = await setup(t);
  const [device] = await buildDiscoveredDevices(gladys, config);
  const ids = new Set(device.features.map((f) => f.external_id));
  const tiles = (await getContent(gladys)).components.filter((c) => c.device_feature);
  assert.equal(tiles.length, 3);
  for (const tile of tiles) {
    assert.ok(ids.has(tile.device_feature), `unknown feature ${tile.device_feature}`);
  }
});

test('the ignition button starts the stove and answers a short toast', async (t) => {
  const { fake, gladys } = await setup(t);
  const { action } = (await getContent(gladys)).components.find((c) => c.type === 'button');
  const message = await widget.action(gladys, {
    actionKey: action.key,
    params: action.params,
    settings: {},
    config,
  });
  assert.ok(message.en && message.en.length <= 200);
  assert.ok(fake.requests.some((r) => r.path === '/start'));
});

test('an unknown widget action fails, so the user sees the error', async (t) => {
  const { gladys } = await setup(t);
  await assert.rejects(
    widget.action(gladys, { actionKey: 'unknown', params: {}, settings: {}, config }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
