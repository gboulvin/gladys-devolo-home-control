// Entry point: wires the SDK to the service (src/service.js). Handlers are
// registered BEFORE connect(). The SDK reads GLADYS_HOST_API_URL,
// GLADYS_INTEGRATION_TOKEN and GLADYS_INTEGRATION_SELECTOR by itself.

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { createService } from './src/service.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';
import { t } from './src/devices.js';

const gladys = new GladysIntegration();
const service = createService(gladys);
service.configure(normalizeConfig());

gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await service.discover();
});

gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  await service.setValue(device, feature, value);
});

// Config screen button: check the connection to the central unit.
gladys.onAction('test_connection', async () => {
  const list = await service.refresh();
  if (list === null) {
    throw new Error('The devolo central unit is not reachable: check the address and the account.');
  }
  const n = list.length;
  return t(
    `Connected: ${n} device(s) found.`,
    `Connecté : ${n} appareil(s) trouvé(s).`,
    `Verbunden: ${n} Gerät(e) gefunden.`,
    `Conectado: ${n} dispositivo(s) encontrado(s).`,
  );
});

for (const [key, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(key, (fields) => handler(service, { fields }));
}

for (const [key, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(key, (request) => widget.get(service, request));
  gladys.onWidgetAction(key, (actionKey, params) => widget.action(service, { actionKey, params }));
}

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  service.configure(normalizeConfig(newConfig));
  await service.discover();
  service.start();
  refreshWidgets(gladys);
});

gladys.on('connected', async () => {
  try {
    service.configure(normalizeConfig(await gladys.getConfig()));
    await service.discover();
    service.start();
    refreshWidgets(gladys);
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(
        false,
        t(
          'Initialization failed, check the integration logs.',
          "L'initialisation a échoué, consultez les logs de l'intégration.",
          'Die Initialisierung ist fehlgeschlagen, siehe Protokoll der Integration.',
          'La inicialización falló, consulte los registros de la integración.',
        ),
      )
      .catch(() => {});
  }
});

gladys.on('disconnected', () => service.stop());
gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
  service.stop();
});

logger.info('Starting the devolo Home Control integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
