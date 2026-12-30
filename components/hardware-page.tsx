"use client";

import Link from "next/link";
import { useCallback, useRef, useState, type CSSProperties } from "react";
import { AmbientClip } from "@/components/ambient-clip";
import { DeviceSequence } from "@/components/device-sequence";
import { useI18n } from "@/components/i18n-provider";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { useStages, type Stage } from "@/components/use-stages";
import anchors from "@/lib/device-anchors.json";

type DeviceId = "node" | "flow" | "climate";
type Phase = "meet" | "apart" | "place";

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
    intro: "One stake in the bed, ten measurements. The screen shows how much water the soil has left, so you can check the plant without opening the app.",
    facts: [{ value: "10", label: "measurements" }, { value: "96 mm", label: "body width" }, { value: "5 min", label: "between readings" }],
    parts: [
      { id: "dome", label: "Light dome", detail: "Visible light and UV sensors under a clear cap" },
      { id: "screen", label: "Screen", detail: "Soil moisture at a glance, behind black glass" },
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
      { id: "fan", label: "Ring fan", detail: "Eleven wide blades, so it can turn slowly" },
      { id: "duct", label: "Duct", detail: "Guides the air and keeps fingers out" },
      { id: "light", label: "Grow light", detail: "Red and blue diodes on an aluminium cooling bar" },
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

const share = (value: number, from: number, to: number) => Math.min(1, Math.max(0, (value - from) / (to - from)));

function DeviceStory({ device, active, near, phase, position }: { device: Device; active: boolean; near: boolean; phase: Phase; position: React.RefObject<number> }) {
  const { t } = useI18n();
  const spots = anchors[device.id] as Record<string, number[]>;
  return <article className={`gear gear-${device.id}`} aria-labelledby={`${device.id}-name`}>
    <div className="gear-scroll" id={device.id} data-stage={device.id}>
      <div className="gear-screen" data-phase={active ? phase : "meet"}>
        <div className="gear-visual">
          <DeviceSequence id={device.id} position={position} near={near} />
          <ul className="gear-labels" aria-hidden="true">{device.parts.map((part) => spots[part.id] && <li key={part.id} data-part={part.id} style={{ left: `${spots[part.id][0] * 100}%`, top: `${spots[part.id][1] * 100}%` } as CSSProperties}><span>{t(part.label)}</span></li>)}</ul>
        </div>
        <div className="gear-photo"><img src={`/media/${device.id}-place-1920.webp`} srcSet={`/media/${device.id}-place-1280.webp 1280w, /media/${device.id}-place-1920.webp 1920w, /media/${device.id}-place-2560.webp 2560w`} sizes="max(100vw, 178vh)" alt="" loading="lazy" decoding="async" />{active && phase === "place" && <AmbientClip id={device.id} />}</div>
        <div className="gear-meet">
          <h2 id={`${device.id}-name`}>{device.name}</h2>
          <p className="gear-job">{t(device.job)}</p>
          <p>{t(device.intro)}</p>
          <dl>{device.facts.map((fact) => <div key={fact.label}><dd>{fact.value}</dd><dt>{t(fact.label)}</dt></div>)}</dl>
        </div>
        <div className="gear-apart"><h3>{t("What is inside")}</h3><dl>{device.parts.map((part) => <div key={part.id}><dt>{t(part.label)}</dt><dd>{t(part.detail)}</dd></div>)}</dl></div>
        <div className="gear-place"><h3>{t(device.place)}</h3><p>{t(device.placeDetail)}</p></div>
      </div>
    </div>
    <div className="gear-specs">
      <h3>{t("{device} in detail", { device: `X_Farm ${device.name}` })}</h3>
      <dl>{device.specs.map((spec) => <div key={spec.label}><dt>{t(spec.label)}</dt><dd>{t(spec.value)}</dd></div>)}</dl>
      <div className="gear-safety"><h4>{t("Built to fail safely")}</h4><ul>{device.safety.map((rule) => <li key={rule}>{t(rule)}</li>)}</ul></div>
    </div>
  </article>;
}

export function HardwarePage() {
  const { t } = useI18n();
  const root = useRef<HTMLDivElement>(null);
  const node = useRef(0);
  const flow = useRef(0);
  const climate = useRef(0);
  const [active, setActive] = useState("intro");
  const [phase, setPhase] = useState<Phase>("meet");
  const positions = { node, flow, climate };

  useStages(root, useCallback(({ id, progress }: Stage) => {
    const position = id === "node" ? node : id === "flow" ? flow : id === "climate" ? climate : null;
    // The movement takes the first part of the scroll, rests while the parts are named, then the photo takes over.
    if (position) position.current = share(progress, 0.05, 0.5);
    setActive(id);
    setPhase(progress > 0.76 ? "place" : progress > 0.36 ? "apart" : "meet");
  }, []));

  const order = ["intro", ...devices.map((device) => device.id), "loop"];
  const current = order.indexOf(active);

  return <div className="site hardware" ref={root}>
    <SiteHeader current="hardware" />
    <main>
      <section className="gear-intro" data-stage="intro" aria-labelledby="gear-title">
        <h1 id="gear-title">{t("Devices designed for the real greenhouse")}</h1>
        <div className="gear-family">{devices.map((device) => <a key={device.id} href={`#${device.id}`}><picture><img src={`/media/devices/${device.id}-a-1080.webp`} alt="" width={1080} height={1080} /></picture><span>{device.name}</span></a>)}</div>
        <div className="gear-intro-foot">
          <p>{t("Three devices, one family: Node senses, Flow waters, Climate handles air and light. They follow the same measurements and rules as the virtual greenhouse you can use today.")}</p>
          <p className="gear-honest">{t("These are our own concept designs. They are not built or for sale yet, and the parts below are what we plan to use.")}</p>
        </div>
      </section>
      {devices.map((device, index) => <DeviceStory key={device.id} device={device} active={active === device.id} near={Math.abs(index + 1 - current) <= 1} phase={phase} position={positions[device.id]} />)}
      <section className="gear-loop" data-stage="loop" aria-labelledby="loop-title">
        <h2 id="loop-title">{t("They work as a team")}</h2>
        <ol>{loop.map((step) => <li key={step.title}><b>{t(step.title)}</b><span>{t(step.detail)}</span></li>)}</ol>
        <div className="site-cta"><Link className="site-button site-button-large" href="/farm">{t("Try it in the virtual greenhouse")}</Link></div>
      </section>
    </main>
    <SiteFooter />
  </div>;
}
