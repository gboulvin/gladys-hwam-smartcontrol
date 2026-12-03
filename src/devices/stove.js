// -----------------------------------------------------------------------------
// Device type: HWAM STOVE (SmartControl module, local HTTP).
//
// One device per integration: the stove. It is polled (the module has no push
// channel) and controlled (burn level, night lowering, ignition button).
//
// Scene triggers are fired from the poll, by comparing each read with the
// previous one: Gladys only keeps states, the events ("an alarm was raised",
// "the stove went to the glow phase") are ours to detect.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { createStoveClient, BURN_LEVEL_MAX, BURN_LEVEL_MIN, PHASE, PHASE_KEYS } from '../stove.js';
import { MESSAGES, burnLevelSet, connectionTest, nightLoweringSet } from '../i18n.js';

const DEVICE_TYPE = 'stove';

const logger = createLogger({ name: DEVICE_TYPE });

export const FEATURE = {
  STOVE_TEMPERATURE: 'stove-temperature',
  ROOM_TEMPERATURE: 'room-temperature',
  OXYGEN: 'oxygen',
  BURN_LEVEL: 'burn-level',
  PHASE: 'phase',
  NIGHT_LOWERING: 'night-lowering',
  IGNITE: 'ignite',
  SAFETY_ALARM: 'safety-alarm',
  MAINTENANCE_ALARM: 'maintenance-alarm',
  REFILL_ALARM: 'refill-alarm',
  MINUTES_TO_REFUEL: 'minutes-to-refuel',
};

// Scene trigger keys, as declared in the manifest. Scenes store them: a
// published key is never renamed.
export const TRIGGERS = {
  SAFETY_ALARM: 'safety_alarm',
  REFILL_NEEDED: 'refill_needed',
  PHASE_CHANGED: 'phase_changed',
  STOVE_OFFLINE: 'stove_offline',
};

const HEARTBEAT_MS = 30 * 60 * 1000;

// Shared state of the single stove: its stable id, the last read and whether
// the last poll succeeded. Reset by the tests through resetStoveState().
const state = { platformId: null, last: null, online: null };

export function resetStoveState() {
  state.platformId = null;
  state.last = null;
  state.online = null;
}

/** Last successful read (null before the first one): used by the widget. */
export function lastReading() {
  return state.last;
}

export function isOnline() {
  return state.online;
}

// Cleaned so that the id stays valid whatever the module reports.
const toPlatformId = (value) =>
  String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/**
 * Learn the stable id of the stove from its module (mDNS name, else name),
 * once: the external id of the device is built on it and never changes. The
 * address typed by the user is the last resort, since it can change.
 */
export async function ensureIdentity(config, clientFactory = createStoveClient) {
  if (state.platformId) {
    return state.platformId;
  }
  const { mdns, name } = await clientFactory(config.host).getIdentification();
  const id = toPlatformId(mdns || name || config.host);
  if (!id) {
    throw new Error('No identifier could be read from the stove');
  }
  state.platformId = id;
  return id;
}

const idsOf = (gladys) => gladys.externalIds(DEVICE_TYPE, state.platformId ?? 'unknown');

const feature = (ids, key, name, extra) => ({
  name,
  external_id: ids.feature(key),
  read_only: true,
  has_feedback: false,
  keep_history: true,
  min: 0,
  max: 0,
  ...extra,
});

export const stove = {
  key: DEVICE_TYPE,
  sceneTriggers: Object.values(TRIGGERS),

  deviceExternalId(gladys) {
    return idsOf(gladys).device;
  },

  buildDevice(gladys) {
    const ids = idsOf(gladys);
    const temperature = {
      category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
      type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
      unit: DEVICE_FEATURE_UNITS.CELSIUS,
    };
    const flag = {
      category: DEVICE_FEATURE_CATEGORIES.UNKNOWN,
      type: DEVICE_FEATURE_TYPES.SENSOR.BINARY,
      max: 1,
    };
    return {
      name: 'HWAM stove',
      external_id: ids.device,
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [
        feature(ids, FEATURE.STOVE_TEMPERATURE, 'Stove temperature', {
          ...temperature,
          min: 0,
          max: 700,
        }),
        feature(ids, FEATURE.ROOM_TEMPERATURE, 'Room temperature', {
          ...temperature,
          min: -20,
          max: 60,
        }),
        feature(ids, FEATURE.OXYGEN, 'Oxygen level', {
          category: DEVICE_FEATURE_CATEGORIES.UNKNOWN,
          type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
          unit: DEVICE_FEATURE_UNITS.PERCENT,
          min: 0,
          max: 25,
        }),
        feature(ids, FEATURE.BURN_LEVEL, 'Burn level', {
          category: DEVICE_FEATURE_CATEGORIES.SWITCH,
          type: DEVICE_FEATURE_TYPES.SWITCH.DIMMER,
          min: BURN_LEVEL_MIN,
          max: BURN_LEVEL_MAX,
          read_only: false,
          has_feedback: true,
        }),
        // 0 ignition, 1 burning, 2 embers, 3 standby.
        feature(ids, FEATURE.PHASE, 'Combustion phase', {
          category: DEVICE_FEATURE_CATEGORIES.UNKNOWN,
          type: DEVICE_FEATURE_TYPES.SENSOR.INTEGER,
          min: PHASE.IGNITION,
          max: PHASE.STANDBY,
        }),
        feature(ids, FEATURE.NIGHT_LOWERING, 'Night lowering', {
          category: DEVICE_FEATURE_CATEGORIES.SWITCH,
          type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
          min: 0,
          max: 1,
          read_only: false,
          has_feedback: true,
        }),
        feature(ids, FEATURE.IGNITE, 'Start ignition', {
          category: DEVICE_FEATURE_CATEGORIES.BUTTON,
          type: DEVICE_FEATURE_TYPES.BUTTON.CLICK,
          min: 0,
          max: 1,
          read_only: false,
          has_feedback: false,
          keep_history: false,
        }),
        feature(ids, FEATURE.SAFETY_ALARM, 'Safety alarm', flag),
        feature(ids, FEATURE.MAINTENANCE_ALARM, 'Maintenance alarm', flag),
        feature(ids, FEATURE.REFILL_ALARM, 'Refuel needed', flag),
        feature(ids, FEATURE.MINUTES_TO_REFUEL, 'Time before refuel', {
          category: DEVICE_FEATURE_CATEGORIES.DURATION,
          type: DEVICE_FEATURE_TYPES.DURATION.INTEGER,
          unit: DEVICE_FEATURE_UNITS.MINUTES,
          min: 0,
          max: 1440,
        }),
      ],
    };
  },

  // Manifest `actions`: the "Test the connection" button of the Configuration.
  actions: {
    async test_connection(gladys, { config, clientFactory = createStoveClient }) {
      if (!config.host) {
        return MESSAGES.noStove;
      }
      try {
        const client = clientFactory(config.host);
        const [id, data] = await Promise.all([client.getIdentification(), client.getData()]);
        return connectionTest({ name: id.name, firmware: data.firmware });
      } catch (err) {
        logger.warn(`Connection test failed: ${err.message}`);
        return MESSAGES.unreachable;
      }
    },
  },

  async onSetValue(gladys, { feature: target, value, config, clientFactory = createStoveClient }) {
    const ids = idsOf(gladys);
    const client = clientFactory(config.host);
    if (target.external_id === ids.feature(FEATURE.BURN_LEVEL)) {
      const level = Math.round(Math.min(BURN_LEVEL_MAX, Math.max(BURN_LEVEL_MIN, Number(value))));
      await client.setBurnLevel(level);
      await gladys.publishState(target.external_id, level);
    } else if (target.external_id === ids.feature(FEATURE.NIGHT_LOWERING)) {
      await client.setNightLowering(Number(value) === 1);
      await gladys.publishState(target.external_id, Number(value) === 1 ? 1 : 0);
    } else if (target.external_id === ids.feature(FEATURE.IGNITE)) {
      await client.start();
    } else {
      throw new Error(`Feature ${target.external_id} is read-only`);
    }
  },

  async onPoll(gladys, config, clientFactory = createStoveClient) {
    await ensureIdentity(config, clientFactory);
    let reading;
    try {
      reading = await clientFactory(config.host).getData();
    } catch (err) {
      await markOffline(gladys, err);
      throw err;
    }
    const previous = state.last;
    const wasOnline = state.online;
    state.last = reading;
    state.online = true;
    if (wasOnline !== true) {
      await gladys.setConnectionStatus(true);
    }
    await publishReading(gladys, reading);
    await fireTriggers(gladys, previous, reading);
  },
};

async function markOffline(gladys, err) {
  logger.warn(`The stove cannot be read: ${err.message}`);
  const wasOnline = state.online;
  state.online = false;
  // One event per outage, not one per failed poll.
  if (wasOnline !== false && state.last) {
    await gladys.publishSceneEvent(TRIGGERS.STOVE_OFFLINE, { device: idsOf(gladys).device });
  }
  await gladys.setConnectionStatus(false, MESSAGES.unreachable).catch(() => {});
}

async function publishReading(gladys, reading) {
  const ids = idsOf(gladys);
  const values = [
    [FEATURE.STOVE_TEMPERATURE, reading.stoveTemperature],
    [FEATURE.ROOM_TEMPERATURE, reading.roomTemperature],
    [FEATURE.OXYGEN, reading.oxygen],
    [FEATURE.BURN_LEVEL, reading.burnLevel],
    [FEATURE.PHASE, reading.phase],
    [FEATURE.NIGHT_LOWERING, reading.nightLowering ? 1 : 0],
    [FEATURE.SAFETY_ALARM, reading.safetyAlarms.length > 0 ? 1 : 0],
    [FEATURE.MAINTENANCE_ALARM, reading.maintenanceAlarms.length > 0 ? 1 : 0],
    [FEATURE.REFILL_ALARM, reading.refillAlarm ? 1 : 0],
    [FEATURE.MINUTES_TO_REFUEL, reading.minutesToRefuel],
  ];
  // Only changed values are sent (the host API caps states per minute); the
  // heartbeat re-sends an unchanged one every 30 minutes to keep it fresh.
  await gladys.publishChangedStates(
    values.map(([key, state_]) => ({
      device_feature_external_id: ids.feature(key),
      state: state_,
    })),
    { heartbeat: HEARTBEAT_MS },
  );
}

// Only transitions after a first read fire: a stove already in alarm when the
// integration starts is not "a new alarm".
async function fireTriggers(gladys, previous, reading) {
  if (!previous) {
    return;
  }
  const device = idsOf(gladys).device;
  const newAlarms = reading.safetyAlarms.filter((alarm) => !previous.safetyAlarms.includes(alarm));
  if (newAlarms.length > 0) {
    await gladys.publishSceneEvent(TRIGGERS.SAFETY_ALARM, { device, alarms: newAlarms.join(', ') });
  }
  if (reading.refillAlarm && !previous.refillAlarm) {
    await gladys.publishSceneEvent(TRIGGERS.REFILL_NEEDED, {
      device,
      stove_temperature: reading.stoveTemperature,
    });
  }
  if (reading.phase !== previous.phase) {
    await gladys.publishSceneEvent(TRIGGERS.PHASE_CHANGED, {
      device,
      phase: PHASE_KEYS[reading.phase],
      previous_phase: PHASE_KEYS[previous.phase],
    });
  }
}

// Commands shared by the scene actions and the widget button.
export async function igniteStove(config, clientFactory = createStoveClient) {
  await clientFactory(config.host).start();
  return MESSAGES.ignitionStarted;
}

export async function setBurnLevel(gladys, config, level, clientFactory = createStoveClient) {
  const value = Math.round(Math.min(BURN_LEVEL_MAX, Math.max(BURN_LEVEL_MIN, Number(level))));
  await clientFactory(config.host).setBurnLevel(value);
  await gladys.publishState(idsOf(gladys).feature(FEATURE.BURN_LEVEL), value);
  return burnLevelSet(value);
}

export async function setNightLowering(gladys, config, enabled, clientFactory = createStoveClient) {
  await clientFactory(config.host).setNightLowering(enabled);
  await gladys.publishState(idsOf(gladys).feature(FEATURE.NIGHT_LOWERING), enabled ? 1 : 0);
  return nightLoweringSet(enabled);
}

export async function syncTime(config, clientFactory = createStoveClient) {
  await clientFactory(config.host).setTime();
  return MESSAGES.timeSynced;
}
