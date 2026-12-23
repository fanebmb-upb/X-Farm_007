# X_Farm hardware concepts

Three devices designed by the X_Farm team and shown on `/hardware`. They are **concept designs**: nothing has been built, measured, or certified, and the app still runs on simulated sensors only. The 3D models are generated in `tools/render/devices.py`; they are for presentation, not manufacturing files.

| Device | Job | Planned parts | Covers these app measurements |
| --- | --- | --- | --- |
| **Node** | Senses | ESP32-S3, Sensirion SCD41, RS485 soil probe, AS7341, AS7331, 18650 cell, USB-C | soil moisture, soil temperature, EC, pH, air temperature, humidity, CO₂, light (PPFD estimate), UVA, UVB |
| **Flow** | Waters | ESP32-C3, 12 V diaphragm pump, two normally closed 12 V valves, turbine flow meter, tank level and leak sensors | reservoir |
| **Climate** | Air and light | ESP32-C3, 24 V variable-speed ring fan with speed feedback, dimmable 24 V LED bar | acts only |

Oxygen has no planned sensor and stays simulated.

## Rules shared with the app

- Irrigation starts under 32% soil moisture (adjustable 5–80%).
- Ventilation starts above 26 °C (adjustable 10–45 °C).
- Lighting holds 350 µmol/m²/s between 06:00 and 19:00 (adjustable 50–1600).

## Safety requirements

- Flow: outputs off at power-up and after reset, 60 s maximum run, stop under 5% tank level or after 5 s without flow, physical stop button.
- Climate: light dims when hot, alarm when the fan stops, everything off after a fault.
- Low voltage only. No mains wiring in any device.

## Data contract

Devices should send the `SensorObservation` shape from `lib/sensors/adapter.ts`: `sensorId`, `metric`, `timestamp`, `value`, `unit`, `zoneId`, `plantId`. No receiving endpoint exists yet.
