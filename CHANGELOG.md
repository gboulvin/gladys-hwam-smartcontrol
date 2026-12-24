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

## [1.1.0] - 2026-12-03

### Added

- First version of the HWAM SmartControl integration, created from the Gladys JavaScript template.
- Local control of HWAM wood stoves through their SmartControl Wi-Fi module (no cloud): stove and room temperatures, oxygen level, combustion phase, alarms, time before refuel, burn level, night lowering and an ignition button.
- Scene triggers: safety alarm, refuel needed, combustion phase changed, stove unreachable.
- Scene actions: start the ignition, set the burn level, night lowering, set the stove clock.
- "Stove" dashboard widget and a "Test the connection" button in the configuration.
- Manifest texts, messages and documentation in English, French, German and Spanish, with a cover image drawn for the integration.

### Changed

- The SDK `@gladysassistant/integration-sdk` is already at its latest version (0.16.1), no bump was needed.

### Removed

- The demonstration devices, weather driver, scene and widget examples of the template.

[Unreleased]: https://github.com/gboulvin/gladys-hwam-smartcontrol/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-hwam-smartcontrol/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-hwam-smartcontrol/releases/tag/v1.1.0
