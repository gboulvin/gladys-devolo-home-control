# devolo Home Control

Steuern Sie Ihre devolo-Home-Control-Zentrale (Z-Wave) von Gladys aus: Lampen, Steckdosen, Thermostate, Sensoren und Rollläden.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **devolo Home Control** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Tab **Konfiguration** und tragen Sie ein:

- **Adresse der Zentrale**: IP-Adresse oder Name der Zentrale in Ihrem Netzwerk.
- **mydevolo-E-Mail** und **Passwort**: Ihr mydevolo-Konto. Es wird einmal über das Internet genutzt, um den lokalen Zugangsschlüssel der Zentrale zu holen. Lesen und Befehle bleiben danach in Ihrem lokalen Netzwerk.
- **Zentralen-ID**: nur, wenn Ihr Konto mehrere Zentralen enthält.
- **Leseintervall**: wie oft die Zentrale gelesen wird (10 bis 300 Sekunden, Standard 30). Es gibt keine Echtzeit-Übertragung.
- **Schwelle für schwache Batterie**: Stand, bei dem der Auslöser „Batterie schwach“ ausgelöst wird.

Speichern Sie und nutzen Sie dann **Verbindung testen**.

> Das Protokoll der Zentrale wurde nach der Community-Bibliothek von Home Assistant geschrieben und noch nicht an einer echten Zentrale geprüft. Bitte melden Sie Probleme.

## Verwendung

Starten Sie eine Suche in Gladys: Pro devolo-Gerät wird ein Gladys-Gerät mit den gemeldeten Funktionen angelegt:

| devolo-Gerät               | Gladys-Funktionen                    |
| -------------------------- | ------------------------------------ |
| Steckdose, Schalter        | Ein/Aus, Leistung (W), Energie (kWh) |
| Dimmer, Lampe              | Ein/Aus, Helligkeit                  |
| Thermostat                 | Zieltemperatur, Temperatur, Batterie |
| Rollladen                  | Position                             |
| Bewegungsmelder            | Bewegung, Helligkeit, Batterie       |
| Tür-/Fensterkontakt        | Öffnung, Batterie                    |
| Temperatur-, Feuchtesensor | Temperatur, Feuchtigkeit             |

## Szenen und Dashboards

Auslöser: **Bewegung erkannt**, **Tür oder Fenster geändert** (offen oder geschlossen), **Batterie schwach**, **Zentrale nicht erreichbar** und **Zentrale wieder erreichbar**. Sie lösen bei einer Zustandsänderung aus, nicht bei jedem Lesen.

Aktionen: **devolo-Geräte aktualisieren** (liefert die Geräteanzahl) und **devolo-Thermostat einstellen** (Gerät und Temperatur in Grad; der Wert bleibt im Bereich des Thermostats).

Widget **devolo-Zentrale**: Verbindung, Geräteanzahl, letzte Aktualisierung und eine Aktualisieren-Taste.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-devolo-home-control/issues).
