// The running integration: reads the central unit at a fixed interval,
// publishes the device states to Gladys, fires the scene triggers on state
// transitions and executes the commands. index.js only wires it to the SDK.

import { createLogger } from '@gladysassistant/integration-sdk';
import { DevoloClient, KINDS, groupDevices } from './devolo.js';
import { DEVICE_TYPE, buildDevice, t } from './devices.js';
import { isConfigured } from './config.js';

const logger = createLogger({ name: 'service' });

// Scene trigger keys, as declared in the manifest. Keys are forever.
export const TRIGGERS = {
  MOTION_DETECTED: 'motion_detected',
  OPENING_CHANGED: 'opening_changed',
  BATTERY_LOW: 'battery_low',
  GATEWAY_LOST: 'gateway_connection_lost',
  GATEWAY_RESTORED: 'gateway_connection_restored',
};
export const SCENE_TRIGGER_KEYS = Object.values(TRIGGERS);

export function createService(
  gladys,
  { createClient = (config) => new DevoloClient({ config }) } = {},
) {
  let config = null;
  let client = null;
  let timer = null;
  let refreshing = null;
  // Last grouped devices read from the central unit, by Gladys device id.
  let devices = new Map();
  // Last published value per feature external id, to detect transitions.
  let previous = new Map();
  // null = never read yet (no trigger on the first read).
  let connected = null;
  let lastUpdate = null;

  const fire = async (key, data) => {
    try {
      await gladys.publishSceneEvent(key, data);
    } catch (err) {
      logger.error(`Scene event ${key} failed: ${err.message}`);
    }
  };

  async function detectTransitions(list) {
    for (const devolo of list) {
      const ids = gladys.externalIds(DEVICE_TYPE, devolo.id);
      for (const feature of devolo.features) {
        const id = ids.feature(feature.kind);
        const before = previous.get(id);
        if (before === undefined) continue; // first sight: baseline only
        const base = { device: ids.device, device_name: devolo.name };
        if (feature.kind === KINDS.MOTION && before === 0 && feature.value === 1) {
          await fire(TRIGGERS.MOTION_DETECTED, base);
        } else if (feature.kind === KINDS.OPENING && before !== feature.value) {
          await fire(TRIGGERS.OPENING_CHANGED, {
            ...base,
            state: feature.value === 1 ? 'open' : 'closed',
          });
        } else if (feature.kind === KINDS.BATTERY) {
          const wasLow = before <= config.battery_threshold;
          const isLow = feature.low || feature.value <= config.battery_threshold;
          if (isLow && !wasLow)
            await fire(TRIGGERS.BATTERY_LOW, { ...base, battery: feature.value });
        }
      }
    }
  }

  async function setConnected(value, message) {
    const changed = connected !== null && connected !== value;
    connected = value;
    await gladys.setConnectionStatus(value, value ? undefined : message).catch(() => {});
    if (changed) await fire(value ? TRIGGERS.GATEWAY_RESTORED : TRIGGERS.GATEWAY_LOST, {});
  }

  async function read() {
    const list = groupDevices(await client.getItems());
    await detectTransitions(list);
    const states = [];
    const next = new Map();
    for (const devolo of list) {
      const ids = gladys.externalIds(DEVICE_TYPE, devolo.id);
      for (const feature of devolo.features) {
        const id = ids.feature(feature.kind);
        next.set(id, feature.kind === KINDS.BATTERY && feature.low ? 0 : feature.value);
        if (feature.value !== null)
          states.push({ device_feature_external_id: id, state: feature.value });
      }
    }
    devices = new Map(
      list.map((devolo) => [gladys.externalIds(DEVICE_TYPE, devolo.id).device, devolo]),
    );
    previous = next;
    lastUpdate = new Date();
    if (states.length > 0) await gladys.publishStates(states);
    return list;
  }

  const notConfigured = () =>
    t(
      'Fill in the host and the mydevolo account first.',
      "Renseignez d'abord l'adresse et le compte mydevolo.",
      'Tragen Sie zuerst Adresse und mydevolo-Konto ein.',
      'Indique primero la dirección y la cuenta de mydevolo.',
    );

  const service = {
    get config() {
      return config;
    },

    /** Apply a (new) configuration and restart the reading loop. */
    configure(newConfig) {
      service.stop();
      config = newConfig;
      client = isConfigured(config) ? createClient(config) : null;
      devices = new Map();
      previous = new Map();
      connected = null;
    },

    /** Read the central unit; resolves the grouped devices, never throws. */
    refresh() {
      if (!client) return Promise.resolve(null);
      // One read at a time: the timer, a scene and a widget can overlap.
      refreshing ??= read()
        .then(async (list) => {
          await setConnected(true);
          return list;
        })
        .catch(async (err) => {
          logger.error(`Reading the central unit failed: ${err.message}`);
          await setConnected(
            false,
            t(
              'The devolo central unit does not answer.',
              'La centrale devolo ne répond pas.',
              'Die devolo-Zentrale antwortet nicht.',
              'La central devolo no responde.',
            ),
          );
          return null;
        })
        .finally(() => {
          refreshing = null;
        });
      return refreshing;
    },

    /** Publish the devices found on the central unit. */
    async discover() {
      if (!client) {
        await gladys.setConnectionStatus(false, notConfigured()).catch(() => {});
        return [];
      }
      const list = await service.refresh();
      const published = (list ?? []).map((devolo) => buildDevice(gladys, devolo));
      if (published.length > 0) await gladys.publishDiscoveredDevices(published);
      return published;
    },

    start() {
      service.stop();
      if (!client) return;
      timer = setInterval(() => service.refresh(), config.poll_frequency * 1000);
      timer.unref?.();
    },

    stop() {
      if (timer) clearInterval(timer);
      timer = null;
    },

    /** Command coming from Gladys: a controllable feature changed. */
    async setValue(device, feature, value) {
      if (!client) throw new Error(notConfigured().en);
      const devolo =
        devices.get(device.external_id) ??
        (await service.refresh(), devices.get(device.external_id));
      const ids = gladys.externalIds(DEVICE_TYPE, devolo?.id ?? '');
      const target = devolo?.features.find((f) => ids.feature(f.kind) === feature.external_id);
      if (!target) throw new Error(`Unknown feature ${feature.external_id}`);
      switch (target.kind) {
        case KINDS.SWITCH:
          await client.invoke(target.uid, value ? 'turnOn' : 'turnOff');
          break;
        case KINDS.DIMMER:
        case KINDS.SHUTTER:
        case KINDS.THERMOSTAT:
          await client.invoke(target.uid, 'sendValue', [Number(value)]);
          break;
        default:
          throw new Error(`Feature ${target.kind} is read-only`);
      }
      await gladys.publishState(feature.external_id, Number(value));
    },

    /** Set the target temperature of a thermostat device (scene action). */
    async setThermostat(deviceExternalId, temperature) {
      if (!devices.has(deviceExternalId)) await service.refresh();
      const devolo = devices.get(deviceExternalId);
      const thermostat = devolo?.features.find((f) => f.kind === KINDS.THERMOSTAT);
      if (!thermostat) throw new Error(`${deviceExternalId} is not a devolo thermostat`);
      const value = Math.min(thermostat.max, Math.max(thermostat.min, Number(temperature)));
      const ids = gladys.externalIds(DEVICE_TYPE, devolo.id);
      await service.setValue(
        { external_id: deviceExternalId },
        { external_id: ids.feature(KINDS.THERMOSTAT) },
        value,
      );
      return value;
    },

    /** Summary for the config button and the dashboard widget. */
    status() {
      return {
        configured: client !== null,
        connected: connected === true,
        deviceCount: devices.size,
        lastUpdate,
      };
    },
  };
  return service;
}
