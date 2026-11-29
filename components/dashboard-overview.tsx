"use client";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useI18n } from "@/components/i18n-provider";
import { describeAlert } from "@/lib/alerts";
import { cropCatalog } from "@/lib/crops";
import type { FarmAlert, NavigationId, Plant, SensorReading, SimulationState } from "@/lib/mock-data";
import { getPeriodSamples } from "@/lib/simulation";

const metrics = [
  { metric: "soil-moisture", sensorId: "virtual-soil-moisture-01", label: "Soil moisture", icon: "droplet" },
  { metric: "air-temperature", sensorId: "virtual-air-temperature-01", label: "Air temperature", icon: "thermometer" },
  { metric: "humidity", sensorId: "virtual-humidity-01", label: "Humidity", icon: "droplet" },
  { metric: "light", sensorId: "virtual-ppfd-01", label: "Light", icon: "sun" },
] as const;

function format(reading: SensorReading | undefined) {
  if (!reading) return "—";
  const value = Number.isInteger(reading.value) ? String(reading.value) : reading.value.toFixed(1);
  return reading.unit === "%" ? `${value}%` : `${value} ${reading.unit}`;
}

function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return <svg className="sparkline" viewBox="0 0 120 32" aria-hidden="true" />;
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const points = values.map((value, index) => `${(index / (values.length - 1)) * 120},${30 - ((value - min) / span) * 26}`).join(" ");
  return <svg className="sparkline" viewBox="0 0 120 32" preserveAspectRatio="none" aria-hidden="true"><polyline points={points} fill="none" vectorEffect="non-scaling-stroke" /></svg>;
}

function HealthRing({ healthy, total }: { healthy: number; total: number }) {
  const share = total ? healthy / total : 1;
  const circumference = 2 * Math.PI * 52;
  return <svg className="health-ring" viewBox="0 0 120 120" role="img" aria-label={`${Math.round(share * 100)}%`}>
    <circle className="health-ring-track" cx="60" cy="60" r="52" />
    <circle className="health-ring-value" cx="60" cy="60" r="52" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - share)} />
    <text x="60" y="58" textAnchor="middle" className="health-ring-number">{Math.round(share * 100)}%</text>
    <text x="60" y="76" textAnchor="middle" className="health-ring-caption">{total ? `${healthy}/${total}` : "0"}</text>
  </svg>;
}

export function DashboardOverview({ simulation, alerts, plants, running, ready, onToggleRunning, onIrrigate, onNavigate, onOpenPlant, onAddPlant }: {
  simulation: SimulationState;
  alerts: FarmAlert[];
  plants: Array<Plant & { health: string }>;
  running: boolean;
  ready: boolean;
  onToggleRunning: () => void;
  onIrrigate: () => void;
  onNavigate: (section: NavigationId) => void;
  onOpenPlant: (plant: Plant) => void;
  onAddPlant: () => void;
}) {
  const { t, locale, formatDate } = useI18n();
  const healthy = plants.filter((plant) => plant.health === "Healthy").length;
  const attention = plants.length - healthy;
  const urgent = alerts.filter((alert) => alert.tone !== "info");
  const headline = plants.length === 0
    ? t("Add your first plant to start growing.")
    : urgent.length === 0
      ? t("Everything is growing well.")
      : urgent.length === 1 ? t("One thing needs your attention.") : t("{count} things need your attention.", { count: urgent.length });

  return <div className="overview">
    <section className="overview-hero" aria-labelledby="overview-headline">
      <HealthRing healthy={healthy} total={plants.length} />
      <div className="overview-hero-copy">
        <p className="overview-eyebrow"><span className={`live-dot${running ? " live-dot-on" : ""}`} />{running ? t("Live simulation") : t("Simulation paused")} · {formatDate(simulation.currentTime, { weekday: "long", hour: "2-digit", minute: "2-digit", hour12: false })}</p>
        <h2 id="overview-headline">{headline}</h2>
        <p className="overview-sub">{t("Healthy: {healthy} · Needs attention: {attention} · Plants in Greenhouse A: {count}", { healthy, attention, count: plants.length })}</p>
        <div className="overview-actions">
          <Button onClick={onToggleRunning} disabled={!ready}><Icon name={running ? "pause" : "play"} size={16} />{running ? t("Pause simulation") : t("Start simulation")}</Button>
          <Button variant="secondary" onClick={onIrrigate} disabled={!ready}><Icon name="droplet" size={16} />{t("Water now")}</Button>
        </div>
      </div>
    </section>

    <section className="overview-metrics" aria-label={t("Current conditions")}>
      {metrics.map((item, index) => {
        const reading = simulation.readings.find((entry) => entry.metric === item.metric);
        const history = getPeriodSamples(simulation, item.sensorId, "day").map((entry) => entry.value);
        return <button type="button" key={item.metric} className={`metric-tile${reading?.status === "watch" ? " metric-tile-watch" : ""}`} style={{ animationDelay: `${index * 70}ms` }} onClick={() => onNavigate("analytics")}>
          <span className="metric-label"><Icon name={item.icon} size={16} />{t(item.label)}</span>
          <strong>{format(reading)}</strong>
          <Sparkline values={history} />
          <span className="metric-range">{reading ? t("Target {range}", { range: `${reading.targetRange.min}–${reading.targetRange.max}` }) : ""}</span>
        </button>;
      })}
    </section>

    <div className="overview-columns">
      <section className="overview-panel" aria-labelledby="attention-heading">
        <div className="overview-panel-heading"><h3 id="attention-heading">{t("Needs attention")}</h3>{alerts.length > 3 && <button type="button" className="text-link" onClick={() => onNavigate("care")}>{t("See all {count}", { count: alerts.length })}</button>}</div>
        {alerts.length === 0 ? <p className="overview-empty"><Icon name="check" size={18} />{t("Nothing needs attention right now.")}</p> : <ul className="attention-list">{alerts.slice(0, 3).map((alert) => {
          const text = describeAlert(alert, locale);
          return <li key={alert.id} className={`attention-item attention-${alert.tone}`}><span className="attention-marker" aria-hidden="true" /><div><b>{text.title}</b><span>{text.detail}</span></div></li>;
        })}</ul>}
      </section>

      <section className="overview-panel" aria-labelledby="plants-overview-heading">
        <div className="overview-panel-heading"><h3 id="plants-overview-heading">{t("Your plants")}</h3><button type="button" className="text-link" onClick={() => onNavigate("plants")}>{t("View all")}</button></div>
        {plants.length === 0 ? <p className="overview-empty"><Icon name="sprout" size={18} />{t("No plants yet.")} <button type="button" className="text-link" onClick={onAddPlant}>{t("Add Plant")}</button></p> : <ul className="plant-cards">{plants.slice(0, 4).map((plant) => <li key={plant.id}><button type="button" className="plant-card" onClick={() => onOpenPlant(plant)}>
          <span className="plant-card-emoji" aria-hidden="true">{cropCatalog[plant.speciesId].emoji}</span>
          <span className="plant-card-copy"><b>{plant.name}</b><small>{t(plant.stage)}{plant.variety ? ` · ${plant.variety}` : ""}</small><span className="plant-card-progress"><span style={{ width: `${plant.growthProgress}%` }} /></span></span>
          <span className={`plant-card-health${plant.health === "Healthy" ? "" : " plant-card-health-warn"}`} title={t(plant.health)} />
        </button></li>)}</ul>}
      </section>
    </div>
  </div>;
}
