// -----------------------------------------------------------------------------
// Local HTTP client of the HWAM SmartControl module (the Wi-Fi module of the
// stove). Everything stays on the home network: no cloud, no account.
//
// The module answers on port 80 (JSON over HTTP). The endpoints below are the
// ones the Home Assistant integration (pystove library) uses.
// -----------------------------------------------------------------------------

const REQUEST_TIMEOUT_MS = 8000;

// Bit positions of the alarm masks returned by the stove.
export const MAINTENANCE_ALARMS = [
  'Stove Backup Battery Low',
  'O2 Sensor Fault',
  'O2 Sensor Offset',
  'Stove Temperature Sensor Fault',
  'Room Temperature Sensor Fault',
  'Communication Fault',
  'Room Temperature Sensor Battery Low',
];

export const SAFETY_ALARMS = [
  'Valve Fault',
  'Valve Fault',
  'Valve Fault',
  'Bad Configuration',
  'Valve Disconnected',
  'Valve Disconnected',
  'Valve Disconnected',
  'Valve Calibration Error',
  'Valve Calibration Error',
  'Valve Calibration Error',
  'Chimney Overheat',
  'Door Open Too Long',
  'Manual Safety Alarm',
  'Stove Sensor Fault',
];

// Combustion phases, simplified: the stove reports 6 raw values (three of them
// are "burn" steps). Codes are stable, they are published as a feature state.
export const PHASE = { IGNITION: 0, BURN: 1, GLOW: 2, STANDBY: 3 };
const RAW_PHASE_TO_PHASE = [
  PHASE.IGNITION,
  PHASE.BURN,
  PHASE.BURN,
  PHASE.BURN,
  PHASE.GLOW,
  PHASE.STANDBY,
];
export const PHASE_KEYS = {
  [PHASE.IGNITION]: 'ignition',
  [PHASE.BURN]: 'burn',
  [PHASE.GLOW]: 'glow',
  [PHASE.STANDBY]: 'standby',
};

export const BURN_LEVEL_MIN = 0;
export const BURN_LEVEL_MAX = 5;

/** Names of the alarms whose bit is set in the mask (deduplicated). */
export function decodeAlarms(mask, names) {
  const active = names.filter((_, bit) => (Number(mask) >> bit) & 1);
  return [...new Set(active)];
}

/**
 * Turn the raw JSON of /get_stove_data into the values the integration uses.
 * @param {Record<string, number>} raw
 */
export function parseStoveData(raw) {
  const rawPhase = RAW_PHASE_TO_PHASE[raw.phase];
  if (rawPhase === undefined) {
    throw new Error(`Unexpected stove phase: ${raw.phase}`);
  }
  const needed = ['stove_temperature', 'room_temperature', 'oxygen_level', 'burn_level'];
  for (const key of needed) {
    if (!Number.isFinite(raw[key])) {
      throw new Error(`Missing "${key}" in the stove data`);
    }
  }
  return {
    // The stove sends hundredths of a unit.
    stoveTemperature: Math.round(raw.stove_temperature / 100),
    roomTemperature: Math.round(raw.room_temperature / 100),
    oxygen: Math.round(raw.oxygen_level / 100),
    burnLevel: raw.burn_level,
    phase: rawPhase,
    // Anything but 0 and 1 reports the night lowering as active (2 and 3).
    nightLowering: raw.night_lowering > 0,
    refillAlarm: raw.refill_alarm === 1,
    safetyAlarms: decodeAlarms(raw.safety_alarms, SAFETY_ALARMS),
    maintenanceAlarms: decodeAlarms(raw.maintenance_alarms, MAINTENANCE_ALARMS),
    minutesToRefuel: (raw.new_fire_wood_hours ?? 0) * 60 + (raw.new_fire_wood_minutes ?? 0),
    firmware: [raw.version_major, raw.version_minor, raw.version_build].join('.'),
  };
}

async function request(host, path, { method = 'GET', body, fetchImpl = fetch } = {}) {
  if (!host) {
    throw new Error('No stove address configured');
  }
  const response = await fetchImpl(`http://${host}${path}`, {
    method,
    headers: { Accept: 'application/json' },
    // The stove expects compact JSON in the body of its POST commands.
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`The stove answered HTTP ${response.status}`);
  }
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('The stove sent an answer that is not JSON');
  }
}

// The stove acknowledges a command with {"response":"OK"}.
function assertOk(result) {
  if (result?.response !== 'OK') {
    throw new Error('The stove refused the command');
  }
  return true;
}

/** Create a client bound to one stove address. `fetchImpl` eases the tests. */
export function createStoveClient(host, fetchImpl = fetch) {
  const call = (path, options) => request(host, path, { ...options, fetchImpl });
  return {
    async getData() {
      return parseStoveData(await call('/get_stove_data'));
    },
    /** Name, IP and mDNS name of the module (empty fields when unknown). */
    async getIdentification() {
      const id = await call('/esp/get_identification');
      return { name: id.name ?? '', ip: id.ip ?? '', mdns: id.mdns ?? '' };
    },
    async start() {
      return assertOk(await call('/start'));
    },
    async setBurnLevel(level) {
      return assertOk(await call('/set_burn_level', { method: 'POST', body: { level } }));
    },
    async setNightLowering(enabled) {
      return assertOk(await call(enabled ? '/set_night_lowering_on' : '/set_night_lowering_off'));
    },
    async setTime(date = new Date()) {
      return assertOk(
        await call('/set_time', {
          method: 'POST',
          body: {
            year: date.getFullYear(),
            month: date.getMonth(), // the stove counts months from 0, like Date
            day: date.getDate(),
            hours: date.getHours(),
            minutes: date.getMinutes(),
            seconds: date.getSeconds(),
          },
        }),
      );
    },
  };
}
