// -----------------------------------------------------------------------------
// Device registry: the HWAM stove is the only device type. Each blueprint
// exposes:
//   - key, deviceExternalId(gladys), buildDevice(gladys, config)
//   - onPoll(gladys, config), onSetValue(gladys, {...}) (optional)
//   - actions: manifest action handlers, keyed by the manifest `key`
//   - sceneTriggers: keys of the manifest `scene_triggers` it fires
// -----------------------------------------------------------------------------

import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { ensureIdentity, stove } from './stove.js';

export const DEVICE_BLUEPRINTS = [stove];

// Every scene trigger key the devices fire: each one must be declared in the
// manifest `scene_triggers` field, or the core answers 404 (see the tests).
export const SCENE_TRIGGER_KEYS = DEVICE_BLUEPRINTS.flatMap((bp) => bp.sceneTriggers ?? []);

/**
 * Build the discovery payload for Gladys. The stove must be reached first:
 * its external id is built on the identity its module reports, and a wrong
 * one would orphan the device later. Throws when it cannot be read.
 */
export async function buildDiscoveredDevices(gladys, config) {
  await ensureIdentity(config);
  return DEVICE_BLUEPRINTS.map((bp) => bp.buildDevice(gladys, config));
}

/** Find the blueprint that owns a device, from its external_id. */
export function findBlueprintByDevice(gladys, device) {
  return DEVICE_BLUEPRINTS.find((bp) => bp.deviceExternalId(gladys) === device.external_id);
}

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 300 s interval does not slip to 360 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

/**
 * Create the `onPoll` dispatcher: route the poll to the owner blueprint, at
 * the refresh interval the user chose (`poll_frequency`, in seconds). Gladys
 * polls once a minute at most; slower intervals skip the polls in between.
 * Resolves `true` when the device was read, `false` when skipped. A read that
 * throws is retried at the next poll.
 */
export function createPoller() {
  const lastReads = new Map();
  return async function pollDevice(gladys, device, config) {
    // The id of the stove is learned from the module: do it before routing.
    if (config.host) {
      await ensureIdentity(config).catch(() => {});
    }
    const blueprint = findBlueprintByDevice(gladys, device);
    if (!blueprint || typeof blueprint.onPoll !== 'function') {
      return false;
    }
    const now = Date.now();
    const lastRead = lastReads.get(device.external_id);
    if (
      lastRead !== undefined &&
      now - lastRead < config.poll_frequency * 1000 - POLL_TOLERANCE_MS
    ) {
      return false;
    }
    await blueprint.onPoll(gladys, config);
    lastReads.set(device.external_id, now);
    return true;
  };
}
