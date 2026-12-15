# devolo Home Control

Control your devolo Home Control (Z-Wave) central unit from Gladys: lights, plugs, thermostats, sensors and shutters.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **devolo Home Control** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and fill in:

- **Central unit address**: IP address or name of the central unit on your network.
- **mydevolo e-mail** and **password**: your mydevolo account. It is used once, over the Internet, to get the local access key of the central unit. Reading and commands then stay on your local network.
- **Central unit id**: only if your account holds several central units.
- **Refresh interval**: how often the central unit is read (10 to 300 seconds, 30 by default). There is no real-time push.
- **Low battery threshold**: level at which the "low battery" trigger fires.

Save, then use **Test the connection**.

> The protocol with the central unit was written from the community library used by Home Assistant and has not been checked on a real central unit yet. Please report any problem.

## Usage

Start a scan in Gladys: one Gladys device is created per devolo device, with the features it reports:

| devolo device                | Gladys features                          |
| ---------------------------- | ---------------------------------------- |
| Plug, switch                 | on/off, power (W), energy (kWh)          |
| Dimmer, light                | on/off, brightness                       |
| Thermostat                   | target temperature, temperature, battery |
| Shutter                      | position                                 |
| Motion sensor                | motion, luminance, battery               |
| Door/window contact          | opening, battery                         |
| Temperature, humidity sensor | temperature, humidity                    |

## Scenes and dashboards

Triggers: **Motion detected**, **Door or window changed** (open or closed), **Low battery**, **Central unit lost** and **Central unit back**. They fire when the state changes, not on every read.

Actions: **Refresh the devolo devices** (outputs the device count) and **Set a devolo thermostat** (device and temperature in degrees; the value is kept within the range of the thermostat).

Widget **devolo central unit**: connection, number of devices, last update and a refresh button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-devolo-home-control/issues).
