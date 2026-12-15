// Scene actions, declared in the manifest `scene_actions`, keyed by the same
// key. Never fire a scene event as a consequence of an action (loop risk).

export const SCENE_ACTIONS = {
  async refresh_devices(service) {
    const list = await service.refresh();
    if (list === null) throw new Error('The devolo central unit is not reachable');
    return { device_count: list.length };
  },

  async set_thermostat(service, { fields }) {
    const temperature = await service.setThermostat(fields.device, fields.temperature);
    return { temperature };
  },
};
