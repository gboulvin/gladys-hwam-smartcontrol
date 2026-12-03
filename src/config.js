// -----------------------------------------------------------------------------
// Integration configuration.
//
// Filled in by the user in Gladys from the `config_schema` of the manifest.
// This module provides the defaults and normalizes the received object, so the
// rest of the code never has to deal with `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  // Address of the stove on the local network (hostname or IP, optional port).
  host: '',
  // Seconds between two reads of the stove. Gladys polls at most once a
  // minute: slower intervals are applied by skipping polls (see createPoller).
  poll_frequency: 60,
};

/**
 * Clean the host typed by the user: drop the scheme and any path, so that
 * "http://192.168.1.20/" and "192.168.1.20" both work.
 * @param {unknown} value
 */
export function cleanHost(value) {
  return String(value ?? '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '');
}

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const frequency = Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency);
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    host: cleanHost(raw.host),
    // Config may arrive as strings from a form; never poll faster than 1/min.
    poll_frequency: Number.isFinite(frequency)
      ? Math.max(60, frequency)
      : DEFAULT_CONFIG.poll_frequency,
  };
}
