"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { FarmScene } from "@/components/farm-scene";
import { useI18n } from "@/components/i18n-provider";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { useStages, type Stage } from "@/components/use-stages";
import type { PlantSpeciesId } from "@/lib/mock-data";
import type { DeviceId } from "@/lib/scene/devices";
import type { Anchor, FarmWorld, ViewName, WorldPlant } from "@/lib/scene/world";

type Device = {
  id: DeviceId;
  name: string;
  job: string;
  intro: string;
  facts: Array<{ value: string; label: string }>;
  parts: Array<{ id: string; label: string; detail: string }>;
  place: string;
  placeDetail: string;
  specs: Array<{ label: string; value: string }>;
  safety: string[];
};

const devices: Device[] = [
  {
    id: "node", name: "Node", job: "It feels what the plant feels.",
    intro: "One stake in the bed, ten measurements. The screen shows a face: happy, thirsty or too hot. You know how the plant is doing without opening the app.",
    facts: [{ value: "10", label: "measurements" }, { value: "96 mm", label: "body width" }, { value: "5 min", label: "between readings" }],
    parts: [
      { id: "dome", label: "Light dome", detail: "Visible light and UV sensors under a clear cap" },
      { id: "screen", label: "Plant face", detail: "Colour screen behind black glass" },
      { id: "ring", label: "Status ring", detail: "Green in range, amber needs attention" },
      { id: "board", label: "Main board", detail: "ESP32-S3 with Wi-Fi and a day of memory" },
      { id: "battery", label: "Battery", detail: "One 18650 cell, charged over USB-C" },
      { id: "shield", label: "Air shield", detail: "Temperature, humidity and CO₂, away from sun and rain" },
      { id: "probe", label: "Soil probe", detail: "Moisture, temperature, pH and nutrients" },
    ],
    place: "Push it into the bed. That is the installation.",
    placeDetail: "The probe sits at root depth, the air shield above the soil. If the Wi-Fi drops, the Node keeps the last 24 hours and sends them later.",
    specs: [
      { label: "Controller", value: "ESP32-S3, Wi-Fi" },
      { label: "Air", value: "Sensirion SCD41: CO₂, temperature, humidity" },
      { label: "Soil", value: "RS485 probe: moisture, temperature, EC, pH" },
      { label: "Light", value: "AS7341 for PPFD estimates, AS7331 for UVA and UVB" },
      { label: "Power", value: "18650 cell, USB-C 5 V" },
      { label: "Case", value: "Printed in ASA, splash resistant" },
    ],
    safety: ["Sensor faults turn the ring red instead of sending a wrong value.", "Soil moisture and pH need calibration before first use.", "Wi-Fi is set up from a phone. No passwords in the code."],
  },
  {
    id: "flow", name: "Flow", job: "It waters, then proves it.",
    intro: "A quiet pump, two valves and a clear chamber where a turbine counts every litre. If the turbine stops, the pump stops.",
    facts: [{ value: "2", label: "watering zones" }, { value: "60 s", label: "longest run" }, { value: "12 V", label: "low voltage" }],
    parts: [
      { id: "screen", label: "Tank screen", detail: "Water left, at a glance" },
      { id: "ring", label: "Flow ring", detail: "Moves while water is running" },
      { id: "board", label: "Main board", detail: "ESP32-C3 and the pump driver" },
      { id: "pump", label: "Pump", detail: "12 V diaphragm pump, sealed from the electronics" },
      { id: "meter", label: "Flow meter", detail: "A turbine in a clear chamber counts the litres" },
      { id: "valves", label: "Valves", detail: "Two zones, closed whenever there is no power" },
    ],
    place: "It sits by the tank and listens to the soil.",
    placeDetail: "When the Node reports soil under your limit, Flow opens the right zone and stops at the target. It keeps working with the last rule if the internet is down.",
    specs: [
      { label: "Controller", value: "ESP32-C3, Wi-Fi" },
      { label: "Pump", value: "12 V diaphragm pump" },
      { label: "Valves", value: "Two 12 V solenoid valves, normally closed" },
      { label: "Measures", value: "Litres used, tank level, leaks" },
      { label: "Hoses", value: "6 mm quick-connect" },
      { label: "Default rule", value: "Water when soil moisture is under 32%" },
    ],
    safety: ["Pump and valves are off at power-up and after every reset.", "It stops if the tank is under 5% or if no water flows for 5 seconds.", "A physical button cuts power to the pump directly."],
  },
  {
    id: "climate", name: "Climate", job: "It brings the wind and the sun.",
    intro: "A ring fan built around the same hexagonal core, with a grow light bar underneath. It cools the greenhouse at noon and finishes the daylight at dusk.",
    facts: [{ value: "180 mm", label: "ring fan" }, { value: "0–100%", label: "dimmable light" }, { value: "24 V", label: "low voltage" }],
    parts: [
      { id: "screen", label: "Air screen", detail: "Temperature and fan state" },
      { id: "ring", label: "Climate ring", detail: "Pink while the grow light is on" },
      { id: "board", label: "Main board", detail: "ESP32-C3, fan and light drivers" },
      { id: "fan", label: "Ring fan", detail: "Nine wide blades: more air, less noise" },
      { id: "duct", label: "Duct", detail: "Guides the air and keeps fingers out" },
      { id: "light", label: "Grow light", detail: "Red and blue diodes on a cooled bar" },
    ],
    place: "It hangs at the back wall and moves the whole room.",
    placeDetail: "Above your limit, the fan ramps up slowly. Between 06:00 and 19:00 the light fills in whatever the sun does not deliver.",
    specs: [
      { label: "Controller", value: "ESP32-C3, Wi-Fi" },
      { label: "Fan", value: "24 V, variable speed, reports its real speed" },
      { label: "Light", value: "24 V LED bar, dimmable" },
      { label: "Ventilation rule", value: "Starts above 26 °C, adjustable from 10 to 45 °C" },
      { label: "Light rule", value: "Holds 350 µmol/m²/s, adjustable from 50 to 1600" },
      { label: "Mounting", value: "Wall or greenhouse rail" },
    ],
    safety: ["The light dims by itself when the bar runs hot.", "If the fan stops turning, you get an alarm.", "After a fault, everything switches off until someone checks it."],
  },
];

const loop = [
  { title: "Node senses", detail: "Soil at 31%. Below the limit." },
  { title: "X_Farm decides", detail: "Your rule says 32%. The decision goes in the log." },
  { title: "Flow waters", detail: "Bed one, until the soil reaches the target." },
  { title: "Node confirms", detail: "Soil at 55%. Done." },
];

const bed: PlantSpeciesId[] = ["tomato", "pepper", "strawberry", "lettuce", "eggplant", "basil", "cucumber", "cabbage", "beans", "dill"];
const bedPlants: WorldPlant[] = bed.map((speciesId) => ({ id: speciesId, speciesId, growthProgress: 90, attention: false }));
const PLACE_FROM = 0.74;
const smooth = (value: number, from: number, to: number) => { const share = Math.min(1, Math.max(0, (value - from) / (to - from))); return share * share * (3 - 2 * share); };

export function HardwarePage() {
  const { t } = useI18n();
  const root = useRef<HTMLDivElement>(null);
  const world = useRef<FarmWorld | null>(null);
  const labels = useRef<Record<string, HTMLElement | null>>({});
  const place = useRef<Stage>({ id: "intro", progress: 0 });
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState("intro");
  const [phase, setPhase] = useState<"meet" | "apart" | "place">("meet");

  const apply = useCallback(() => {
    const scene = world.current;
    const { id, progress } = place.current;
    const device = devices.find((entry) => entry.id === id);
    const placed = device && progress > PLACE_FROM;
    setActive(id);
    setPhase(placed ? "place" : progress > 0.3 ? "apart" : "meet");
    if (!scene) return;
    if (!device) { scene.setView(id === "loop" ? "wide" : "fleet"); return; }
    scene.setView(placed ? `${device.id}-place` as ViewName : "hardware");
    // Taken apart in the middle of the scroll, put back together before it moves into the greenhouse.
    scene.setHardware(device.id, smooth(progress, 0.24, 0.42) * (1 - smooth(progress, 0.62, 0.73)), progress * 1.5 - 0.35);
  }, []);

  const connect = useCallback((next: FarmWorld | null) => {
    world.current = next;
    setReady(next !== null);
    if (!next) return;
    next.onParts = (anchors: Anchor[]) => {
      for (const anchor of anchors) {
        const label = labels.current[`${place.current.id}-${anchor.id}`];
        if (label) label.style.transform = `translate3d(${anchor.x.toFixed(1)}px, ${anchor.y.toFixed(1)}px, 0)`;
      }
    };
    apply();
  }, [apply]);

  useStages(root, useCallback((stage: Stage) => { place.current = stage; apply(); }, [apply]));

  // In place, each device does its job: Flow waters and Climate runs the fan and the light.
  const working = phase === "place" ? active : "";
  useEffect(() => {
    if (!ready) return;
    const state = { hour: working === "climate" ? 20.5 : working === "flow" ? 17.2 : 16.6, reservoir: 78, lights: working !== "node", fans: working === "climate", plants: bedPlants };
    world.current?.setState({ ...state, soil: 34 });
    if (working !== "flow") return;
    const timer = window.setTimeout(() => world.current?.setState({ ...state, soil: 58, reservoir: 74 }), 900);
    return () => window.clearTimeout(timer);
  }, [ready, working]);

  return <div className="site hardware" ref={root} data-active={active} data-phase={phase}>
    <FarmScene className="site-scene" onWorld={connect} />
    <div className="site-shade" aria-hidden="true" />
    <SiteHeader current="hardware" />

    <main>
      <section className="gear-intro" data-stage="intro" aria-labelledby="gear-title">
        <h1 id="gear-title">{t("Gear for the real greenhouse")}</h1>
        <div className="gear-intro-foot">
          <p>{t("Three devices, one family: Node senses, Flow waters, Climate handles air and light. They use the same measurements and rules as the simulation you can play today.")}</p>
          <p className="gear-honest">{t("These are our own concept designs. They are not built or for sale yet, and the parts below are what we plan to use.")}</p>
        </div>
      </section>

      {devices.map((device) => <article key={device.id} className={`gear gear-${device.id}`} aria-labelledby={`${device.id}-name`}>
        <div className="gear-scroll" id={device.id} data-stage={device.id}>
          <div className="gear-screen" data-on={active === device.id} data-phase={active === device.id ? phase : "meet"}>
            <div className="gear-meet">
              <h2 id={`${device.id}-name`}>{device.name}</h2>
              <p className="gear-job">{t(device.job)}</p>
              <p>{t(device.intro)}</p>
              <dl>{device.facts.map((fact) => <div key={fact.label}><dd>{fact.value}</dd><dt>{t(fact.label)}</dt></div>)}</dl>
            </div>
            <ul className="gear-labels" aria-hidden="true">{device.parts.map((part) => <li key={part.id} data-part={part.id} ref={(element) => { labels.current[`${device.id}-${part.id}`] = element; }}><span>{t(part.label)}</span></li>)}</ul>
            <div className="gear-apart"><h3>{t("What is inside")}</h3><dl>{device.parts.map((part) => <div key={part.id}><dt>{t(part.label)}</dt><dd>{t(part.detail)}</dd></div>)}</dl></div>
            <div className="gear-place"><h3>{t(device.place)}</h3><p>{t(device.placeDetail)}</p></div>
          </div>
        </div>
        <div className="gear-specs">
          <h3>{t("{device} in detail", { device: `X_Farm ${device.name}` })}</h3>
          <dl>{device.specs.map((spec) => <div key={spec.label}><dt>{t(spec.label)}</dt><dd>{t(spec.value)}</dd></div>)}</dl>
          <div className="gear-safety"><h4>{t("Built to fail safely")}</h4><ul>{device.safety.map((rule) => <li key={rule}>{t(rule)}</li>)}</ul></div>
        </div>
      </article>)}

      <section className="gear-loop" data-stage="loop" data-on={active === "loop"} aria-labelledby="loop-title">
        <h2 id="loop-title">{t("They work as a team")}</h2>
        <ol>{loop.map((step) => <li key={step.title}><b>{t(step.title)}</b><span>{t(step.detail)}</span></li>)}</ol>
        <div className="site-cta"><Link className="site-button site-button-large" href="/farm">{t("Try the rules in the simulation")}</Link></div>
      </section>
    </main>
    <SiteFooter />
  </div>;
}
