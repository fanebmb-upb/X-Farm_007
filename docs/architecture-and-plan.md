# X_Farm V0.1 architecture and implementation plan

## Repository assessment

The local checkout was empty when Phase 1 began, so there was no application behavior to preserve. The supplied project brief is retained in [`AGENTS.md`](../AGENTS.md). X_Farm is a software-only, simulation-first product; physical hardware, external AI, and a live database are outside the initial foundation.

The project uses Next.js App Router, TypeScript, Tailwind CSS v4, and small shared UI primitives. The dashboard chart is a native SVG component, which avoids a chart dependency while the prototype remains focused. The simulation and domain types live in `lib/`, separate from the presentation in `components/`. Node's built-in test runner exercises the deterministic simulation domain.

## Application architecture

```text
.github/workflows/    CI for typecheck, tests, lint, and production build
app/                    Next.js routes, root layout, global design tokens
components/             Dashboard composition and reusable UI
  ui/                   Shared Button and Icon primitives
lib/                    Domain types, mock data, simulation and persistence
  sensors/              Normalized sensor adapter contract and virtual adapter
tests/                  Deterministic simulation domain tests
docs/                   Architecture, delivery plan, design reference
```

- **Presentation:** Next.js App Router provides the deployable shell. Server-rendered metadata and layout wrap the client dashboard, where local interactions are handled.
- **Pages:** `/` is the public home page, `/hardware` presents the device concepts, and `/farm` is the app. All three work without an account.
- **Pictures instead of live 3D:** the first version drew the greenhouse with three.js in the browser and ran at 2–6 frames per second on an integrated Intel GPU. The scenes, crops, and devices are now rendered once with Blender Cycles and served as WebP from `public/media`. The page only blends, scrolls, or swaps finished images. The render scripts are in `tools/render`.
- **Photographs and clips:** the full-screen scenes start from our Blender renders and were finished as photographs with Higgsfield (Nano Banana 3), then animated as short silent loops (Happy Wan). They show concept devices, not real installations. The pictures are in `public/media`; the clips are listed in `lib/clips.ts` and still load from Higgsfield's file server, whose two addresses are the only outside ones allowed for media in the Content-Security-Policy. `components/ambient-clip.tsx` loads a clip only when it is on screen, and never when the visitor asked for reduced motion or data saving. The devices taken apart and the crops remain Blender renders. Running `tools/render/export.py` would only fill in missing files, so it does not overwrite the photographs.
- **Opening flight:** `components/flight.tsx` pins one screen and stops at six scenes. `lib/flight.ts` maps the scroll position to a stop and each move to its place in one film, which holds the five camera moves (Wan 3.0 between our pictures, resampled to 60 frames per second with added motion blur) forwards and then backwards. Phones get a narrow cut of about a third of the size. If the film is not ready, or the visitor jumps over several stops, a short zoom and blur replaces it; with reduced motion it is a plain fade.
- **Greenhouse picture:** `lib/greenhouse-view.ts` blends four pictures of the same greenhouse by simulated time; the grow lights are a separate layer of light on top.
- **Device pages:** `components/device-sequence.tsx` plays 48 rendered frames by scroll position and swaps in 2160 px stills at both ends. Frames load only for the device in view and its neighbours.
- **Farm home for everyone:** `lib/comfort.ts` turns readings into words ("too dry") and picks one next step. Four sections are in the main navigation; the rest are under "More". Text is at least 14 px, the main controls are at least 48 px high, and a larger text size is available.
- **Missions:** `lib/missions.ts` works out starter goals from the simulation state, so nothing extra is stored.
- **Domain model:** Plants include species, variety, planting date, growth stage, progress, and configurable environmental targets. Timestamped readings carry sensor and metric IDs, unit, growing-zone ID, and optional plant association.
- **Simulation:** `lib/simulation.ts` generates deterministic day/night conditions, gradual soil dry-down, irrigation recovery, reservoir changes, plant growth, history, derived alerts, and rule-based actuator behavior. UI components schedule and display these state transitions without owning the agricultural rules.
- **History and persistence:** The prototype seeds 30 days of hourly mock readings and stores the current simulation scenario in browser local storage. The storage parser validates restored values. No account or server-side persistence is required.
- **UI reuse:** Shared reading, plant-table, alert, event, profile-dialog, and chart components support a responsive dashboard and analytics view.
- **Future services:** A later data adapter can map the current domain to farms, zones, plants, sensors, readings, scenarios, rules, events, alerts, and reports. Authentication and user ownership belong in the database phase; credentials for AI and other providers must remain server-side.
- **Sensor adapters:** `SensorAdapter` exposes zone-scoped, timestamped observations in a normalized domain shape. `VirtualSensorAdapter` maps the existing simulation into it. Future hardware gateways can implement the same contract; no driver, physical-device transport, or credentials are part of this MVP.

## Requirements coverage

| Requirement area | Current implementation |
|---|---|
| Dashboard and navigation | Dashboard overview, responsive navigation, plants, analytics, automation, weather, AI, and settings sections |
| Virtual plants | Add and edit profiles, species-specific targets, planting dates, stages, and estimated growth progress |
| Virtual sensors | Twelve timestamped environmental sensor types plus per-plant growth indicators, all labeled simulated |
| Plausible measurements | Deterministic day/night cycles, gradual soil moisture loss, irrigation recovery, and changing environmental readings |
| Analytics | Sensor selector, history chart, and daily, weekly, and monthly summaries over 25, 169, and 721 hourly samples |
| Alerts and actions | Target-derived environmental alerts, simulated irrigation, reservoir change, and timestamped event history |
| Rule-based automation | Configurable irrigation, ventilation, and lighting thresholds; hourly rule evaluation; manual actuator overrides; resume automatic control |
| Resource estimates | Simulated water and energy totals recorded with automation activity |
| Persistence | Plant profiles, simulation clock, readings, events, automation settings, and alerts save locally; optional Supabase account sync stores plant profiles, current readings, automation settings, event history, and active alerts |
| Authentication and data ownership | Optional Supabase Auth routes and a first migration with user-owned farms/zones, explicit grants, and row-level policies |
| Integrations | Weather forecasts use server-mediated Open-Meteo and GeoNames location search; the AI Assistant uses a server-side OpenAI Responses API route when configured; normalized virtual/hardware sensor adapter boundary is defined with no physical driver; no hosted Supabase project is configured |

## Prioritized implementation plan

### P0 — Foundation (implemented)

- [x] Inspect the repository and project brief.
- [x] Establish the Next.js + TypeScript App Router project and responsive application shell.
- [x] Add primary navigation, dashboard overview, reusable display components, and simulated-data labeling.
- [x] Configure Tailwind CSS and shared UI primitives.
- [x] Separate domain types and simulation logic from presentation.

### P1 — Virtual growing workflow (implemented)

- [x] Add editable plant profiles, planting dates, growth stages, and per-species environmental targets.
- [x] Implement timestamped virtual readings for all brief-listed measurements and growth indicators.
- [x] Model daily environmental cycles, soil dry-down, and irrigation recovery.
- [x] Seed a 30-day hourly history and add daily, weekly, and monthly analytics.
- [x] Derive alerts from species targets and record virtual irrigation events.
- [x] Persist plants, simulation state, readings, and event history locally.
- [x] Test simulation metadata, time patterns, history windows, growth, alerts, profile validation, irrigation, and persistence.

### P2 — Automation and MVP completeness (implemented)

- [x] Add editable automation thresholds and enable/disable controls for irrigation, ventilation, and lighting.
- [x] Add manual overrides, return-to-automatic controls, and log automation decisions and outcomes.
- [x] Track estimated water and energy use.
- [x] Preserve older browser-saved simulations by supplying default automation state when loading them.
- [x] Add browser-storage loading, unavailable-storage error, and empty-plant/event states for the local prototype.
- [x] Cover create → simulate → alert → irrigate → inspect event history in an integrated workflow test.

### P3 — Database and authentication (local verification complete; hosted setup pending)

- [x] Add optional Supabase email sign-in/sign-up routes and cookie-backed session handling.
- [x] Define a first farm/zone/plant/sensor/reading/automation/alert schema with explicit grants and row-level ownership policies.
- [x] Add an authenticated endpoint for user-triggered plant, reading, automation-rule/state, event, and active-alert snapshot save/load.
- [x] Keep the mock-data dashboard usable when Supabase credentials are absent.
- [x] Start Supabase locally, apply the migration, and lint the schema with no errors.
- [x] Verify local sign-up/sign-in, API authentication, snapshot save/load/retry, malformed-input rejection, and cross-user RLS isolation.
- [ ] Configure a hosted Supabase project and verify authentication/data access only after the project owner supplies/configures it; no live resources have been changed.

### P4 — Future integrations

- [x] Add server-mediated Open-Meteo geocoding and seven-day forecasts with forecast-derived risks clearly separated from simulated sensor readings and automation.
- [x] Add a server-mediated OpenAI Responses API assistant with bounded farm context, explicit simulated-data and uncertainty instructions, and no automation access.
- [x] Define a validated sensor adapter contract and bridge the virtual simulator through it for later hardware integration.

AI chat, live weather, satellite feeds, machine learning, physical sensors, and production database setup are not blockers for V0.1. No production deployment or live database resource has been changed.

## Design reference

The desktop dashboard concept is kept at [`x-farm-dashboard-concept.png`](./x-farm-dashboard-concept.png). The implementation follows its white canvas, forest-green navigation and actions, open metric bands, moisture chart, alerts, plant list, and automation-event table. The layout reflows to mobile navigation and scrollable tables on narrow screens.
