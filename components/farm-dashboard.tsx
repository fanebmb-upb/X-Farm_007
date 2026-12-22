"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { AnalyticsChart } from "@/components/analytics-chart";
import { DashboardOverview } from "@/components/dashboard-overview";
import { WelcomeScreen } from "@/components/welcome-screen";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { NumberInput } from "@/components/ui/number-input";
import { PlantProfileDialog } from "@/components/plant-profile-dialog";
import { AuthControl } from "@/components/auth-control";
import { AccountSyncControl } from "@/components/account-sync-control";
import { WeatherView } from "@/components/weather-view";
import { AssistantView } from "@/components/assistant-view";
import { HowItWorksView } from "@/components/how-it-works-view";
import { FinanceView } from "@/components/finance-view";
import { PlantCareView } from "@/components/plant-care-view";
import { PlantLibraryView } from "@/components/plant-library-view";
import { ThemeToggle } from "@/components/theme-toggle";
import { navigationItems, sensorDefinitions, SIMULATION_STORAGE_KEY, type AutomationRules, type AutomationState, type FarmEvent, type NavigationId, type Plant, type PlantDraft, type PlantSpeciesId, type SensorReading, type SimulationState } from "@/lib/mock-data";
import { advanceSimulation, createInitialSimulationState, getAlerts, getPeriodSamples, getPlantHealth, irrigateSimulation, parseSimulationState, savePlantProfile, serializeSimulationState, setActuatorOverride, updateAutomationRules, validateAutomationRules } from "@/lib/simulation";
import { cropCatalog } from "@/lib/crops";
import { useI18n, LanguageToggle } from "@/components/i18n-provider";

type AnalyticsPeriod = "day" | "week" | "month";
type ProfileDialogState = "closed" | "new" | Plant;
type PersistenceState = "loading" | "saved" | "unavailable" | "reset";

// The tools on the right, grouped by what people are trying to do.
const navigationGroups: Array<{ label: string; items: NavigationId[] }> = [
  { label: "Overview", items: ["dashboard"] },
  { label: "Grow", items: ["plants", "care", "library"] },
  { label: "Understand", items: ["analytics", "assistant", "finance"] },
  { label: "Control", items: ["automation", "weather"] },
  { label: "App", items: ["settings", "how-it-works"] },
];
const sectionDescriptions: Record<NavigationId, string> = {
  dashboard: "Monitor your plants, sensors, and automation in one place.",
  plants: "Manage plant profiles, growth stages, and preferred conditions.",
  library: "Learn how to grow each crop: ideal conditions, care steps, and common problems.",
  care: "See which indicators to watch for each plant and how to keep conditions in range.",
  analytics: "Review simulated sensor trends and compare time periods.",
  assistant: "Ask questions grounded in your simulated farm conditions.",
  finance: "Estimate spending, production, and potential profit for any period.",
  automation: "Configure virtual rules, review controls, and inspect estimated resource use.",
  weather: "Review local weather forecasts and potential growing risks.",
  settings: "Control the virtual clock and local simulation data.",
  "how-it-works": "A plain-language guide to the X_Farm simulation, its data, and how to use it.",
};

function displayValue(reading: SensorReading) {
  const value = Number.isInteger(reading.value) ? String(reading.value) : reading.value.toFixed(1);
  return reading.unit === "%" || reading.unit === "pH" ? `${value}${reading.unit}` : `${value} ${reading.unit}`;
}

export function FarmDashboard() {
  const { t, formatDate } = useI18n();
  const [activeSection, setActiveSection] = useState<NavigationId>("dashboard");
  const [simulation, setSimulation] = useState<SimulationState>(createInitialSimulationState);
  const [simulationRunning, setSimulationRunning] = useState(false);
  const [profileDialog, setProfileDialog] = useState<ProfileDialogState>("closed");
  const [newPlantSpecies, setNewPlantSpecies] = useState<PlantSpeciesId>("tomato");
  const [selectedSensorId, setSelectedSensorId] = useState("virtual-soil-moisture-01");
  const [analyticsPeriod, setAnalyticsPeriod] = useState<AnalyticsPeriod>("day");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [storageReady, setStorageReady] = useState(false);
  const [persistenceState, setPersistenceState] = useState<PersistenceState>("loading");
  const [welcomeActive, setWelcomeActive] = useState(true);
  const finishWelcome = useCallback(() => setWelcomeActive(false), []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      let nextPersistence: PersistenceState = "saved";
      try {
        const saved = window.localStorage.getItem(SIMULATION_STORAGE_KEY);
        const restored = parseSimulationState(saved);
        if (restored) setSimulation(restored);
        else if (saved) nextPersistence = "reset";
      } catch {
        nextPersistence = "unavailable";
      }
      setPersistenceState(nextPersistence);
      setStorageReady(true);
      // "Plant it" on the home page opens the form with that crop already chosen.
      const crop = new URLSearchParams(window.location.search).get("crop");
      if (crop && Object.hasOwn(cropCatalog, crop)) {
        setNewPlantSpecies(crop as PlantSpeciesId);
        setProfileDialog("new");
        window.history.replaceState(null, "", window.location.pathname);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!storageReady || persistenceState === "unavailable") return;
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(SIMULATION_STORAGE_KEY, serializeSimulationState(simulation));
        setPersistenceState((current) => current === "reset" ? "saved" : current);
      } catch {
        setPersistenceState("unavailable");
      }
    }, 700);
    return () => window.clearTimeout(timer);
  }, [simulation, storageReady, persistenceState]);

  useEffect(() => {
    if (!simulationRunning || !storageReady) return;
    const timer = window.setInterval(() => setSimulation(advanceSimulation), 3000);
    return () => window.clearInterval(timer);
  }, [simulationRunning, storageReady]);

  const alerts = getAlerts(simulation);
  const displayedPlants = useMemo(() => simulation.plants.map((plant) => ({ ...plant, health: getPlantHealth(plant, simulation.readings) })), [simulation.plants, simulation.readings]);
  const healthyCount = displayedPlants.filter((plant) => plant.health === "Healthy").length;
  const attentionCount = displayedPlants.length - healthyCount;
  const sensorOptions = [
    ...sensorDefinitions.map((sensor) => ({ sensorId: sensor.sensorId, name: sensor.name, unit: sensor.unit })),
    ...simulation.readings.filter((reading) => reading.metric === "growth-progress").map((reading) => ({ sensorId: reading.sensorId, name: reading.name, unit: reading.unit })),
  ];
  const selectedSensor = sensorOptions.find((sensor) => sensor.sensorId === selectedSensorId) ?? sensorOptions[0];
  const selectedReading = simulation.readings.find((reading) => reading.sensorId === selectedSensor?.sensorId);
  const selectedHistory = selectedSensor ? getPeriodSamples(simulation, selectedSensor.sensorId, analyticsPeriod) : [];
  const average = selectedHistory.length ? selectedHistory.reduce((sum, reading) => sum + reading.value, 0) / selectedHistory.length : 0;
  const minimum = selectedHistory.length ? Math.min(...selectedHistory.map((reading) => reading.value)) : 0;
  const maximum = selectedHistory.length ? Math.max(...selectedHistory.map((reading) => reading.value)) : 0;
  const pageTitle = navigationItems.find((item) => item.id === activeSection)?.label ?? "Dashboard";
  const pageTitleText = t(pageTitle);

  function selectSection(section: NavigationId) {
    setActiveSection(section);
    setMobileNavOpen(false);
  }

  function saveProfile(draft: PlantDraft) {
    setSimulation(savePlantProfile(simulation, draft));
    setProfileDialog("closed");
    setActiveSection("plants");
  }

  function irrigate() {
    setSimulation(irrigateSimulation(simulation));
  }

  function clearSavedSimulation() {
    window.localStorage.removeItem(SIMULATION_STORAGE_KEY);
    setSimulation(createInitialSimulationState());
    setSimulationRunning(false);
    setPersistenceState("saved");
  }

  const profilePlant = typeof profileDialog === "object" ? profileDialog : null;
  const showProfileDialog = profileDialog !== "closed";
  const currentDate = simulation.currentTime;

  return (
    <div className="app-shell">
      {welcomeActive && <WelcomeScreen plantCount={simulation.plants.length} attentionCount={attentionCount} onDone={finishWelcome} />}
      {mobileNavOpen && <button className="mobile-backdrop" onClick={() => setMobileNavOpen(false)} aria-label={t("Close navigation")} />}

      <main className={`main-area${welcomeActive ? " main-area-waiting" : " main-area-ready"}`} id="dashboard">
        <header className="topbar">
          <Link className="topbar-brand" href="/" aria-label={t("X Farm home")}><Icon name="sprout" size={22} /><span>X_Farm</span></Link>
          <div className="topbar-actions"><span className="simulated-label" title={t("Sensor readings and virtual actions are simulated; weather data is forecast-based.")}><span className="sim-dot" />{t("Simulated")}</span><LanguageToggle /><ThemeToggle /><AuthControl /><button className="icon-button menu-button" onClick={() => setMobileNavOpen(true)} aria-label={t("Open navigation")}><span className="menu-lines" /></button></div>
        </header>
        <div className="content-wrap">
          <header className="page-header">
            <div className="page-heading"><h1>{activeSection === "dashboard" ? t("Your farm") : pageTitleText}</h1>{activeSection !== "dashboard" && <p>{t(sectionDescriptions[activeSection])}</p>}</div>
          </header>

          <div className="section-stage" key={activeSection}>
          {activeSection === "dashboard" ? (
            <DashboardOverview simulation={simulation} alerts={alerts} plants={displayedPlants} running={simulationRunning} ready={storageReady} onToggleRunning={() => setSimulationRunning((current) => !current)} onIrrigate={irrigate} onActuator={(actuator, value) => setSimulation((current) => setActuatorOverride(current, actuator, value))} onNavigate={selectSection} onOpenPlant={setProfileDialog} onAddPlant={() => setProfileDialog("new")} />
          ) : activeSection === "plants" ? (
            <section className="full-section"><div className="panel-heading"><div className="section-heading"><Icon name="leaf" size={19} /><h2>{t("Plant Profiles")}</h2></div><span className="muted-count">{t("{count} plants", { count: simulation.plants.length })}</span></div><PlantTable plants={displayedPlants} onSelect={setProfileDialog} /><p className="section-note">{t("Plant profiles and simulation history are saved in this browser.")}</p></section>
          ) : activeSection === "analytics" ? (
            <AnalyticsView sensors={sensorOptions} selectedSensor={selectedSensor} selectedReading={selectedReading} selectedSensorId={selectedSensorId} onSensorChange={setSelectedSensorId} period={analyticsPeriod} onPeriodChange={setAnalyticsPeriod} readings={selectedHistory} average={average} minimum={minimum} maximum={maximum} />
          ) : activeSection === "automation" ? (
            <AutomationView automation={simulation.automation} events={simulation.events} storageReady={storageReady} onSaveRules={(rules) => setSimulation((current) => updateAutomationRules(current, rules))} onOverride={(actuator, value) => setSimulation((current) => setActuatorOverride(current, actuator, value))} onIrrigate={() => setSimulation((current) => irrigateSimulation(current))} />
          ) : activeSection === "settings" ? (
            <section className="full-section settings-page"><div className="section-heading"><Icon name="sliders" size={19} /><h2>{t("Simulation Controls")}</h2></div><p>{t("The virtual clock advances one hour for every three seconds while the simulation is running.")}</p><div className="settings-action"><span><b>{simulationRunning ? t("Simulation running") : t("Simulation paused")}</b><small>{formatDate(simulation.currentTime, { dateStyle: "full", timeStyle: "short", timeZone: "Europe/Bucharest" })}</small></span><Button variant="soft" onClick={() => setSimulationRunning((current) => !current)}><Icon name={simulationRunning ? "pause" : "play"} size={15} />{simulationRunning ? t("Pause simulation") : t("Start simulation")}</Button></div><div className="settings-action"><span><b>{t("Browser storage")}</b><small>{persistenceState === "unavailable" ? t("Local storage is unavailable; changes reset when this tab closes.") : t("Plant profiles and the last 30 days of virtual readings are saved on this device.")}</small></span><Button variant="secondary" onClick={clearSavedSimulation}>{t("Reset simulation")}</Button></div><div className="settings-action account-sync-row"><span><b>{t("Supabase account")}</b><small>{t("Account sync stores plant profiles and a reading snapshot in your private farm.")}</small></span><AccountSyncControl simulation={simulation} onLoad={(saved) => { setSimulation(saved); setSimulationRunning(false); }} /></div></section>
          ) : activeSection === "weather" ? (
            <WeatherView />
          ) : activeSection === "assistant" ? (
            <AssistantView plants={simulation.plants} readings={simulation.readings} alerts={alerts} events={simulation.events} />
          ) : activeSection === "library" ? (
            <PlantLibraryView onAddPlant={(speciesId) => { setNewPlantSpecies(speciesId); setProfileDialog("new"); }} />
          ) : activeSection === "care" ? (
            <PlantCareView plants={simulation.plants} readings={simulation.readings} currentTime={simulation.currentTime} />
          ) : activeSection === "finance" ? (
            <FinanceView simulation={simulation} alerts={alerts} />
          ) : activeSection === "how-it-works" ? (
            <HowItWorksView />
          ) : (
            <section className="coming-soon-panel" aria-live="polite"><div className="coming-icon"><Icon name="sparkles" size={26} /></div><h2>{t("Section unavailable")}</h2><p>{t("This section is not available yet.")}</p><button className="text-button" onClick={() => selectSection("dashboard")}>{t("Return to dashboard")} <Icon name="chevron" size={15} /></button></section>
          )}
          </div>

          <footer className="page-footer">{t("X_Farm V0.1")} <span>{t("Sensor readings and virtual actions are simulated; weather data is forecast-based.")}</span><span className="save-state">{persistenceState === "unavailable" ? t("Not saved") : persistenceState === "loading" ? t("Loading saved simulation…") : t("Saved in this browser")}</span></footer>
        </div>
      </main>

      <aside className={`tools-rail${mobileNavOpen ? " tools-rail-open" : ""}${welcomeActive ? " tools-rail-waiting" : ""}`} aria-label={t("Tools")}>
        <div className="tools-rail-head"><span>{t("Tools")}</span><button className="icon-button tools-rail-close" onClick={() => setMobileNavOpen(false)} aria-label={t("Close navigation")}><Icon name="close" size={18} /></button></div>
        <Button className="tools-add" onClick={() => { setMobileNavOpen(false); setProfileDialog("new"); }}><Icon name="plus" size={17} />{t("Add Plant")}</Button>
        <nav className="tools-nav" aria-label={t("Main navigation")}>
          {navigationGroups.map((group) => <div className="tools-group" key={group.label}>
            <span className="tools-group-label">{t(group.label)}</span>
            {group.items.map((id) => {
              const item = navigationItems.find((entry) => entry.id === id);
              if (!item) return null;
              return <button key={item.id} onClick={() => selectSection(item.id)} className={`tool-item${activeSection === item.id ? " tool-item-active" : ""}`} aria-current={activeSection === item.id ? "page" : undefined}><Icon name={item.icon as Parameters<typeof Icon>[0]["name"]} size={18} /><span>{t(item.label)}</span>{item.id === "dashboard" && alerts.some((alert) => alert.tone !== "info") && <span className="tool-badge">{alerts.filter((alert) => alert.tone !== "info").length}</span>}</button>;
            })}
          </div>)}
        </nav>
        <div className="tools-clock">
          <span><Icon name="clock" size={15} />{formatDate(simulation.currentTime, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false })}</span>
          <button type="button" className="tools-clock-toggle" disabled={!storageReady} onClick={() => setSimulationRunning((current) => !current)} aria-label={simulationRunning ? t("Pause simulation") : t("Start simulation")}><Icon name={simulationRunning ? "pause" : "play"} size={14} /></button>
        </div>
      </aside>

      {showProfileDialog && <PlantProfileDialog key={profilePlant?.id ?? `new-plant-${newPlantSpecies}`} plant={profilePlant} initialSpeciesId={newPlantSpecies} currentDate={currentDate} readings={simulation.readings} onClose={() => { setProfileDialog("closed"); setNewPlantSpecies("tomato"); }} onSave={saveProfile} />}
    </div>
  );
}

function PlantTable({ plants, onSelect }: { plants: Array<Plant & { health: string }>; onSelect: (plant: Plant) => void }) {
  const { t, formatDate } = useI18n();
  if (plants.length === 0) return <div className="empty-state"><Icon name="sprout" size={22} /><span>{t("No plants in this zone yet. Add a virtual plant to get started.")}</span></div>;
  return <div className="table-scroll"><table className="data-table plant-table"><thead><tr><th>{t("Plant")}</th><th>{t("Growth Stage")}</th><th>{t("Growth")}</th><th>{t("Health")}</th><th>{t("Last Watered")}</th><th><span className="sr-only">{t("Edit profile")}</span></th></tr></thead><tbody>{plants.map((plant) => <tr key={plant.id}><td><span className="plant-cell"><span className="plant-emoji" aria-hidden="true">{cropCatalog[plant.speciesId].emoji}</span><span><b>{plant.name}</b><small>{plant.variety || plant.scientificName}</small></span></span></td><td><span className="stage-cell"><Icon name="sprout" size={16} />{t(plant.stage)}</span></td><td><span className="plant-growth"><span className="progress-track"><span style={{ width: `${plant.growthProgress}%` }} /></span><small>{plant.growthProgress.toFixed(0)}%</small></span></td><td><span className={`health-label${plant.health === "Needs attention" ? " health-label-warning" : ""}`}><span />{t(plant.health)}</span></td><td>{formatDate(plant.lastWateredAt, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false })}</td><td><button className="row-action" aria-label={t("Edit {name} profile", { name: plant.name })} onClick={() => onSelect(plant)}><Icon name="chevron" size={16} className="row-chevron" /></button></td></tr>)}</tbody></table></div>;
}

function EventList({ events }: { events: FarmEvent[] }) {
  const { t, td, formatDate } = useI18n();
  if (events.length === 0) return <div className="empty-state">{t("No simulated events have been recorded yet.")}</div>;
  return <div className="event-list">{events.map((event) => <div className="event-row" key={event.id}><span className="event-icon"><Icon name={event.kind === "water" ? "droplet" : event.kind === "light" ? "sun" : event.kind === "growth" ? "sprout" : "cloud"} size={17} /></span><span className="event-time">{formatDate(event.time, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false })}</span><span className="event-name">{td(event.event)}</span><span className="event-detail">{td(event.detail)}</span></div>)}</div>;
}

function AutomationView({ automation, events, storageReady, onSaveRules, onOverride, onIrrigate }: {
  automation: AutomationState;
  events: FarmEvent[];
  storageReady: boolean;
  onSaveRules: (rules: AutomationRules) => void;
  onOverride: (actuator: "ventilation" | "growLights", value: boolean | null) => void;
  onIrrigate: () => void;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState(automation.rules);
  const [error, setError] = useState("");

  function saveRules(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      validateAutomationRules(draft);
      onSaveRules(draft);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? t(reason.message) : t("Check the rule values and try again."));
    }
  }

  return <>
    <section className="full-section automation-page" aria-labelledby="automation-heading">
      <div className="automation-summary">
        <div><span>{t("Estimated water used")}</span><strong>{automation.resources.waterLiters.toFixed(1)} L</strong></div>
        <div><span>{t("Estimated energy used")}</span><strong>{automation.resources.energyKwh.toFixed(2)} kWh</strong></div>
        <div><span>{t("Ventilation")}</span><strong>{automation.actuators.ventilation ? t("Running") : t("Off")}</strong></div>
        <div><span>{t("Grow lights")}</span><strong>{automation.actuators.growLights ? t("On") : t("Off")}</strong></div>
      </div>
      <form className="automation-rules" onSubmit={saveRules}>
        <div className="panel-heading"><div className="section-heading"><Icon name="settings" size={19} /><h2 id="automation-heading">{t("Automation Rules")}</h2></div><Button type="submit" disabled={!storageReady}>{t("Save rules")}</Button></div>
        <p className="automation-note">{t("Rules evaluate once per simulated hour while the simulation is running. All actions and resource estimates are virtual.")}</p>
        <div className="rule-grid">
          <fieldset className="rule-card">
            <legend>{t("Irrigation")}</legend>
            <label className="rule-enabled"><input type="checkbox" checked={draft.irrigation.enabled} onChange={(event) => setDraft((current) => ({ ...current, irrigation: { ...current.irrigation, enabled: event.target.checked } }))} />{t("Enable automatic irrigation")}</label>
            <label className="rule-field">{t("Run when soil moisture falls below")}<NumberInput aria-label={t("Irrigation threshold")} required min="5" max="80" step="1" value={draft.irrigation.thresholdPercent} onValueChange={(value) => setDraft((current) => ({ ...current, irrigation: { ...current.irrigation, thresholdPercent: value } }))} /><span>%</span></label>
            <Button variant="outline" onClick={onIrrigate} disabled={!storageReady}><Icon name="droplet" size={16} />{t("Run irrigation now")}</Button>
          </fieldset>
          <fieldset className="rule-card">
            <legend>{t("Ventilation")}</legend>
            <label className="rule-enabled"><input type="checkbox" checked={draft.ventilation.enabled} onChange={(event) => setDraft((current) => ({ ...current, ventilation: { ...current.ventilation, enabled: event.target.checked } }))} />{t("Enable automatic ventilation")}</label>
            <label className="rule-field">{t("Maximum air temperature")}<NumberInput aria-label={t("Ventilation temperature threshold")} required min="10" max="45" step="0.5" value={draft.ventilation.maximumTemperatureC} onValueChange={(value) => setDraft((current) => ({ ...current, ventilation: { ...current.ventilation, maximumTemperatureC: value } }))} /><span>°C</span></label>
            <ActuatorOverride label="Ventilation" active={automation.actuators.ventilation} override={automation.overrides.ventilation} onOverride={(value) => onOverride("ventilation", value)} disabled={!storageReady} />
          </fieldset>
          <fieldset className="rule-card">
            <legend>{t("Lighting")}</legend>
            <label className="rule-enabled"><input type="checkbox" checked={draft.lighting.enabled} onChange={(event) => setDraft((current) => ({ ...current, lighting: { ...current.lighting, enabled: event.target.checked } }))} />{t("Enable automatic lighting")}</label>
            <label className="rule-field">{t("Maintain PPFD during 06:00–19:00")}<NumberInput aria-label={t("Lighting PPFD target")} required min="50" max="1600" step="10" value={draft.lighting.targetPpfd} onValueChange={(value) => setDraft((current) => ({ ...current, lighting: { ...current.lighting, targetPpfd: value } }))} /><span>µmol/m²/s</span></label>
            <ActuatorOverride label="Grow lights" active={automation.actuators.growLights} override={automation.overrides.growLights} onOverride={(value) => onOverride("growLights", value)} disabled={!storageReady} />
          </fieldset>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </section>
    <section className="full-section automation-events"><div className="panel-heading"><div className="section-heading"><Icon name="chart" size={19} /><h2>{t("Automation Event Log")}</h2></div><span className="muted-count">{t("{count} recorded events", { count: events.length })}</span></div><EventList events={events} /></section>
  </>;
}

function ActuatorOverride({ label, active, override, onOverride, disabled }: { label: string; active: boolean; override: boolean | null; onOverride: (value: boolean | null) => void; disabled: boolean }) {
  const { t } = useI18n();
  return <div className="actuator-override"><span className="actuator-state">{t("Current state:")} <b>{active ? t("On") : t("Off")}{override !== null ? ` · ${t("manual override")}` : ` · ${t("automatic")}`}</b></span><div><Button variant="secondary" disabled={disabled} onClick={() => onOverride(!active)}>{t(active ? "Override: turn {device} off" : "Override: turn {device} on", { device: t(label).toLowerCase() })}</Button>{override !== null && <Button variant="soft" disabled={disabled} onClick={() => onOverride(null)}>{t("Resume automatic")}</Button>}</div></div>;
}

function AnalyticsView({ sensors, selectedSensor, selectedReading, selectedSensorId, onSensorChange, period, onPeriodChange, readings, average, minimum, maximum }: {
  sensors: Array<{ sensorId: string; name: string; unit: string }>;
  selectedSensor: { sensorId: string; name: string; unit: string } | undefined;
  selectedReading: SensorReading | undefined;
  selectedSensorId: string;
  onSensorChange: (id: string) => void;
  period: AnalyticsPeriod;
  onPeriodChange: (period: AnalyticsPeriod) => void;
  readings: SensorReading[];
  average: number;
  minimum: number;
  maximum: number;
}) {
  const { t, td } = useI18n();
  const periodLabels: Record<AnalyticsPeriod, string> = { day: t("Daily"), week: t("Weekly"), month: t("Monthly") };
  const statistic = (value: number) => `${Number(value.toFixed(selectedSensor?.unit === "°C" || selectedSensor?.unit === "pH" || selectedSensor?.unit === "mS/cm" ? 1 : 0))}${selectedSensor?.unit === "%" ? "%" : selectedSensor?.unit === "pH" ? "" : ` ${selectedSensor?.unit ?? ""}`}`;
  return <section className="full-section analytics-page" aria-labelledby="analytics-heading"><div className="analytics-toolbar"><div className="section-heading"><Icon name="chart" size={19} /><h2 id="analytics-heading">{t("Environmental History")}</h2></div><div className="analytics-filters"><label className="analytics-select-label">{t("Measurement")}<select aria-label={t("Measurement")} value={selectedSensorId} onChange={(event) => onSensorChange(event.target.value)}>{sensors.map((sensor) => <option key={sensor.sensorId} value={sensor.sensorId}>{td(sensor.name)}</option>)}</select></label><div className="period-switch" aria-label={t("History period")}>{(Object.keys(periodLabels) as AnalyticsPeriod[]).map((item) => <button key={item} className={period === item ? "period-active" : ""} aria-pressed={period === item} onClick={() => onPeriodChange(item)}>{t(periodLabels[item])}</button>)}</div></div></div>
    <div className="analytics-current"><div><span>{t("Current reading")}</span><strong>{selectedReading ? displayValue(selectedReading) : "—"}</strong></div><div><span>{t("Average")}</span><strong>{statistic(average)}</strong></div><div><span>{t("Minimum")}</span><strong>{statistic(minimum)}</strong></div><div><span>{t("Maximum")}</span><strong>{statistic(maximum)}</strong></div></div>
    <div className="analytics-chart-heading"><h3>{selectedSensor ? td(selectedSensor.name) : t("Sensor")}</h3><span>{t("{period} view · simulated values", { period: t(periodLabels[period]) })}</span></div>
    <AnalyticsChart readings={readings} metricName={selectedSensor ? td(selectedSensor.name) : t("Sensor")} unit={selectedSensor?.unit ?? ""} />
    <div className="analytics-footnote">{t("Showing {count} timestamped readings · Stored locally for up to 30 days.", { count: readings.length })}</div>
  </section>;
}
