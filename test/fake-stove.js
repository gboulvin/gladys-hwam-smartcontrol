// A fake stove module for the tests: a `fetch` replacement that answers like
// the SmartControl module does, and records what it was asked. No network.

export const RAW_DATA = {
  stove_temperature: 25040,
  room_temperature: 2150,
  oxygen_level: 1310,
  burn_level: 3,
  phase: 2,
  night_lowering: 0,
  refill_alarm: 0,
  safety_alarms: 0,
  maintenance_alarms: 0,
  new_fire_wood_hours: 1,
  new_fire_wood_minutes: 30,
  version_major: 2,
  version_minor: 4,
  version_build: 1,
};

export function createFakeStove(overrides = {}) {
  const stove = {
    data: { ...RAW_DATA, ...overrides },
    identification: { name: 'My HWAM', ip: '192.168.1.50', mdns: 'HWAM-1234' },
    requests: [],
    down: false,
    refuse: false,
    // Passed as `fetchImpl` to createStoveClient.
    async fetch(url, options = {}) {
      const { pathname } = new URL(url);
      stove.requests.push({
        path: pathname,
        method: options.method ?? 'GET',
        body: options.body === undefined ? undefined : JSON.parse(options.body),
      });
      if (stove.down) {
        throw new TypeError('fetch failed');
      }
      const answer = (payload) => ({
        ok: true,
        status: 200,
        text: async () => JSON.stringify(payload),
      });
      if (pathname === '/get_stove_data') return answer(stove.data);
      if (pathname === '/esp/get_identification') return answer(stove.identification);
      return answer({ response: stove.refuse ? 'KO' : 'OK' });
    },
  };
  return stove;
}

/** Install a fake stove as the global `fetch` for the duration of the test. */
export function mockStove(t, overrides) {
  const stove = createFakeStove(overrides);
  t.mock.method(globalThis, 'fetch', stove.fetch);
  return stove;
}
