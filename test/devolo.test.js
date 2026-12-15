import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DevoloClient, DevoloError, KINDS, groupDevices, nodeIdOf } from '../src/devolo.js';

const raw = JSON.parse(await readFile(new URL('./fixtures/items.json', import.meta.url), 'utf8'));
const items = raw.map((item) => ({ uid: item.UID, properties: item.properties }));

const kindsOf = (devices, id) =>
  Object.fromEntries(devices.find((d) => d.id === id).features.map((f) => [f.kind, f.value]));

test('nodeIdOf extracts the Z-Wave node of an item uid', () => {
  assert.equal(nodeIdOf('devolo.Meter:hdm:ZWave:CBC56091/2#2'), 'ZWave:CBC56091/2');
  assert.equal(nodeIdOf('devolo.Unknown:nothing'), null);
});

test('items of one node are grouped into one device', () => {
  const devices = groupDevices(items);
  assert.deepEqual(
    devices.map((d) => d.name),
    [
      'Lamp plug',
      'Dimmer',
      'Radiator',
      'Living shutter',
      'Hall motion',
      'Front door',
      'Humidity probe',
    ],
  );
  assert.deepEqual(kindsOf(devices, 'ZWave:CBC56091/2'), {
    [KINDS.SWITCH]: 1,
    [KINDS.POWER]: 42.5,
    [KINDS.ENERGY]: 12.3,
  });
});

test('the device kinds are read from the item types', () => {
  const devices = groupDevices(items);
  assert.deepEqual(kindsOf(devices, 'ZWave:CBC56091/3'), { [KINDS.DIMMER]: 60, [KINDS.SWITCH]: 0 });
  assert.deepEqual(kindsOf(devices, 'ZWave:CBC56091/4'), {
    [KINDS.THERMOSTAT]: 19,
    [KINDS.BATTERY]: 80,
    [KINDS.TEMPERATURE]: 20.5,
  });
  assert.deepEqual(kindsOf(devices, 'ZWave:CBC56091/5'), { [KINDS.SHUTTER]: 30 });
  assert.deepEqual(kindsOf(devices, 'ZWave:CBC56091/6'), {
    [KINDS.MOTION]: 0,
    [KINDS.BATTERY]: 50,
    [KINDS.LUMINANCE]: 35,
  });
  assert.deepEqual(kindsOf(devices, 'ZWave:CBC56091/7'), {
    [KINDS.OPENING]: 0,
    [KINDS.BATTERY]: 90,
  });
  assert.deepEqual(kindsOf(devices, 'ZWave:CBC56091/8'), { [KINDS.HUMIDITY]: 48 });
});

test('the thermostat keeps the range announced by the central unit', () => {
  const thermostat = groupDevices(items)
    .find((d) => d.id === 'ZWave:CBC56091/4')
    .features.find((f) => f.kind === KINDS.THERMOSTAT);
  assert.equal(thermostat.min, 8);
  assert.equal(thermostat.max, 24);
});

// A fake fetch answering like mydevolo, then like the central unit.
function fakeFetch(calls, { fail = false } = {}) {
  const json = (body, headers = {}) => ({
    ok: true,
    status: 200,
    headers: { get: (name) => headers[name.toLowerCase()] ?? null },
    json: async () => body,
  });
  return async (url, init = {}) => {
    calls.push({ url, init });
    if (fail) throw new Error('offline');
    if (url.endsWith('/users/uuid')) return json({ uuid: 'user-uuid' });
    if (url.endsWith('/hc/gateways/status')) return json({ items: [{ gatewayId: 'GW1' }] });
    if (url.endsWith('/hc/gateways/GW1')) return json({ localPasskey: 'secret-key' });
    if (url.endsWith('/dhlp/port/full')) return json({}, { 'set-cookie': 'SID=abc; Path=/' });
    const { method } = JSON.parse(init.body);
    if (method === 'FIM/getFunctionalItems') return json({ jsonrpc: '2.0', result: raw });
    return json({ jsonrpc: '2.0', result: { ok: true } });
  };
}

const clientConfig = { host: '192.168.1.20', username: 'me', password: 'pw', gateway_id: '' };

test('the client logs in once on mydevolo, then only talks to the central unit', async () => {
  const calls = [];
  const client = new DevoloClient({ config: clientConfig, fetch: fakeFetch(calls) });
  assert.equal((await client.getItems()).length, raw.length);
  await client.getItems();
  const cloud = calls.filter((c) => c.url.includes('mydevolo.com'));
  assert.equal(cloud.length, 3, 'the cloud is only used for the first login');
  const rpc = calls.filter((c) => c.url.endsWith('/remote/json-rpc'));
  assert.equal(rpc.length, 2);
  assert.equal(rpc[0].init.headers.Cookie, 'SID=abc');
  assert.ok(
    calls.every(
      (c) =>
        c.url.startsWith('https://www.mydevolo.com') || c.url.startsWith('http://192.168.1.20/'),
    ),
  );
});

test('the client sends the commands as invokeOperation', async () => {
  const calls = [];
  const client = new DevoloClient({ config: clientConfig, fetch: fakeFetch(calls) });
  await client.invoke('devolo.BinarySwitch:hdm:ZWave:X/1', 'turnOn');
  const body = JSON.parse(calls.at(-1).init.body);
  assert.equal(body.method, 'FIM/invokeOperation');
  assert.deepEqual(body.params, ['devolo.BinarySwitch:hdm:ZWave:X/1', 'turnOn', []]);
});

test('a network failure is a DevoloError', async () => {
  const client = new DevoloClient({ config: clientConfig, fetch: fakeFetch([], { fail: true }) });
  await assert.rejects(client.getItems(), DevoloError);
});

test('an unknown gateway id is refused', async () => {
  const client = new DevoloClient({
    config: { ...clientConfig, gateway_id: 'OTHER' },
    fetch: fakeFetch([]),
  });
  await assert.rejects(client.getItems(), /No devolo central unit/);
});
