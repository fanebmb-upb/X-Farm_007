"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { AmbientClip } from "@/components/ambient-clip";
import { Greenhouse } from "@/components/greenhouse";
import { useI18n } from "@/components/i18n-provider";
import { PlantPicture } from "@/components/plant-picture";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Icon, type IconName } from "@/components/ui/icon";
import { cropCatalog } from "@/lib/crops";
import type { ClipId } from "@/lib/clips";
import { initialPlants, type PlantSpeciesId, type SensorMetricId } from "@/lib/mock-data";
import { generateReadingsAt } from "@/lib/simulation";

const chapters: Array<{ id: string; clip?: ClipId; title: string; lead: string; detail: string }> = [
  { id: "soil", title: "Soil", lead: "Know when to water, and when to wait.", detail: "X_Farm follows moisture, temperature, pH and nutrients in the root zone, and warns you before the leaves show it." },
  { id: "water", clip: "water", title: "Water", lead: "Every litre goes where it is needed.", detail: "Watering starts only when the soil asks for it. You always see how much water was used and how much is left in the tank." },
  { id: "air", clip: "climate", title: "Air", lead: "The greenhouse cools itself.", detail: "You choose the highest temperature you accept. When it is passed, ventilation starts and X_Farm notes why." },
  { id: "light", clip: "light", title: "Light", lead: "Grow lights cover what the sun misses.", detail: "During the day X_Farm compares the light with your target and switches the lamps on when there is not enough." },
];

const measured: Array<{ metric: SensorMetricId; label: string; unit: string; icon: IconName }> = [
  { metric: "air-temperature", label: "Air temperature", unit: "°C", icon: "thermometer" },
  { metric: "humidity", label: "Humidity", unit: "%", icon: "droplet" },
  { metric: "light", label: "Sunlight", unit: "µmol/m²/s", icon: "sun" },
  { metric: "co2", label: "Carbon dioxide", unit: "ppm", icon: "cloud" },
];
const scales = [
  { title: "Home", detail: "A few pots on the balcony. You learn what each plant needs and when to leave it alone." },
  { title: "Garden", detail: "Raised beds or a small greenhouse. The rules you set take care of the daily routine." },
  { title: "Farm", detail: "Several zones and real costs. You see water, energy and estimated profit in one place." },
];
const devices = [{ id: "node", name: "Node", job: "Measures" }, { id: "flow", name: "Flow", job: "Waters" }, { id: "climate", name: "Climate", job: "Air and light" }];
const cropIds = (Object.keys(cropCatalog) as PlantSpeciesId[]).filter((id) => id !== "custom");

function readingsAt(hour: number) {
  const time = new Date(Date.UTC(2026, 5, 21, Math.floor(hour))).toISOString();
  return generateReadingsAt(time, initialPlants, { soilMoisture: 48, reservoir: 80 });
}

function GreenhouseDay() {
  const { t } = useI18n();
  const [hour, setHour] = useState(18.4);
  const [lamps, setLamps] = useState(true);
  // Readings change once an hour in the simulation, so blend them the way the picture blends.
  const before = readingsAt(hour);
  const after = readingsAt((Math.floor(hour) + 1) % 24);
  const read = (metric: SensorMetricId) => {
    const from = before.find((reading) => reading.metric === metric)?.value ?? 0;
    const to = after.find((reading) => reading.metric === metric)?.value ?? 0;
    return Math.round(from + (to - from) * (hour % 1));
  };
  const clock = `${String(Math.floor(hour)).padStart(2, "0")}:${String(Math.floor((hour % 1) * 60)).padStart(2, "0")}`;

  return <section className="day" aria-labelledby="day-title">
    <Greenhouse hour={hour} lamps={lamps} sizes="max(100vw, 178vh)" />
    <div className="day-head"><h2 id="day-title">{t("A day in the greenhouse")}</h2><p>{t("Move the hour and watch the light and the conditions change.")}</p></div>
    <div className="day-panel">
      <div className="day-controls">
        <label><span>{t("Hour")}</span><input type="range" min="0" max="23.9" step="0.1" value={hour} aria-valuetext={clock} onChange={(event) => setHour(Number(event.target.value))} /><output>{clock}</output></label>
        <button type="button" className="day-lamps" aria-pressed={lamps} onClick={() => setLamps((current) => !current)}><Icon name="sun" size={20} />{lamps ? t("Grow lights on") : t("Grow lights off")}</button>
      </div>
      <dl aria-label={t("Simulated readings")}>{measured.map((item) => <div key={item.metric}><dt><Icon name={item.icon} size={16} />{t(item.label)}</dt><dd>{read(item.metric)} <small>{item.unit}</small></dd></div>)}</dl>
      <p className="day-note">{t("Values are simulated.")}</p>
    </div>
  </section>;
}

export function HomePage() {
  const { t, locale } = useI18n();
  const [crop, setCrop] = useState<PlantSpeciesId>("tomato");
  const picked = cropCatalog[crop];
  const stats: Array<{ label: string; value: string; share: number }> = [
    { label: "Soil moisture", value: `${picked.soilMoisture.min}–${picked.soilMoisture.max}%`, share: picked.soilMoisture.max / 90 },
    { label: "Air temperature", value: `${picked.airTemperature.min}–${picked.airTemperature.max} °C`, share: picked.airTemperature.max / 36 },
    { label: "Humidity", value: `${picked.humidity.min}–${picked.humidity.max}%`, share: picked.humidity.max / 95 },
    { label: "Time to harvest", value: t("{count} days", { count: picked.economics.cycleDays }), share: picked.economics.cycleDays / 230 },
  ];

  return <div className="site">
    <SiteHeader current="home" />
    <main>
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-photo"><picture>
          <source media="(max-aspect-ratio: 1/1)" srcSet="/media/hero-tall-900.webp 900w, /media/hero-tall-1440.webp 1440w" sizes="100vw" />
          <img src="/media/node-place-1920.webp" srcSet="/media/node-place-1280.webp 1280w, /media/node-place-1920.webp 1920w, /media/node-place-2560.webp 2560w" sizes="max(100vw, 178vh)" alt={t("Concept image: the X_Farm Node sensor in a greenhouse bed")} fetchPriority="high" />
        </picture><AmbientClip id="hero" when="(min-aspect-ratio: 1/1)" /><AmbientClip id="hero-tall" when="(max-aspect-ratio: 1/1)" /></div>
        <div className="hero-copy">
          <h1 id="hero-title">{t("Precision agriculture, for everyone")}</h1>
          <p>{t("X_Farm watches the soil, air, light and water, explains in plain words what your plants need, and automates their care.")}</p>
          <div className="site-cta"><Link className="site-button" href="/farm">{t("Open my farm")}</Link><Link className="site-button site-button-ghost" href="/hardware">{t("See the devices")}</Link></div>
        </div>
      </section>

      <GreenhouseDay />

      <div className="chapters">{chapters.map((chapter) => <section key={chapter.id} className="chapter" aria-labelledby={`${chapter.id}-title`}>
        <div className={`photo photo-${chapter.id}`}><img src={`/media/${chapter.id}-1280.webp`} srcSet={`/media/${chapter.id}-1280.webp 1280w, /media/${chapter.id}-2560.webp 2560w`} sizes="max(100vw, 178vh)" alt="" loading="lazy" decoding="async" />{chapter.clip && <AmbientClip id={chapter.clip} />}</div>
        <div><h2 id={`${chapter.id}-title`}>{t(chapter.title)}</h2><p className="chapter-lead">{t(chapter.lead)}</p><p>{t(chapter.detail)}</p></div>
      </section>)}</div>

      <section className="crops" id="crops" aria-labelledby="crops-title">
        <div className="crops-head"><h2 id="crops-title">{t("15 crops, each with its own needs")}</h2><p>{t("Temperature and pH ranges come from the FAO EcoCrop database.")}</p></div>
        <div className="crops-stage"><PlantPicture key={crop} species={crop} sizes="(max-width: 760px) 90vw, 44vw" /></div>
        <div className="crops-stats">
          <h3>{picked.name[locale]}</h3>
          <p className="crops-latin">{picked.scientificName}</p>
          <dl>{stats.map((stat) => <div key={stat.label} style={{ "--share": Math.min(1, stat.share) } as CSSProperties}><dt>{t(stat.label)}</dt><dd>{stat.value}</dd><span aria-hidden="true" /></div>)}</dl>
          <p className="crops-tip">{picked.tip[locale]}</p>
          <Link className="site-button" href={`/farm?crop=${crop}`}>{t("Add to my farm")}</Link>
        </div>
        <div className="crops-roster" role="group" aria-label={t("Crops")}>{cropIds.map((id) => <button type="button" key={id} aria-pressed={id === crop} onClick={() => setCrop(id)}><PlantPicture species={id} sizes="96px" />{cropCatalog[id].name[locale]}</button>)}</div>
      </section>

      <section className="fleet" aria-labelledby="fleet-title">
        <div className="fleet-head"><h2 id="fleet-title">{t("From software to the real greenhouse")}</h2><p>{t("We designed three devices that will bring X_Farm into the garden. They are concepts for now; today the app works with virtual sensors.")}</p></div>
        <div className="fleet-row">{devices.map((device) => <Link key={device.id} href={`/hardware#${device.id}`}><picture><img src={`/media/devices/${device.id}-a-1080.webp`} alt="" width={1080} height={1080} loading="lazy" decoding="async" /></picture><h3>{device.name}</h3><p>{t(device.job)}</p></Link>)}</div>
      </section>

      <section className="scales" aria-labelledby="scales-title">
        <h2 id="scales-title">{t("From the balcony to the field")}</h2>
        <ul>{scales.map((scale) => <li key={scale.title}><h3>{t(scale.title)}</h3><p>{t(scale.detail)}</p></li>)}</ul>
      </section>

      <section className="start" aria-labelledby="start-title">
        <picture><img src="/media/greenhouse-dawn-1280.webp" srcSet="/media/greenhouse-dawn-1280.webp 1280w, /media/greenhouse-dawn-2048.webp 2048w" sizes="max(100vw, 178vh)" alt="" loading="lazy" decoding="async" /></picture>
        <h2 id="start-title">{t("Start with a virtual greenhouse")}</h2>
        <p>{t("No account needed. Your farm is saved in this browser.")}</p>
        <Link className="site-button site-button-large" href="/farm">{t("Open my farm")}</Link>
      </section>
    </main>
    <SiteFooter />
  </div>;
}
