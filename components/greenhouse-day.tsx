"use client";

import { useState } from "react";
import { Greenhouse } from "@/components/greenhouse";
import { useI18n } from "@/components/i18n-provider";
import { Icon, type IconName } from "@/components/ui/icon";
import { initialPlants, type SensorMetricId } from "@/lib/mock-data";
import { generateReadingsAt } from "@/lib/simulation";

const measured: Array<{ metric: SensorMetricId; label: string; unit: string; icon: IconName }> = [
  { metric: "air-temperature", label: "Air temperature", unit: "°C", icon: "thermometer" },
  { metric: "humidity", label: "Humidity", unit: "%", icon: "droplet" },
  { metric: "light", label: "Sunlight", unit: "µmol/m²/s", icon: "sun" },
  { metric: "co2", label: "Carbon dioxide", unit: "ppm", icon: "cloud" },
];

function readingsAt(hour: number) {
  const time = new Date(Date.UTC(2026, 5, 21, Math.floor(hour))).toISOString();
  return generateReadingsAt(time, initialPlants, { soilMoisture: 48, reservoir: 80 });
}

/** The last stop of the flight: the same greenhouse at any hour, with its lamps. */
export function GreenhouseDay({ active, near }: { active: boolean; near: boolean }) {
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

  return <div className="day" role="group" aria-labelledby="day-title" data-on={active} inert={!active}>
    {near && <Greenhouse hour={hour} lamps={lamps} sizes="max(100vw, 178vh)" eager />}
    <div className="day-head"><h2 id="day-title">{t("A day in the greenhouse")}</h2><p>{t("Move the hour and watch the light and the conditions change.")}</p></div>
    <div className="day-panel">
      <div className="day-controls">
        <label><span>{t("Hour")}</span><input type="range" min="0" max="23.9" step="0.1" value={hour} aria-valuetext={clock} onChange={(event) => setHour(Number(event.target.value))} /><output>{clock}</output></label>
        <button type="button" className="day-lamps" aria-pressed={lamps} onClick={() => setLamps((current) => !current)}><Icon name="sun" size={20} />{lamps ? t("Grow lights on") : t("Grow lights off")}</button>
      </div>
      <dl aria-label={t("Simulated readings")}>{measured.map((item) => <div key={item.metric}><dt><Icon name={item.icon} size={16} />{t(item.label)}</dt><dd>{read(item.metric)} <small>{item.unit}</small></dd></div>)}</dl>
      <p className="day-note">{t("Values are simulated.")}</p>
    </div>
  </div>;
}
