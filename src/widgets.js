// -----------------------------------------------------------------------------
// Dashboard widget: the stove at a glance. The device-bound `value` tiles are
// LIVE (they follow the published states); the status rows are computed from
// the last read and refreshed by a nudge after each poll (see index.js).
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { PHASE_LABELS, MESSAGES } from './i18n.js';
import { PHASE_KEYS } from './stove.js';
import { FEATURE, igniteStove, isOnline, lastReading, stove } from './devices/stove.js';

const logger = createLogger({ name: 'widgets' });

export const STOVE_STATUS_WIDGET = 'stove_status';
const ACTIONS = { IGNITE: 'ignite' };

const L = {
  phase: { en: 'Combustion', fr: 'Combustion', de: 'Verbrennung', es: 'Combustión' },
  connection: { en: 'Connection', fr: 'Connexion', de: 'Verbindung', es: 'Conexión' },
  online: { en: 'Online', fr: 'En ligne', de: 'Online', es: 'En línea' },
  offline: { en: 'Unreachable', fr: 'Injoignable', de: 'Nicht erreichbar', es: 'Sin conexión' },
  alarms: { en: 'Alarms', fr: 'Alarmes', de: 'Alarme', es: 'Alarmas' },
  none: { en: 'None', fr: 'Aucune', de: 'Keine', es: 'Ninguna' },
  refuel: { en: 'Refuel', fr: 'Rechargement', de: 'Nachlegen', es: 'Recarga' },
  refuelNow: { en: 'Add wood', fr: 'Ajouter du bois', de: 'Holz nachlegen', es: 'Añadir leña' },
  refuelOk: { en: 'Not needed', fr: 'Pas nécessaire', de: 'Nicht nötig', es: 'No necesaria' },
  stoveTemp: { en: 'Stove', fr: 'Poêle', de: 'Ofen', es: 'Estufa' },
  roomTemp: { en: 'Room', fr: 'Pièce', de: 'Raum', es: 'Habitación' },
  burnLevel: {
    en: 'Burn level',
    fr: 'Niveau de combustion',
    de: 'Abbrandstufe',
    es: 'Nivel de combustión',
  },
  ignite: {
    en: 'Start ignition',
    fr: "Lancer l'allumage",
    de: 'Zündung starten',
    es: 'Iniciar encendido',
  },
};

function alarmColor(reading) {
  if (reading.safetyAlarms.length > 0) {
    return WIDGET_COLORS.DANGER;
  }
  return reading.maintenanceAlarms.length > 0 ? WIDGET_COLORS.WARNING : WIDGET_COLORS.SUCCESS;
}

function statusItems(reading) {
  const online = isOnline() !== false;
  const items = [
    {
      label: L.connection,
      icon: 'wifi',
      value: online ? L.online : L.offline,
      color: online ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.DANGER,
    },
  ];
  if (!reading) {
    return items;
  }
  const alarms = [...reading.safetyAlarms, ...reading.maintenanceAlarms];
  items.push(
    {
      label: L.phase,
      icon: 'flame',
      value: PHASE_LABELS[PHASE_KEYS[reading.phase]],
      color: WIDGET_COLORS.PRIMARY,
    },
    {
      label: L.alarms,
      icon: 'alert-triangle',
      value: alarms.length === 0 ? L.none : alarms.join(', '),
      color: alarmColor(reading),
    },
    {
      label: L.refuel,
      icon: 'clock',
      value: reading.refillAlarm ? L.refuelNow : L.refuelOk,
      color: reading.refillAlarm ? WIDGET_COLORS.WARNING : WIDGET_COLORS.NEUTRAL,
    },
  );
  return items;
}

export const WIDGETS = {
  [STOVE_STATUS_WIDGET]: {
    async get(gladys, { config }) {
      logger.debug(`onWidgetGet <- ${STOVE_STATUS_WIDGET}`);
      const { features } = stove.buildDevice(gladys, config);
      // Read the ids from the discovery payload, so widget and device agree.
      const featureId = (key) => features.find((f) => f.external_id.endsWith(key)).external_id;
      return {
        // Safety net: index.js nudges the widget after each poll.
        ttl_seconds: 120,
        components: [
          {
            type: 'value',
            label: L.stoveTemp,
            icon: 'thermometer',
            device_feature: featureId(FEATURE.STOVE_TEMPERATURE),
          },
          {
            type: 'value',
            label: L.roomTemp,
            icon: 'home',
            device_feature: featureId(FEATURE.ROOM_TEMPERATURE),
          },
          {
            type: 'value',
            label: L.burnLevel,
            icon: 'flame',
            device_feature: featureId(FEATURE.BURN_LEVEL),
          },
          { type: 'status', items: statusItems(lastReading()) },
          // `params` are declared here and sent back as-is: the handler never
          // receives user input.
          {
            type: 'button',
            label: L.ignite,
            icon: 'play',
            style: 'secondary',
            action: { key: ACTIONS.IGNITE, params: {} },
          },
        ],
      };
    },

    async action(gladys, { actionKey, config }) {
      logger.info(`onWidgetAction <- ${STOVE_STATUS_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.IGNITE) {
        if (!config.host) {
          throw new Error(MESSAGES.noStove.en);
        }
        return igniteStove(config);
      }
      // Throwing acks the action as failed: the message reaches the user.
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
