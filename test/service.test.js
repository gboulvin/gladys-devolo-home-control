import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createService, TRIGGERS } from '../src/service.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';

const raw = JSON.parse(await readFile(new URL('./fixtures/items.json', import.meta.url), 'utf8'));
const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const clone = (value) => JSON.parse(JSON.stringify(value));

// A central unit whose items the test can change, recording the commands.
function setup(options = {}) {
  const gladys = createFakeGladys();
  const unit = { items: clone(raw), commands: [], down: false };
  const service = createService(gladys, {
    createClient: () => ({
      async getItems() {
        if (unit.down) throw new Error('offline');
        return unit.items.map((i) => ({ uid: i.UID, properties: i.properties }));
      },
      async invoke(uid, operation, args = []) {
        unit.commands.push({ uid, operation, args });
      },
    }),
  });
  service.configure(
    normalizeConfig({ host: 'h', username: 'u', password: 'p', ...options.config }),
  );
  return { gladys, service, unit };
}

const item = (unit, uid) => unit.items.find((i) => i.UID === uid);
const events = (gladys, key) => gladys.fake.sceneEvents.filter((e) => e.key === key);
const ID = (gladys, node) => gladys.externalIds('devolo', node);

test('discovery publishes one valid Gladys device per devolo device', async () => {
  const { gladys, service } = setup();
  const published = await service.discover();
  assert.equal(published.length, 7);
  assert.equal(gladys.fake.discoveredDevices.length, 7);
  const dimmer = gladys.fake.discoveredDevices.find((d) => d.name === 'Dimmer');
  assert.deepEqual(
    dimmer.features.map((f) => f.type),
    ['brightness', 'binary'],
  );
  for (const feature of gladys.fake.discoveredDevices.flatMap((d) => d.features)) {
    for (const key of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
      assert.notEqual(feature[key], undefined, `${feature.external_id} misses ${key}`);
    }
  }
});

test('discovery also publishes the first states', async () => {
  const { gladys, service } = setup();
  await service.discover();
  const ids = ID(gladys, 'ZWave:CBC56091/2');
  assert.equal(gladys.fake.lastState(ids.feature('power')), 42.5);
  assert.equal(gladys.fake.lastState(ids.feature('switch')), 1);
});

test('an unconfigured integration publishes nothing and reports it', async () => {
  const gladys = createFakeGladys();
  const service = createService(gladys);
  service.configure(normalizeConfig());
  assert.deepEqual(await service.discover(), []);
  assert.equal(gladys.fake.connectionStatus?.connected ?? false, false);
  assert.equal(await service.refresh(), null);
});

test('the first read fires nothing, a motion fires one event on the rising edge', async () => {
  const { gladys, service, unit } = setup();
  await service.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 0);
  const motion = item(unit, 'devolo.BinarySensor:hdm:ZWave:CBC56091/6');
  motion.properties.state = 1;
  await service.refresh();
  await service.refresh();
  const fired = events(gladys, TRIGGERS.MOTION_DETECTED);
  assert.equal(fired.length, 1);
  assert.equal(fired[0].data.device, ID(gladys, 'ZWave:CBC56091/6').device);
  assert.equal(fired[0].data.device_name, 'Hall motion');
  motion.properties.state = 0;
  await service.refresh();
  assert.equal(events(gladys, TRIGGERS.MOTION_DETECTED).length, 1, 'the clear fires nothing');
});

test('a door fires on every change with its new state', async () => {
  const { gladys, service, unit } = setup();
  await service.refresh();
  const door = item(unit, 'devolo.BinarySensor:hdm:ZWave:CBC56091/7');
  door.properties.state = 1;
  await service.refresh();
  door.properties.state = 0;
  await service.refresh();
  assert.deepEqual(
    events(gladys, TRIGGERS.OPENING_CHANGED).map((e) => e.data.state),
    ['open', 'closed'],
  );
});

test('the low battery trigger fires once when the level crosses the threshold', async () => {
  const { gladys, service, unit } = setup();
  await service.refresh();
  const radiator = item(unit, 'devolo.MultiLevelSwitch:hdm:ZWave:CBC56091/4');
  radiator.properties.batteryLevel = 10;
  await service.refresh();
  radiator.properties.batteryLevel = 9;
  await service.refresh();
  const fired = events(gladys, TRIGGERS.BATTERY_LOW);
  assert.equal(fired.length, 1);
  assert.equal(fired[0].data.battery, 10);
});

test('losing then recovering the central unit fires each trigger once', async () => {
  const { gladys, service, unit } = setup();
  await service.refresh();
  unit.down = true;
  await service.refresh();
  await service.refresh();
  assert.equal(events(gladys, TRIGGERS.GATEWAY_LOST).length, 1);
  assert.equal(service.status().connected, false);
  unit.down = false;
  await service.refresh();
  assert.equal(events(gladys, TRIGGERS.GATEWAY_RESTORED).length, 1);
  assert.equal(service.status().connected, true);
});

test('a central unit down at start is not a "lost" event', async () => {
  const { gladys, service, unit } = setup();
  unit.down = true;
  await service.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('every event only carries keys the trigger declares', async () => {
  const { gladys, service, unit } = setup();
  await service.refresh();
  item(unit, 'devolo.BinarySensor:hdm:ZWave:CBC56091/6').properties.state = 1;
  item(unit, 'devolo.BinarySensor:hdm:ZWave:CBC56091/7').properties.state = 1;
  item(unit, 'devolo.MultiLevelSwitch:hdm:ZWave:CBC56091/4').properties.batteryLevel = 5;
  unit.down = true;
  await service.refresh();
  unit.down = false;
  await service.refresh();
  assert.equal(new Set(gladys.fake.sceneEvents.map((e) => e.key)).size, 5);
  for (const { key, data } of gladys.fake.sceneEvents) {
    const trigger = manifest.scene_triggers.find((t) => t.key === key);
    const declared = [...(trigger.fields ?? []), ...(trigger.variables ?? [])].map((f) => f.key);
    for (const name of Object.keys(data)) {
      assert.ok(declared.includes(name), `${key}: data.${name} is not declared`);
    }
  }
});

test('commands go to the right item and the state is published', async () => {
  const { gladys, service, unit } = setup();
  await service.discover();
  const plug = gladys.fake.discoveredDevices.find((d) => d.name === 'Lamp plug');
  const feature = plug.features.find((f) => f.name === 'Switch');
  await service.setValue(plug, feature, 0);
  await service.setValue(plug, feature, 1);
  const dimmer = gladys.fake.discoveredDevices.find((d) => d.name === 'Dimmer');
  await service.setValue(
    dimmer,
    dimmer.features.find((f) => f.name === 'Brightness'),
    80,
  );
  assert.deepEqual(
    unit.commands.map((c) => [c.operation, c.args]),
    [
      ['turnOff', []],
      ['turnOn', []],
      ['sendValue', [80]],
    ],
  );
  assert.equal(gladys.fake.lastState(dimmer.features[0].external_id), 80);
});

test('a read-only feature and an unknown feature are refused', async () => {
  const { gladys, service } = setup();
  await service.discover();
  const plug = gladys.fake.discoveredDevices.find((d) => d.name === 'Lamp plug');
  await assert.rejects(
    service.setValue(
      plug,
      plug.features.find((f) => f.name === 'Power'),
      5,
    ),
    /read-only/,
  );
  await assert.rejects(service.setValue(plug, { external_id: 'nope' }, 1), /Unknown feature/);
});

test('the poll timer reads the central unit at the configured interval', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const { service } = setup({ config: { poll_frequency: 20 } });
  let reads = 0;
  const original = service.refresh;
  service.refresh = () => {
    reads += 1;
    return original();
  };
  service.start();
  t.mock.timers.tick(60_000);
  service.stop();
  t.mock.timers.tick(60_000);
  assert.equal(reads, 3);
});

// --- Scene actions ------------------------------------------------------------

test('refresh_devices answers the device count', async () => {
  const { service } = setup();
  assert.deepEqual(await SCENE_ACTIONS.refresh_devices(service), { device_count: 7 });
});

test('refresh_devices fails when the central unit is down', async () => {
  const { service, unit } = setup();
  unit.down = true;
  await assert.rejects(SCENE_ACTIONS.refresh_devices(service), /not reachable/);
});

test('set_thermostat clamps to the range and sends the value', async () => {
  const { gladys, service, unit } = setup();
  const device = ID(gladys, 'ZWave:CBC56091/4').device;
  assert.deepEqual(
    await SCENE_ACTIONS.set_thermostat(service, { fields: { device, temperature: 21 } }),
    { temperature: 21 },
  );
  assert.deepEqual(
    await SCENE_ACTIONS.set_thermostat(service, { fields: { device, temperature: 30 } }),
    { temperature: 24 },
  );
  assert.deepEqual(
    unit.commands.map((c) => c.args),
    [[21], [24]],
  );
});

test('set_thermostat refuses a device that is not a thermostat', async () => {
  const { gladys, service } = setup();
  const device = ID(gladys, 'ZWave:CBC56091/2').device;
  await assert.rejects(
    SCENE_ACTIONS.set_thermostat(service, { fields: { device, temperature: 20 } }),
    /not a devolo thermostat/,
  );
});

test('scene actions run through the fake Gladys', async () => {
  const gladys = createFakeGladys();
  const { service } = setup();
  gladys.onSceneAction('refresh_devices', () => SCENE_ACTIONS.refresh_devices(service));
  const ack = await gladys.fake.sceneAction('refresh_devices', {});
  assert.equal(ack.success, true);
  assert.deepEqual(ack.data, { outputs: { device_count: 7 } });
});

// --- Widget -------------------------------------------------------------------

const widget = WIDGETS[STATUS_WIDGET];
const statusItems = (content) => content.components.find((c) => c.type === 'status').items;

test('the widget content is valid and shows the connection and the devices', async () => {
  const { service } = setup();
  await service.refresh();
  const content = await widget.get(service, { language: 'en' });
  assert.deepEqual(validateWidgetContent(content), []);
  const [connection, devices] = statusItems(content);
  assert.equal(connection.color, 'success');
  assert.equal(devices.value, '7');
});

test('the widget shows a lost connection and an unconfigured integration', async () => {
  const { service, unit } = setup();
  await service.refresh();
  unit.down = true;
  await service.refresh();
  assert.equal(statusItems(await widget.get(service, { language: 'fr' }))[0].color, 'danger');

  const gladys = createFakeGladys();
  const empty = createService(gladys);
  empty.configure(normalizeConfig());
  const content = await widget.get(empty, { language: 'en' });
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(statusItems(content)[0].color, 'warning');
});

test('the widget refresh button reads the central unit and answers a toast', async () => {
  const { service } = setup();
  const content = await widget.get(service, { language: 'en' });
  const { action } = content.components.find((c) => c.type === 'button');
  const toast = await widget.action(service, { actionKey: action.key, params: {} });
  assert.ok(toast.en.length <= 200);
  assert.equal(service.status().deviceCount, 7);
  await assert.rejects(widget.action(service, { actionKey: 'unknown' }), /Unknown widget action/);
});

test('refreshWidgets nudges every widget', () => {
  const gladys = createFakeGladys();
  refreshWidgets(gladys);
  assert.deepEqual(gladys.fake.widgetRefreshes, Object.keys(WIDGETS));
});
