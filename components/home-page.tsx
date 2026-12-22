"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { FarmScene } from "@/components/farm-scene";
import { useI18n } from "@/components/i18n-provider";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Icon, type IconName } from "@/components/ui/icon";
import { useStages, type Stage } from "@/components/use-stages";
import { cropCatalog } from "@/lib/crops";
import { initialPlants, type PlantSpeciesId, type SensorMetricId } from "@/lib/mock-data";
import type { FarmWorld, ViewName, WorldPlant } from "@/lib/scene/world";
import { generateReadingsAt } from "@/lib/simulation";

type Chapter = { id: "soil" | "air" | "light" | "water"; title: string; lead: string; detail: string; metric: SensorMetricId; also: SensorMetricId[] };

const chapters: Chapter[] = [
  { id: "soil", title: "Soil", lead: "It dries out hour by hour, just like a real pot.", detail: "Roots drink, the sun pulls water out, and the bed gets lighter. When moisture drops under your limit, X_Farm tells you before the leaves do.", metric: "soil-moisture", also: ["soil-temperature", "soil-ph", "soil-ec"] },
  { id: "air", title: "Air", lead: "Too hot? The fan starts by itself.", detail: "Set the highest temperature you accept. The farm compares it with every reading, opens up the airflow, and writes down why it did so.", metric: "air-temperature", also: ["humidity", "co2", "oxygen"] },
  { id: "light", title: "Light", lead: "The grow lights cover what the sun misses.", detail: "Plants count light, not hours. X_Farm follows the sun through the day and switches the lamps on when the beds are below target.", metric: "light", also: ["uva", "uvb"] },
  { id: "water", title: "Water", lead: "Every litre goes where it is needed.", detail: "Drip lines run only when the soil asks for it. The tank level and the water used stay on screen, so you see what each decision costs.", metric: "reservoir", also: ["soil-moisture"] },
];

const units: Record<SensorMetricId, string> = { "soil-moisture": "%", "soil-temperature": "°C", "air-temperature": "°C", humidity: "%", co2: "ppm", oxygen: "%", light: "µmol", uva: "W/m²", uvb: "W/m²", "soil-ph": "pH", "soil-ec": "mS/cm", reservoir: "%" };
const names: Record<SensorMetricId, string> = { "soil-moisture": "Soil moisture", "soil-temperature": "Soil temperature", "air-temperature": "Air temperature", humidity: "Humidity", co2: "Carbon dioxide", oxygen: "Oxygen", light: "Light", uva: "UVA", uvb: "UVB", "soil-ph": "Soil pH", "soil-ec": "Nutrients (EC)", reservoir: "Water tank" };
const dockMetrics: Array<{ metric: SensorMetricId; icon: IconName }> = [{ metric: "soil-moisture", icon: "droplet" }, { metric: "air-temperature", icon: "thermometer" }, { metric: "light", icon: "sun" }, { metric: "reservoir", icon: "cloud" }];
const scales = [
  { title: "Home", detail: "A few pots on the balcony. Learn what basil wants, and when to leave it alone." },
  { title: "Garden", detail: "Beds, a small greenhouse and drip lines. Let the rules do the daily rounds." },
  { title: "Farm", detail: "Many zones and real costs. See water, energy and profit before the season starts." },
];
const views: Record<string, ViewName> = { hero: "hero", soil: "soil", air: "air", light: "light", water: "water", crops: "crop", hardware: "fleet", scales: "wide", start: "aisle" };

const showcase: PlantSpeciesId[] = ["tomato", "pepper", "strawberry", "lettuce", "eggplant", "basil", "cucumber", "cabbage", "beans", "dill"];
const showcasePlants: WorldPlant[] = showcase.map((speciesId, index) => ({ id: speciesId, speciesId, growthProgress: 100 - (index % 3) * 10, attention: false }));
const cropIds = (Object.keys(cropCatalog) as PlantSpeciesId[]).filter((id) => id !== "custom");

function readingsAt(hour: number, soilMoisture: number, reservoir: number) {
  const time = new Date(Date.UTC(2026, 5, 21, Math.floor(hour))).toISOString();
  const readings = generateReadingsAt(time, initialPlants, { soilMoisture, reservoir });
  return Object.fromEntries(readings.map((reading) => [reading.metric, reading.value])) as Record<SensorMetricId, number>;
}

function show(value: number) {
  return Number.isInteger(value) || Math.abs(value) >= 100 ? String(Math.round(value)) : value.toFixed(1);
}

/** A day of the simulated measurement, with the hour chosen on the page marked on it. */
function DayCurve({ metric, hour, soil, tank }: { metric: SensorMetricId; hour: number; soil: number; tank: number }) {
  const values = useMemo(() => Array.from({ length: 25 }, (_, index) => {
    if (metric === "soil-moisture") return soil + 8 - index * 0.65;
    if (metric === "reservoir") return tank + 6 - Math.floor(index / 8) * 4 - index * 0.05;
    return readingsAt(index % 24, soil, tank)[metric];
  }), [metric, soil, tank]);
  const low = Math.min(...values);
  const span = Math.max(...values) - low || 1;
  const at = (index: number, value: number) => [(index / 24) * 400, 92 - ((value - low) / span) * 78] as const;
  const line = values.map((value, index) => at(index, value).map((part) => part.toFixed(1)).join(",")).join(" ");
  const base = Math.floor(hour);
  const [x, y] = at(hour, values[base] + (values[Math.min(24, base + 1)] - values[base]) * (hour - base));
  return <svg className="day-curve" viewBox="0 0 400 104" preserveAspectRatio="none" aria-hidden="true">
    <polygon points={`0,104 ${line} 400,104`} />
    <polyline points={line} vectorEffect="non-scaling-stroke" />
    <line x1={x} x2={x} y1={y} y2="104" vectorEffect="non-scaling-stroke" />
  </svg>;
}

export function HomePage() {
  const { t, locale } = useI18n();
  const root = useRef<HTMLDivElement>(null);
  const world = useRef<FarmWorld | null>(null);
  const [ready, setReady] = useState(false);
  const [stage, setStage] = useState("hero");
  const [hour, setHour] = useState(18.6);
  const [soil, setSoil] = useState(44);
  const [tank, setTank] = useState(82);
  const [lights, setLights] = useState(true);
  const [fans, setFans] = useState(false);
  const [crop, setCrop] = useState<PlantSpeciesId>("strawberry");

  const connect = useCallback((next: FarmWorld | null) => { world.current = next; setReady(next !== null); }, []);

  const water = useCallback(() => {
    setSoil(62);
    setTank((current) => (current > 24 ? current - 4 : 96));
  }, []);

  const enter = useCallback(({ id }: Stage) => {
    setStage((current) => {
      if (current !== id && id === "water") window.setTimeout(water, 700);
      return id;
    });
  }, [water]);
  useStages(root, enter);

  // Each chapter shows its own system working, whatever the hero controls were left at.
  const sceneHour = stage === "soil" ? 9 : stage === "air" ? 13 : stage === "light" ? 16.9 : stage === "water" ? 7.2 : stage === "start" ? 6.35 : stage === "scales" ? 19 : hour;
  const sceneLights = stage === "light" || stage === "scales" || (stage !== "soil" && stage !== "air" && stage !== "start" && lights);
  const sceneFans = stage === "air" || fans;

  useEffect(() => {
    if (ready) world.current?.setState({ hour: sceneHour, soil, reservoir: tank, lights: sceneLights, fans: sceneFans, plants: showcasePlants });
  }, [ready, sceneHour, soil, tank, sceneLights, sceneFans]);
  useEffect(() => { if (ready) world.current?.setView(views[stage] ?? "hero"); }, [ready, stage]);
  useEffect(() => { if (ready) world.current?.setCrop(crop); }, [ready, crop]);
  useEffect(() => {
    const timer = window.setInterval(() => setSoil((current) => Math.max(24, current - 0.1)), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const now = readingsAt(sceneHour, soil, tank);
  const picked = cropCatalog[crop];
  const stats: Array<{ label: string; value: string; share: number }> = [
    { label: "Water", value: `${picked.soilMoisture.min}–${picked.soilMoisture.max}%`, share: picked.soilMoisture.max / 90 },
    { label: "Light", value: `${picked.light.min}–${picked.light.max}`, share: picked.light.max / 800 },
    { label: "Warmth", value: `${picked.airTemperature.min}–${picked.airTemperature.max} °C`, share: picked.airTemperature.max / 36 },
    { label: "Humidity", value: `${picked.humidity.min}–${picked.humidity.max}%`, share: picked.humidity.max / 95 },
    { label: "Time to harvest", value: t("{count} days", { count: picked.economics.cycleDays }), share: picked.economics.cycleDays / 150 },
  ];

  return <div className="site" ref={root} data-active={stage}>
    <FarmScene className="site-scene" onWorld={connect} />
    <div className="site-shade" aria-hidden="true" />
    <SiteHeader current="home" />

    <main>
      <section className="hero" data-stage="hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <h1 id="hero-title">{t("A greenhouse that plays like a game")}</h1>
          <p>{t("Water it, light it, change the hour. X_Farm simulates the plants, the sensors and the automation, so you learn what works before you touch real soil.")}</p>
          <div className="site-cta"><Link className="site-button" href="/farm">{t("Open my farm")}</Link><Link className="site-button site-button-ghost" href="/hardware">{t("See the hardware")}</Link></div>
        </div>
        <div className="dock" role="group" aria-label={t("Greenhouse controls")}>
          <div className="dock-buttons">
            <button type="button" className="dock-button dock-water" onClick={water}><Icon name="droplet" size={20} />{t("Water now")}</button>
            <button type="button" className="dock-button dock-light" aria-pressed={lights} onClick={() => setLights((current) => !current)}><Icon name="sun" size={20} />{t("Lights")}</button>
            <button type="button" className="dock-button dock-fan" aria-pressed={fans} onClick={() => setFans((current) => !current)}><Icon name="fan" size={20} />{t("Fan")}</button>
          </div>
          <label className="dock-hour"><span>{t("Hour")}</span><input type="range" min="0" max="23.9" step="0.1" value={hour} style={{ "--at": `${(hour / 23.9) * 100}%` } as CSSProperties} onChange={(event) => setHour(Number(event.target.value))} /><output>{`${String(Math.floor(hour)).padStart(2, "0")}:${String(Math.floor((hour % 1) * 60)).padStart(2, "0")}`}</output></label>
          <dl className="dock-readings" aria-label={t("Simulated readings")}>
            {dockMetrics.map(({ metric, icon }) => <div key={metric}><dt><Icon name={icon} size={14} />{t(names[metric])}</dt><dd>{show(now[metric])}<small>{units[metric]}</small></dd></div>)}
          </dl>
        </div>
      </section>

      {chapters.map((chapter) => <section key={chapter.id} className={`chapter chapter-${chapter.id}`} data-stage={chapter.id} data-on={stage === chapter.id} aria-labelledby={`${chapter.id}-title`}>
        <div className="chapter-panel">
          <h2 id={`${chapter.id}-title`}>{t(chapter.title)}</h2>
          <p className="chapter-lead">{t(chapter.lead)}</p>
          <p>{t(chapter.detail)}</p>
          <div className="chapter-gauge">
            <div className="chapter-number"><strong>{show(now[chapter.metric])}</strong><span>{units[chapter.metric]}<small>{t(names[chapter.metric])}</small></span></div>
            <DayCurve metric={chapter.metric} hour={sceneHour} soil={soil} tank={tank} />
          </div>
          <dl className="chapter-also">{chapter.also.map((metric) => <div key={metric}><dt>{t(names[metric])}</dt><dd>{show(now[metric])} <small>{units[metric]}</small></dd></div>)}</dl>
          {chapter.id === "water" && <button type="button" className="site-button site-button-ghost" onClick={water}><Icon name="droplet" size={18} />{t("Water again")}</button>}
        </div>
      </section>)}

      <section className="crops" id="crops" data-stage="crops" data-on={stage === "crops"} aria-labelledby="crops-title">
        <div className="crops-head"><h2 id="crops-title">{t("Choose your crop")}</h2><p>{t("15 crops, each with its own needs. Temperature and pH ranges come from the FAO EcoCrop database.")}</p></div>
        <div className="crops-stats" key={crop}>
          <h3>{picked.name[locale]}</h3>
          <p className="crops-latin">{picked.scientificName}</p>
          <dl>{stats.map((stat, index) => <div key={stat.label} style={{ "--share": Math.min(1, stat.share), "--order": index } as CSSProperties}><dt>{t(stat.label)}</dt><dd>{stat.value}</dd><span aria-hidden="true" /></div>)}</dl>
          <p className="crops-tip">{picked.tip[locale]}</p>
          <Link className="site-button" href={`/farm?crop=${crop}`}>{t("Plant it")}</Link>
        </div>
        <div className="crops-roster" role="group" aria-label={t("Crops")}>
          {cropIds.map((id) => <button type="button" key={id} aria-pressed={id === crop} onClick={() => setCrop(id)}><span aria-hidden="true">{cropCatalog[id].emoji}</span>{cropCatalog[id].name[locale]}</button>)}
        </div>
      </section>

      <section className="fleet" data-stage="hardware" data-on={stage === "hardware"} aria-labelledby="fleet-title">
        <div className="fleet-head"><h2 id="fleet-title">{t("Three devices for the real world")}</h2></div>
        <div className="fleet-foot"><p>{t("We designed the hardware that will take this farm off the screen: one unit senses, one waters, one handles air and light.")}</p><Link className="site-button" href="/hardware">{t("Explore the hardware")}</Link></div>
      </section>

      <section className="scales" data-stage="scales" data-on={stage === "scales"} aria-labelledby="scales-title">
        <h2 id="scales-title">{t("Play at your own scale")}</h2>
        <ul>{scales.map((scale) => <li key={scale.title}><h3>{t(scale.title)}</h3><p>{t(scale.detail)}</p></li>)}</ul>
      </section>

      <section className="start" data-stage="start" data-on={stage === "start"} aria-labelledby="start-title">
        <h2 id="start-title">{t("The first seed is free. So are the mistakes.")}</h2>
        <p>{t("No account needed. Your farm is saved in this browser.")}</p>
        <Link className="site-button site-button-large" href="/farm">{t("Open my farm")}</Link>
      </section>
    </main>
    <SiteFooter />
  </div>;
}
