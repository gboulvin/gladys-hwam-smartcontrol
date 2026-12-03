# HWAM SmartControl

Steuern und überwachen Sie Ihren HWAM-Kaminofen aus Gladys, lokal: Die Integration spricht direkt mit dem SmartControl-WLAN-Modul des Ofens in Ihrem Heimnetz. Kein Konto, keine Cloud.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **HWAM SmartControl** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

1. Geben Sie dem SmartControl-Modul in Ihrem Router eine feste IP-Adresse, damit sie sich nicht ändert.
2. Geben Sie im Tab **Konfiguration** die **Adresse des Ofens** (IP-Adresse oder Hostname) und optional das Aktualisierungsintervall ein (mindestens eine Minute).
3. Speichern Sie und klicken Sie auf **Verbindung testen**: Name und Firmware-Version des Ofens werden angezeigt.
4. Öffnen Sie den Tab **Erkennung** und fügen Sie den Ofen hinzu.

## Geräte

Der Ofen ist ein Gladys-Gerät mit diesen Funktionen:

- Ofentemperatur, Raumtemperatur und Sauerstoffgehalt (nur lesen);
- Abbrandstufe (0 bis 5), die Sie ändern können;
- Nachtabsenkung, die Sie ein- und ausschalten können;
- Verbrennungsphase (0 Zündung, 1 Verbrennung, 2 Glut, 3 Bereitschaft);
- Sicherheitsalarm, Wartungsalarm und „Nachlegen nötig“ (0 oder 1);
- Zeit bis zum nächsten Nachlegen in Minuten;
- eine **Zündungs**-Taste.

Die Gerätekennung basiert auf dem vom Modul gemeldeten Namen, nicht auf der IP-Adresse: Sie können die Adresse später ändern, ohne den Verlauf zu verlieren.

## Szenen und Dashboards

**Auslöser** (wenn...):

- **Sicherheitsalarm**: Ein neuer Sicherheitsalarm wurde ausgelöst (Variable `alarms`);
- **Nachlegen nötig**: Der Ofen verlangt nach Holz (Variable `stove_temperature`);
- **Verbrennungsphase gewechselt**: Filter auf die neue Phase (Variablen `phase` und `previous_phase`);
- **Ofen nicht erreichbar**: Der Ofen antwortet nicht mehr, einmal pro Ausfall.

**Aktionen** (dann...), jede liefert `success`:

- **Zündung starten**;
- **Abbrandstufe einstellen** (0 bis 5);
- **Nachtabsenkung**: aktivieren oder deaktivieren;
- **Ofenuhr stellen** auf die aktuelle Zeit.

**Widget**: Das Widget „Ofen“ zeigt die Temperaturen, die Abbrandstufe, die Phase, die Alarme, die Verbindung und eine Zündungs-Taste.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder öffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-hwam-smartcontrol/issues).

Wird der Ofen nicht gefunden, prüfen Sie, ob Gladys und das Modul im selben Netzwerk sind und die Adresse im Browser antwortet (`http://<Adresse>/get_stove_data`).
