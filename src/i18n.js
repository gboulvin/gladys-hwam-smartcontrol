// Messages shown by the code (action results, widget texts), in the four
// languages of the integration. Gladys picks the user's language and falls back
// to `en`.

export const MESSAGES = {
  noStove: {
    en: 'Enter the stove address in the configuration first.',
    fr: "Renseignez d'abord l'adresse du poêle dans la configuration.",
    de: 'Geben Sie zuerst die Adresse des Ofens in der Konfiguration ein.',
    es: 'Introduzca primero la dirección de la estufa en la configuración.',
  },
  unreachable: {
    en: 'The stove does not answer: check its address and that it is powered on.',
    fr: "Le poêle ne répond pas : vérifiez son adresse et qu'il est sous tension.",
    de: 'Der Ofen antwortet nicht: Prüfen Sie Adresse und Stromversorgung.',
    es: 'La estufa no responde: compruebe su dirección y que esté encendida.',
  },
  ignitionStarted: {
    en: 'Ignition started.',
    fr: "L'allumage est lancé.",
    de: 'Die Zündung wurde gestartet.',
    es: 'Se ha iniciado el encendido.',
  },
  timeSynced: {
    en: 'The stove clock is set to the current time.',
    fr: "L'horloge du poêle est mise à l'heure.",
    de: 'Die Uhr des Ofens wurde gestellt.',
    es: 'El reloj de la estufa se ha puesto en hora.',
  },
  initFailed: {
    en: 'The stove cannot be reached, check its address and the integration logs.',
    fr: "Le poêle est injoignable, vérifiez son adresse et les logs de l'intégration.",
    de: 'Der Ofen ist nicht erreichbar, prüfen Sie Adresse und Logs der Integration.',
    es: 'No se puede contactar con la estufa, revise su dirección y los logs.',
  },
};

export const PHASE_LABELS = {
  ignition: { en: 'Ignition', fr: 'Allumage', de: 'Zündung', es: 'Encendido' },
  burn: { en: 'Burning', fr: 'Combustion', de: 'Verbrennung', es: 'Combustión' },
  glow: { en: 'Embers', fr: 'Braises', de: 'Glut', es: 'Brasas' },
  standby: { en: 'Standby', fr: 'Veille', de: 'Bereitschaft', es: 'En espera' },
};

export function connectionTest({ name, firmware }) {
  const label = name || 'HWAM';
  return {
    en: `Stove "${label}" reached (firmware ${firmware}).`,
    fr: `Poêle « ${label} » joint (firmware ${firmware}).`,
    de: `Ofen „${label}“ erreicht (Firmware ${firmware}).`,
    es: `Estufa «${label}» alcanzada (firmware ${firmware}).`,
  };
}

export function burnLevelSet(level) {
  return {
    en: `Burn level set to ${level}.`,
    fr: `Niveau de combustion réglé sur ${level}.`,
    de: `Abbrandstufe auf ${level} gestellt.`,
    es: `Nivel de combustión ajustado a ${level}.`,
  };
}

export function nightLoweringSet(enabled) {
  return enabled
    ? {
        en: 'Night lowering enabled.',
        fr: 'Abaissement nocturne activé.',
        de: 'Nachtabsenkung aktiviert.',
        es: 'Descenso nocturno activado.',
      }
    : {
        en: 'Night lowering disabled.',
        fr: 'Abaissement nocturne désactivé.',
        de: 'Nachtabsenkung deaktiviert.',
        es: 'Descenso nocturno desactivado.',
      };
}
