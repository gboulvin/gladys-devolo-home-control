# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-15

### Added

- First version of the devolo Home Control integration: lights, plugs, dimmers, thermostats, shutters, motion, door/window, temperature, humidity and luminance sensors, power and energy, and battery level, read locally (polling, 10 to 300 s).
- Scene triggers: motion detected, door or window changed, low battery, central unit lost and back (fired on transitions only).
- Scene actions: refresh the devices, set a thermostat.
- Dashboard widget "devolo central unit": connection, device count, last update, refresh button.
- Manifest and documentation in English, French, German and Spanish.

### Changed

- The SDK `@gladysassistant/integration-sdk` is already at its latest version (0.16.1).
- The protocol with the central unit follows the community library used by Home Assistant and is not yet verified on a real central unit: please report any problem.

### Removed

- The template's demo code: demo devices, weather station, camera, demo widget and trigger.

[Unreleased]: https://github.com/gboulvin/gladys-devolo-home-control/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-devolo-home-control/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-devolo-home-control/releases/tag/v1.1.0
