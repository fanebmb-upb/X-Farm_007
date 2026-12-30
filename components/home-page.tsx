"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { Flight } from "@/components/flight";
import { useI18n } from "@/components/i18n-provider";
import { PlantPicture } from "@/components/plant-picture";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { cropCatalog } from "@/lib/crops";
import type { PlantSpeciesId } from "@/lib/mock-data";

const scales = [
  { title: "Home", detail: "A few pots on the balcony. You learn what each plant needs and when to leave it alone." },
  { title: "Garden", detail: "Raised beds or a small greenhouse. The rules you set take care of the daily routine." },
  { title: "Farm", detail: "Several zones and real costs. You see water, energy and estimated profit in one place." },
];
const devices = [{ id: "node", name: "Node", job: "Measures" }, { id: "flow", name: "Flow", job: "Waters" }, { id: "climate", name: "Climate", job: "Air and light" }];
const cropIds = (Object.keys(cropCatalog) as PlantSpeciesId[]).filter((id) => id !== "custom");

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
      <Flight />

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
