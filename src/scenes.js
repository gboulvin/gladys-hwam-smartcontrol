// -----------------------------------------------------------------------------
// Scene actions: operations a scene author places in a scene. Each one is
// declared in the manifest `scene_actions` (key, fields, outputs) and handled
// here under the same key; index.js registers them with `onSceneAction`.
//
// A scene action is never a condition: a stove that cannot be reached or
// refuses the command is reported through the `success` output, and the scene
// author gates on it. Throwing is kept for what cannot be answered at all (no
// address configured).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { MESSAGES } from './i18n.js';
import { igniteStove, setBurnLevel, setNightLowering, syncTime } from './devices/stove.js';

const logger = createLogger({ name: 'scenes' });

async function run(config, label, command) {
  if (!config.host) {
    throw new Error(MESSAGES.noStove.en);
  }
  try {
    await command();
    return { success: true };
  } catch (err) {
    logger.warn(`Scene action ${label} failed: ${err.message}`);
    return { success: false };
  }
}

export const SCENE_ACTIONS = {
  start_ignition: (gladys, { config }) => run(config, 'start_ignition', () => igniteStove(config)),
  set_burn_level: (gladys, { fields, config }) =>
    run(config, 'set_burn_level', () => setBurnLevel(gladys, config, fields.level)),
  set_night_lowering: (gladys, { fields, config }) =>
    run(config, 'set_night_lowering', () =>
      setNightLowering(gladys, config, fields.state === 'on'),
    ),
  sync_time: (gladys, { config }) => run(config, 'sync_time', () => syncTime(config)),
};
