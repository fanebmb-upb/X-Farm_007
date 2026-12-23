"use client";

import { Greenhouse } from "@/components/greenhouse";
import { useI18n } from "@/components/i18n-provider";
import { PlantPicture } from "@/components/plant-picture";
import { Icon, type IconName } from "@/components/ui/icon";
import { describeAlert } from "@/lib/alerts";
import { getComfort, getNextStep, type ComfortLevel, type ComfortMetric, type NextStep } from "@/lib/comfort";
import { getMissions } from "@/lib/missions";
import type { FarmAlert, NavigationId, Plant, SimulationState } from "@/lib/mock-data";

type ShownPlant = Plant & { health: string };

const conditions: Record<ComfortMetric, { label: string; icon: IconName; words: Record<ComfortLevel, string>; scale: [number, number] }> = {
  "soil-moisture": { label: "Soil", icon: "droplet", words: { low: "Too dry", good: "Just right", high: "Too wet", night: "" }, scale: [0, 100] },
  "air-temperature": { label: "Temperature", icon: "thermometer", words: { low: "Too cold", good: "Just right", high: "Too hot", night: "" }, scale: [0, 45] },
  humidity: { label: "Air humidity", icon: "cloud", words: { low: "Too dry", good: "Just right", high: "Too humid", night: "" }, scale: [0, 100] },
  light: { label: "Light", icon: "sun", words: { low: "Too little", good: "Just right", high: "Too strong", night: "It is night" }, scale: [0, 1000] },
};

const advice: Record<NextStep, { title: string; button?: string }> = {
  water: { title: "Your plants need water", button: "Water the plants" },
  cool: { title: "It is too hot in the greenhouse", button: "Turn the fan on" },
  light: { title: "Your plants need more light", button: "Turn the lamps on" },
  refill: { title: "The water tank is almost empty" },
  review: { title: "One of your plants needs a look", button: "See what to do" },
  none: { title: "All your plants are doing well" },
};

const switches: Array<{ actuator: "growLights" | "ventilation"; label: string; detail: string }> = [
  { actuator: "growLights", label: "Lamps", detail: "Extra light for the plants" },
  { actuator: "ventilation", label: "Fan", detail: "Cools the greenhouse" },
];

// The most urgent problem, said the way a neighbour would say it.
const reasons: Record<string, string> = {
  "soil-moisture-low": "The soil is too dry for: {plant}.",
  "soil-moisture-high": "The soil is too wet for: {plant}. Wait before you water again.",
  "air-temperature-low": "The air is too cold for: {plant}.",
  "air-temperature-high": "The air is too hot for: {plant}.",
  "humidity-low": "The air is too dry for: {plant}.",
  "humidity-high": "The air is too humid for: {plant}.",
  "light-low": "There is not enough light for: {plant}.",
};

export function FarmHome({ simulation, alerts, plants, running, ready, onToggleRunning, onIrrigate, onActuator, onNavigate, onOpenPlant, onAddPlant }: {
  simulation: SimulationState;
  alerts: FarmAlert[];
  plants: ShownPlant[];
  running: boolean;
  ready: boolean;
  onToggleRunning: () => void;
  onIrrigate: () => void;
  onActuator: (actuator: "ventilation" | "growLights", value: boolean) => void;
  onNavigate: (section: NavigationId) => void;
  onOpenPlant: (plant: Plant) => void;
  onAddPlant: () => void;
}) {
  const { t, locale, formatDate } = useI18n();
  const { actuators } = simulation.automation;
  const time = new Date(simulation.currentTime);
  const found = getNextStep(alerts);
  // Something already switched on is being dealt with, so send people to the explanation instead.
  const step: NextStep = (found === "cool" && actuators.ventilation) || (found === "light" && actuators.growLights) ? "review" : found;
  const main = alerts.find((alert) => alert.tone !== "info");
  const reason = main?.params?.metric ? reasons[`${main.params.metric}-${main.params.direction}`] : undefined;
  const acts: Partial<Record<NextStep, () => void>> = { water: onIrrigate, cool: () => onActuator("ventilation", true), light: () => onActuator("growLights", true), review: () => onNavigate("care") };
  const mission = getMissions(simulation).find((entry) => !entry.done);
  const missionsDone = getMissions(simulation).filter((entry) => entry.done).length;
  const { button } = advice[step];

  return <div className="home">
    <section className={`home-status home-status-${step === "none" ? "good" : "act"}`} aria-labelledby="home-title">
      <Greenhouse hour={time.getUTCHours() + time.getUTCMinutes() / 60} lamps={actuators.growLights} sizes="(max-width: 900px) 178vw, 1400px" eager />
      <div className="home-status-copy" aria-live="polite">
        <h1 id="home-title">{plants.length === 0 ? t("Add your first plant") : t(advice[step].title)}</h1>
        <p>{plants.length === 0 ? t("Choose a plant and we will show you how to look after it.") : main ? reason ? t(reason, { plant: main.params?.plant ?? "" }) : describeAlert(main, locale).title : t("There is nothing you need to do now.")}</p>
        {plants.length === 0
          ? <button type="button" className="big-button" onClick={onAddPlant}><Icon name="plus" size={24} />{t("Add a plant")}</button>
          : button && <button type="button" className="big-button" disabled={!ready} onClick={acts[step]}>{step === "water" && <Icon name="droplet" size={24} />}{t(button)}</button>}
      </div>
    </section>

    <section aria-labelledby="home-plants">
      <div className="home-heading"><h2 id="home-plants">{t("My plants")}</h2><button type="button" className="quiet-button" onClick={onAddPlant}><Icon name="plus" size={20} />{t("Add a plant")}</button></div>
      <ul className="home-plants">{plants.map((plant) => {
        const problem = alerts.find((alert) => alert.plantId === plant.id && alert.tone !== "info");
        return <li key={plant.id}><button type="button" onClick={() => onOpenPlant(plant)}>
          <PlantPicture species={plant.speciesId} progress={plant.growthProgress} sizes="(max-width: 640px) 40vw, 300px" />
          <span className="home-plant-copy"><b>{plant.name}</b><span className={problem ? "verdict verdict-act" : "verdict"}><Icon name={problem ? "bell" : "check"} size={18} />{problem ? t("Needs attention") : t("Doing well")}</span><small>{t("Grown {percent}%", { percent: plant.growthProgress.toFixed(0) })}</small></span>
        </button></li>;
      })}</ul>
    </section>

    <section aria-labelledby="home-now">
      <div className="home-heading"><h2 id="home-now">{t("In the greenhouse now")}</h2><button type="button" className="quiet-button" onClick={() => onNavigate("analytics")}>{t("See the charts")}</button></div>
      <ul className="home-conditions">{getComfort(simulation).map(({ metric, value, unit, range, level }) => {
        const item = conditions[metric];
        const [low, high] = item.scale;
        const at = (number: number) => Math.min(100, Math.max(0, ((number - low) / (high - low)) * 100));
        const shown = Number.isInteger(value) ? String(value) : value.toFixed(1);
        return <li key={metric} className={level === "low" || level === "high" ? "condition-act" : ""}>
          <span className="condition-name"><Icon name={item.icon} size={22} />{t(item.label)}</span>
          <strong>{t(item.words[level])}</strong>
          <span className="condition-bar" aria-hidden="true"><i style={{ left: `${at(range.min)}%`, right: `${100 - at(range.max)}%` }} /><em style={{ left: `${at(value)}%` }} /></span>
          <span className="condition-value">{shown}{unit === "%" ? "%" : ` ${unit}`} <small>{t("good: {min}–{max}", { min: range.min, max: range.max })}</small></span>
        </li>;
      })}</ul>
    </section>

    <section className="home-controls" aria-labelledby="home-controls-title">
      <h2 id="home-controls-title">{t("Controls")}</h2>
      <div className="control"><span><b>{t("Watering")}</b><small>{t("Brings the soil back to the right moisture")}</small></span><button type="button" className="control-button" disabled={!ready} onClick={onIrrigate}><Icon name="droplet" size={22} />{t("Water now")}</button></div>
      {switches.map(({ actuator, label, detail }) => <div className="control" key={actuator}><span><b>{t(label)}</b><small>{t(detail)}</small></span><button type="button" role="switch" aria-checked={actuators[actuator]} aria-label={t(label)} className="switch" disabled={!ready} onClick={() => onActuator(actuator, !actuators[actuator])}><i aria-hidden="true" /><span>{actuators[actuator] ? t("On") : t("Off")}</span></button></div>)}
      <div className="control"><span><b>{t("Time in the greenhouse")}</b><small>{formatDate(simulation.currentTime, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", hour12: false })}. {t("One hour passes every 3 seconds.")}</small></span><button type="button" className="control-button" disabled={!ready} onClick={onToggleRunning}><Icon name={running ? "pause" : "play"} size={20} />{running ? t("Stop time") : t("Start time")}</button></div>
    </section>

    {mission && <section className="home-next" aria-labelledby="home-next-title"><span className="home-next-count">{t("Step {step} of {total}", { step: missionsDone + 1, total: 5 })}</span><div><h2 id="home-next-title">{t(mission.title)}</h2><p>{t(mission.hint)}</p></div>{mission.section !== "dashboard" && <button type="button" className="quiet-button" onClick={() => onNavigate(mission.section)}>{t("Show me")}</button>}</section>}
  </div>;
}
