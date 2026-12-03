# HWAM SmartControl

Control and monitor your HWAM wood stove from Gladys, locally: the integration talks directly to the SmartControl Wi-Fi module of the stove, on your home network. No account, no cloud.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **HWAM SmartControl** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

1. Give the SmartControl module a fixed IP address in your router, so that it does not change.
2. In the **Configuration** tab, enter the **Stove address** (IP address or host name) and, if you wish, the refresh interval (one minute minimum).
3. Save, then click **Test the connection**: the stove name and its firmware version are displayed.
4. Open the **Discovery** tab and add the stove.

## Devices

The stove is one Gladys device with these features:

- stove temperature, room temperature and oxygen level (read-only);
- burn level (0 to 5), which you can change;
- night lowering, which you can switch on and off;
- combustion phase (0 ignition, 1 burning, 2 embers, 3 standby);
- safety alarm, maintenance alarm and "refuel needed" (0 or 1);
- time before the next refuel, in minutes;
- an **ignition** button.

The device identifier is built on the name the module reports, not on its IP address: you can change the address later without losing the history.

## Scenes and dashboards

**Triggers** (when...):

- **Safety alarm**: a new safety alarm was raised (variable `alarms`);
- **Refuel needed**: the stove asks for wood (variable `stove_temperature`);
- **Combustion phase changed**: filter on the new phase (variables `phase` and `previous_phase`);
- **Stove unreachable**: the stove stopped answering, once per outage.

**Actions** (then...), each one returns `success`:

- **Start the ignition**;
- **Set the burn level** (0 to 5);
- **Night lowering**: enable or disable;
- **Set the stove clock** to the current time.

**Widget**: the "Stove" widget shows the temperatures, the burn level, the phase, the alarms, the connection and an ignition button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-hwam-smartcontrol/issues).

If the stove is not found, check that Gladys and the module are on the same network and that the address answers in a browser (`http://<address>/get_stove_data`).
