"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FarmScene } from "@/components/farm-scene";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { cropCatalog } from "@/lib/crops";
import { getMissions } from "@/lib/missions";
import type { NavigationId, Plant, SimulationState } from "@/lib/mock-data";
import type { FarmWorld } from "@/lib/scene/world";

type ShownPlant = Plant & { health: string };

/** The live greenhouse on the dashboard: the scene shows the simulation, the overlay controls it. */
export function FarmHud({ simulation, plants, headline, running, ready, onToggleRunning, onIrrigate, onActuator, onOpenPlant }: {
  simulation: SimulationState;
  plants: ShownPlant[];
  headline: string;
  running: boolean;
  ready: boolean;
  onToggleRunning: () => void;
  onIrrigate: () => void;
  onActuator: (actuator: "ventilation" | "growLights", value: boolean) => void;
  onOpenPlant: (plant: Plant) => void;
}) {
  const { t, formatDate } = useI18n();
  const world = useRef<FarmWorld | null>(null);
  const tags = useRef<Record<string, HTMLButtonElement | null>>({});
  const [connected, setConnected] = useState(false);
  const { actuators } = simulation.automation;

  const connect = useCallback((next: FarmWorld | null) => {
    world.current = next;
    setConnected(next !== null);
    if (!next) return;
    next.setView("farm");
    next.onAnchors = (anchors) => {
      const placed: Array<{ x: number; y: number }> = [];
      for (const anchor of anchors) {
        const tag = tags.current[anchor.id];
        if (!tag) continue;
        // Tags of plants standing behind each other stack instead of overlapping.
        const spot = { x: anchor.x, y: anchor.y };
        for (const other of placed) if (Math.abs(other.x - spot.x) < 136 && Math.abs(other.y - spot.y) < 48) spot.y = other.y - 48;
        placed.push(spot);
        tag.style.transform = `translate3d(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px, 0)`;
        tag.style.visibility = anchor.visible ? "visible" : "hidden";
      }
    };
  }, []);

  useEffect(() => {
    if (!connected || !world.current) return;
    const value = (metric: string) => simulation.readings.find((reading) => reading.metric === metric)?.value ?? 0;
    // The scene uses the same clock as the light readings, so its sun matches the numbers.
    const time = new Date(simulation.currentTime);
    world.current.setState({
      hour: time.getUTCHours() + time.getUTCMinutes() / 60,
      soil: value("soil-moisture"),
      reservoir: value("reservoir"),
      lights: actuators.growLights,
      fans: actuators.ventilation,
      plants: plants.map((plant) => ({ id: plant.id, speciesId: plant.speciesId, growthProgress: plant.growthProgress, attention: plant.health !== "Healthy" })),
    });
  }, [connected, simulation, plants, actuators]);

  useEffect(() => {
    if (!connected || !world.current) return;
    world.current.onPick = (id) => { const plant = plants.find((entry) => entry.id === id); if (plant) onOpenPlant(plant); };
  }, [connected, plants, onOpenPlant]);

  return <section className="hud" aria-labelledby="overview-headline">
    <FarmScene className="hud-scene" onWorld={connect} />
    <div className="hud-tags">{plants.slice(0, 10).map((plant) => <button type="button" key={plant.id} ref={(element) => { tags.current[plant.id] = element; }} className={`hud-tag${plant.health === "Healthy" ? "" : " hud-tag-warn"}`} onClick={() => onOpenPlant(plant)}>
      <span><i aria-hidden="true">{cropCatalog[plant.speciesId].emoji}</i><b>{plant.name}</b><small>{plant.growthProgress.toFixed(0)}%</small><em style={{ width: `${plant.growthProgress}%` }} /></span>
    </button>)}</div>
    <div className="hud-top">
      <h2 id="overview-headline">{headline}</h2>
      <p><span className={`live-dot${running ? " live-dot-on" : ""}`} />{running ? t("Live simulation") : t("Simulation paused")}<time dateTime={simulation.currentTime}>{formatDate(simulation.currentTime, { weekday: "long", hour: "2-digit", minute: "2-digit", hour12: false })}</time></p>
    </div>
    <div className="hud-controls">
      <Button className="hud-run" onClick={onToggleRunning} disabled={!ready}><Icon name={running ? "pause" : "play"} size={18} />{running ? t("Pause simulation") : t("Start simulation")}</Button>
      <button type="button" className="hud-key hud-key-water" onClick={onIrrigate} disabled={!ready}><Icon name="droplet" size={20} />{t("Water now")}</button>
      <button type="button" className="hud-key hud-key-light" aria-pressed={actuators.growLights} disabled={!ready} onClick={() => onActuator("growLights", !actuators.growLights)}><Icon name="sun" size={20} />{t("Grow lights")}</button>
      <button type="button" className="hud-key hud-key-fan" aria-pressed={actuators.ventilation} disabled={!ready} onClick={() => onActuator("ventilation", !actuators.ventilation)}><Icon name="fan" size={20} />{t("Ventilation")}</button>
    </div>
  </section>;
}

export function MissionList({ simulation, onNavigate }: { simulation: SimulationState; onNavigate: (section: NavigationId) => void }) {
  const { t } = useI18n();
  const missions = getMissions(simulation);
  const complete = missions.filter((mission) => mission.done).length;
  return <section className="missions" aria-labelledby="missions-heading">
    <div className="missions-head"><h3 id="missions-heading"><Icon name="trophy" size={20} />{t("Missions")}</h3><span>{t("{done} of {total} complete", { done: complete, total: missions.length })}</span></div>
    <div className="missions-bar" aria-hidden="true">{missions.map((mission) => <span key={mission.id} className={mission.done ? "missions-bar-done" : ""} />)}</div>
    <ul>{missions.map((mission) => <li key={mission.id} className={mission.done ? "mission-done" : ""}><button type="button" onClick={() => onNavigate(mission.section)}><span className="mission-check">{mission.done && <Icon name="check" size={15} />}</span><span><b>{t(mission.title)}{mission.done && <span className="sr-only"> ({t("complete")})</span>}</b><small>{t(mission.hint)}</small></span></button></li>)}</ul>
  </section>;
}
