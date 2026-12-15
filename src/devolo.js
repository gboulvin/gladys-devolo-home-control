// -----------------------------------------------------------------------------
// devolo Home Control client and data model.
//
// UNVERIFIED PROTOCOL: written from memory of the community library used by
// Home Assistant (devolo_home_control_api), not tested on a real central unit.
// Everything that depends on it lives in this file (URLs, JSON-RPC method
// names, `UID` / `properties` fields) behind an injectable `fetch`, so it is
// easy to fix once tried on real hardware.
//
// Flow: the mydevolo account is used ONCE (cloud) to get the local access key
// of the central unit; the session, the reads and the commands then go to the
// central unit on the local network (`/remote/json-rpc`).
// -----------------------------------------------------------------------------

const MYDEVOLO_URL = 'https://www.mydevolo.com/v1';
const REQUEST_TIMEOUT_MS = 10_000;

// Functional item types the integration reads (UID prefixes).
export const ITEM_TYPES = [
  'devolo.BinarySwitch',
  'devolo.MultiLevelSwitch',
  'devolo.Blinds',
  'devolo.Meter',
  'devolo.MultiLevelSensor',
  'devolo.BinarySensor',
  'devolo.DewpointSensor',
  'devolo.HumidityBarZone',
];

// Kinds of feature a devolo device can expose (keys are stable: they are part
// of the Gladys external ids).
export const KINDS = {
  SWITCH: 'switch',
  DIMMER: 'dimmer',
  THERMOSTAT: 'thermostat',
  SHUTTER: 'shutter',
  POWER: 'power',
  ENERGY: 'energy',
  TEMPERATURE: 'temperature',
  HUMIDITY: 'humidity',
  LUMINANCE: 'luminance',
  MOTION: 'motion',
  OPENING: 'opening',
  BATTERY: 'battery',
};

export class DevoloError extends Error {}

const basicAuth = (user, password) =>
  `Basic ${Buffer.from(`${user}:${password}`).toString('base64')}`;

export class DevoloClient {
  /**
   * @param {object} options
   * @param {{host: string, username: string, password: string, gateway_id?: string}} options.config
   * @param {typeof fetch} [options.fetch] injectable for the tests
   */
  constructor({ config, fetch: fetchImpl = globalThis.fetch }) {
    this.config = config;
    this.fetch = fetchImpl;
    this.cookie = null;
    this.rpcId = 0;
  }

  async send(url, init = {}) {
    let response;
    try {
      response = await this.fetch(url, {
        ...init,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      throw new DevoloError(`Request failed: ${err.message}`);
    }
    if (!response.ok) {
      throw new DevoloError(`HTTP ${response.status} from ${new URL(url).host}`);
    }
    return response;
  }

  async request(url, init) {
    const response = await this.send(url, init);
    try {
      return await response.json();
    } catch {
      throw new DevoloError(`Invalid JSON from ${new URL(url).host}`);
    }
  }

  /** Cloud, once: account uuid, then the local access key of the central unit. */
  async login() {
    const { username, password, host, gateway_id: wanted } = this.config;
    const auth = { Authorization: basicAuth(username, password), Accept: 'application/json' };
    const { uuid } = await this.request(`${MYDEVOLO_URL}/users/uuid`, { headers: auth });
    const status = await this.request(`${MYDEVOLO_URL}/users/${uuid}/hc/gateways/status`, {
      headers: auth,
    });
    const gateways = status.items ?? [];
    const gateway = wanted ? gateways.find((item) => item.gatewayId === wanted) : gateways[0];
    if (!gateway) throw new DevoloError('No devolo central unit found on this mydevolo account');
    const details = await this.request(
      `${MYDEVOLO_URL}/users/${uuid}/hc/gateways/${gateway.gatewayId}`,
      { headers: auth },
    );
    if (!details.localPasskey) throw new DevoloError('The central unit has no local access key');
    // Local session: the central unit answers with a session cookie.
    const base = `http://${host}`;
    const session = await this.send(`${base}/dhlp/port/full`, {
      headers: { Authorization: basicAuth(uuid, details.localPasskey) },
    });
    const cookie = session.headers?.get?.('set-cookie');
    this.cookie = cookie ? cookie.split(';')[0] : null;
    this.gatewayId = gateway.gatewayId;
  }

  /** One JSON-RPC call on the central unit. */
  async rpc(method, params) {
    if (!this.gatewayId) await this.login();
    this.rpcId += 1;
    const body = { jsonrpc: '2.0', id: this.rpcId, method, params };
    const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
    if (this.cookie) headers.Cookie = this.cookie;
    let answer;
    try {
      answer = await this.request(`http://${this.config.host}/remote/json-rpc`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });
    } catch (err) {
      // Expired session or rebooted central unit: log in again next time.
      this.gatewayId = null;
      throw err;
    }
    if (answer.error) throw new DevoloError(`${method}: ${answer.error.message ?? 'error'}`);
    return answer.result;
  }

  /** Every functional item of the central unit, as `{ uid, properties }`. */
  async getItems() {
    const result = await this.rpc('FIM/getFunctionalItems', [ITEM_TYPES, 0]);
    const list = Array.isArray(result) ? result : Object.values(result ?? {});
    return list
      .map((item) => ({ uid: item.UID ?? item.uid, properties: item.properties ?? {} }))
      .filter((item) => typeof item.uid === 'string');
  }

  /** Run an operation (turnOn, turnOff, sendValue...) on an item. */
  invoke(uid, operation, args = []) {
    return this.rpc('FIM/invokeOperation', [uid, operation, args]);
  }
}

// --- Data model --------------------------------------------------------------

const num = (value) => (value === null || value === undefined ? null : Number(value));
const finite = (value) => (Number.isFinite(value) ? value : null);

// Part of the UID that identifies the physical device (node), e.g.
// `devolo.Meter:hdm:ZWave:CBC56091/24#2` -> `ZWave:CBC56091/24`.
export function nodeIdOf(uid) {
  const match = uid.match(/^[^:]+:hdm:(.+?)(?:#.*)?$/);
  return match ? match[1] : null;
}

// What one item brings to its device: a list of { kind, uid, value, ... }.
function readItem({ uid, properties: p }) {
  const type = uid.split(':')[0];
  const sensorType = String(p.sensorType ?? '').toLowerCase();
  const out = [];
  switch (type) {
    case 'devolo.BinarySwitch':
      out.push({ kind: KINDS.SWITCH, uid, value: p.state === 1 || p.state === true ? 1 : 0 });
      break;
    case 'devolo.MultiLevelSwitch': {
      const switchType = String(p.switchType ?? '').toLowerCase();
      if (switchType.includes('temperature')) {
        out.push({
          kind: KINDS.THERMOSTAT,
          uid,
          value: finite(num(p.targetValue ?? p.value)),
          current: finite(num(p.temperature)),
          min: finite(num(p.min)) ?? 4,
          max: finite(num(p.max)) ?? 28,
        });
      } else {
        out.push({ kind: KINDS.DIMMER, uid, value: finite(num(p.value)) ?? 0 });
      }
      break;
    }
    case 'devolo.Blinds':
      out.push({ kind: KINDS.SHUTTER, uid, value: finite(num(p.position ?? p.value)) ?? 0 });
      break;
    case 'devolo.Meter': {
      const power = finite(num(p.currentValue));
      const energy = finite(num(p.totalValue));
      if (power !== null) out.push({ kind: KINDS.POWER, uid, value: power });
      if (energy !== null) out.push({ kind: KINDS.ENERGY, uid, value: energy });
      break;
    }
    case 'devolo.MultiLevelSensor': {
      const value = finite(num(p.value));
      if (value === null) break;
      if (sensorType === 'temperature') out.push({ kind: KINDS.TEMPERATURE, uid, value });
      else if (sensorType === 'light') out.push({ kind: KINDS.LUMINANCE, uid, value });
      else if (sensorType === 'humidity') out.push({ kind: KINDS.HUMIDITY, uid, value });
      break;
    }
    case 'devolo.DewpointSensor':
    case 'devolo.HumidityBarZone':
      break;
    case 'devolo.BinarySensor': {
      const on = p.state === 1 || p.state === true ? 1 : 0;
      if (sensorType === 'motion') out.push({ kind: KINDS.MOTION, uid, value: on });
      else if (sensorType === 'door' || sensorType === '')
        out.push({ kind: KINDS.OPENING, uid, value: on });
      break;
    }
    default:
      break;
  }
  // The battery rides on the same node: any item carrying it reports it.
  const battery = finite(num(p.batteryLevel));
  if (battery !== null) {
    out.push({
      kind: KINDS.BATTERY,
      uid,
      value: battery,
      low: p.batteryLow === true || p.batteryLow === 1,
    });
  }
  return out;
}

/**
 * Group the functional items by physical device.
 * @returns {Array<{ id: string, name: string, features: Array<object> }>}
 *   one entry per device; `features` holds at most one per kind (the first
 *   item of a kind wins, the others would be ambiguous in Gladys).
 */
export function groupDevices(items) {
  const devices = new Map();
  for (const item of items) {
    const id = nodeIdOf(item.uid);
    if (!id) continue;
    if (!devices.has(id)) devices.set(id, { id, name: null, features: new Map() });
    const device = devices.get(id);
    device.name ??= item.properties.itemName ? String(item.properties.itemName) : null;
    for (const feature of readItem(item)) {
      if (!device.features.has(feature.kind)) device.features.set(feature.kind, feature);
    }
  }
  return [...devices.values()]
    .map((device) => ({
      id: device.id,
      name: device.name ?? `devolo ${device.id}`,
      features: [...device.features.values()],
    }))
    .filter((device) => device.features.length > 0)
    .sort((a, b) => a.id.localeCompare(b.id));
}
