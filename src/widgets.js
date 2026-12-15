// Dashboard widget "devolo central unit": connection, device count, last
// update and a refresh button. Content is declarative: the core renders it.

import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { t } from './devices.js';

export const STATUS_WIDGET = 'gateway_status';
const ACTIONS = { REFRESH: 'refresh' };

export const WIDGETS = {
  [STATUS_WIDGET]: {
    async get(service, { language }) {
      const { configured, connected, deviceCount, lastUpdate } = service.status();
      let connection = {
        value: t('Connected', 'Connectée', 'Verbunden', 'Conectada'),
        color: WIDGET_COLORS.SUCCESS,
      };
      if (!configured) {
        connection = {
          value: t('Not configured', 'Non configurée', 'Nicht konfiguriert', 'Sin configurar'),
          color: WIDGET_COLORS.WARNING,
        };
      } else if (!connected) {
        connection = {
          value: t('Unreachable', 'Injoignable', 'Nicht erreichbar', 'Inalcanzable'),
          color: WIDGET_COLORS.DANGER,
        };
      }
      const items = [
        {
          label: t('Connection', 'Connexion', 'Verbindung', 'Conexión'),
          icon: 'wifi',
          ...connection,
        },
        {
          label: t('Devices', 'Appareils', 'Geräte', 'Dispositivos'),
          icon: 'cpu',
          value: String(deviceCount),
          color: WIDGET_COLORS.NEUTRAL,
        },
        {
          label: t(
            'Last update',
            'Dernière mise à jour',
            'Letzte Aktualisierung',
            'Última actualización',
          ),
          icon: 'clock',
          value: lastUpdate
            ? lastUpdate.toLocaleTimeString(language || 'en', {
                hour: '2-digit',
                minute: '2-digit',
              })
            : '-',
          color: WIDGET_COLORS.NEUTRAL,
        },
      ];
      return {
        ttl_seconds: 60,
        components: [
          { type: 'status', items },
          {
            type: 'button',
            label: t('Refresh', 'Rafraîchir', 'Aktualisieren', 'Actualizar'),
            icon: 'refresh-cw',
            style: 'secondary',
            action: { key: ACTIONS.REFRESH },
          },
        ],
      };
    },

    async action(service, { actionKey }) {
      if (actionKey !== ACTIONS.REFRESH) throw new Error(`Unknown widget action: ${actionKey}`);
      const list = await service.refresh();
      if (list === null) throw new Error('The devolo central unit is not reachable');
      return t(
        'Devices refreshed.',
        'Appareils rafraîchis.',
        'Geräte aktualisiert.',
        'Dispositivos actualizados.',
      );
    },
  },
};

/** Ask the core to re-pull the widgets now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) gladys.requestWidgetRefresh(key);
}
