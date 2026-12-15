// Integration configuration, filled in by the user from the manifest
// `config_schema`. Defaults MUST stay consistent with the manifest ones
// (checked by test/manifest.test.js).

export const DEFAULT_CONFIG = {
  // IP address or host name of the devolo Home Control central unit.
  host: '',
  // mydevolo account: used ONCE (cloud) to get the local access key of the
  // central unit; every other call stays on the local network.
  username: '',
  password: '',
  // Only needed when the mydevolo account holds several central units.
  gateway_id: '',
  // Seconds between two reads of the central unit.
  poll_frequency: 30,
  // Battery level (%) at or under which the "low battery" trigger fires.
  battery_threshold: 15,
};

export const MIN_POLL_FREQUENCY = 10;
export const MAX_POLL_FREQUENCY = 300;

const clamp = (value, min, max, fallback) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
};

/**
 * Merge the user config with the defaults and force the types.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const text = (key) => String(raw[key] ?? DEFAULT_CONFIG[key]).trim();
  return {
    host: text('host')
      .replace(/^https?:\/\//, '')
      .replace(/\/+$/, ''),
    username: text('username'),
    password: String(raw.password ?? ''),
    gateway_id: text('gateway_id'),
    poll_frequency: clamp(
      raw.poll_frequency,
      MIN_POLL_FREQUENCY,
      MAX_POLL_FREQUENCY,
      DEFAULT_CONFIG.poll_frequency,
    ),
    battery_threshold: clamp(raw.battery_threshold, 1, 99, DEFAULT_CONFIG.battery_threshold),
  };
}

/** True when the central unit can be reached: host and mydevolo account set. */
export function isConfigured(config) {
  return Boolean(config.host && config.username && config.password);
}
