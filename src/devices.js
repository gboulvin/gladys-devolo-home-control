// Conversion between devolo devices and Gladys devices.
//
// One Gladys device per physical devolo device (Z-Wave node). External ids
// are forever: the device id is the Z-Wave node id given by the central unit,
// the feature id is the kind below. Never rename them.

import {
  DEVICE_FEATURE_CATEGORIES as CATEGORY,
  DEVICE_FEATURE_TYPES as TYPE,
  DEVICE_FEATURE_UNITS as UNIT,
} from '@gladysassistant/integration-sdk';
import { KINDS } from './devolo.js';

export const DEVICE_TYPE = 'devolo';

// Gladys feature description per kind. `read_only`, `has_feedback`, `min` and
// `max` are mandatory on every feature (Gladys stores them NOT NULL).
function featureSpec(kind, devolo) {
  const hasDimmer = devolo.features.some((f) => f.kind === KINDS.DIMMER);
  const feature = devolo.features.find((f) => f.kind === kind);
  switch (kind) {
    case KINDS.SWITCH:
      return {
        name: hasDimmer ? 'On/Off' : 'Switch',
        category: hasDimmer ? CATEGORY.LIGHT : CATEGORY.SWITCH,
        type: hasDimmer ? TYPE.LIGHT.BINARY : TYPE.SWITCH.BINARY,
        min: 0,
        max: 1,
        read_only: false,
      };
    case KINDS.DIMMER:
      return {
        name: 'Brightness',
        category: CATEGORY.LIGHT,
        type: TYPE.LIGHT.BRIGHTNESS,
        unit: UNIT.PERCENT,
        min: 0,
        max: 100,
        read_only: false,
      };
    case KINDS.THERMOSTAT:
      return {
        name: 'Target temperature',
        category: CATEGORY.THERMOSTAT,
        type: TYPE.THERMOSTAT.TARGET_TEMPERATURE,
        unit: UNIT.CELSIUS,
        min: feature.min,
        max: feature.max,
        read_only: false,
      };
    case KINDS.SHUTTER:
      return {
        name: 'Shutter position',
        category: CATEGORY.SHUTTER,
        type: TYPE.SHUTTER.POSITION,
        unit: UNIT.PERCENT,
        min: 0,
        max: 100,
        read_only: false,
      };
    case KINDS.POWER:
      return {
        name: 'Power',
        category: CATEGORY.ENERGY_SENSOR,
        type: TYPE.ENERGY_SENSOR.POWER,
        unit: UNIT.WATT,
        min: 0,
        max: 100000,
        read_only: true,
      };
    case KINDS.ENERGY:
      return {
        name: 'Energy',
        category: CATEGORY.ENERGY_SENSOR,
        type: TYPE.ENERGY_SENSOR.ENERGY,
        unit: UNIT.KILOWATT_HOUR,
        min: 0,
        max: 1000000,
        read_only: true,
      };
    case KINDS.TEMPERATURE:
      return {
        name: 'Temperature',
        category: CATEGORY.TEMPERATURE_SENSOR,
        type: TYPE.SENSOR.DECIMAL,
        unit: UNIT.CELSIUS,
        min: -50,
        max: 100,
        read_only: true,
      };
    case KINDS.HUMIDITY:
      return {
        name: 'Humidity',
        category: CATEGORY.HUMIDITY_SENSOR,
        type: TYPE.SENSOR.DECIMAL,
        unit: UNIT.PERCENT,
        min: 0,
        max: 100,
        read_only: true,
      };
    case KINDS.LUMINANCE:
      return {
        name: 'Luminance',
        category: CATEGORY.LIGHT_SENSOR,
        type: TYPE.SENSOR.DECIMAL,
        unit: UNIT.PERCENT,
        min: 0,
        max: 100,
        read_only: true,
      };
    case KINDS.MOTION:
      return {
        name: 'Motion',
        category: CATEGORY.MOTION_SENSOR,
        type: TYPE.SENSOR.BINARY,
        min: 0,
        max: 1,
        read_only: true,
      };
    case KINDS.OPENING:
      return {
        name: 'Opening',
        category: CATEGORY.OPENING_SENSOR,
        type: TYPE.SENSOR.BINARY,
        min: 0,
        max: 1,
        read_only: true,
      };
    case KINDS.BATTERY:
      return {
        name: 'Battery',
        category: CATEGORY.BATTERY,
        type: TYPE.BATTERY.INTEGER,
        unit: UNIT.PERCENT,
        min: 0,
        max: 100,
        read_only: true,
      };
    default:
      throw new Error(`Unknown feature kind ${kind}`);
  }
}

/** Gladys device (discovery payload) for a grouped devolo device. */
export function buildDevice(gladys, devolo) {
  const ids = gladys.externalIds(DEVICE_TYPE, devolo.id);
  return {
    name: devolo.name,
    external_id: ids.device,
    features: devolo.features.map((feature) => {
      const spec = featureSpec(feature.kind, devolo);
      return {
        ...spec,
        external_id: ids.feature(feature.kind),
        has_feedback: !spec.read_only,
        keep_history: true,
      };
    }),
  };
}

/** Value Gladys stores for a feature. */
export const stateOf = (feature) => feature.value;

/** Messages in the four languages the integration speaks. */
export const t = (en, fr, de, es) => ({ en, fr, de, es });
