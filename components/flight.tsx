"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { AmbientClip } from "@/components/ambient-clip";
import { GreenhouseDay } from "@/components/greenhouse-day";
import { useI18n } from "@/components/i18n-provider";
import { clips, type ClipId } from "@/lib/clips";
import { FLIGHT_SCENES, MOVE_SECONDS, moveStart, sceneAt } from "@/lib/flight";

type Shot = { id: string; picture: string; widths: number[]; focus: number; clip?: ClipId; title: string; lead?: string; detail?: string };

/** `focus` is where the subject stands, as a share of the picture's width; tall screens are centred on it. */
const shots: Shot[] = [
  { id: "hero", picture: "node-place", widths: [1280, 1920, 2560], focus: 0.795, clip: "hero", title: "Start" },
  { id: "soil", picture: "soil", widths: [1280, 2560], focus: 0.75, title: "Soil", lead: "Know when to water, and when to wait.", detail: "X_Farm follows moisture, temperature, pH and nutrients in the root zone, and warns you before the leaves show it." },
  { id: "water", picture: "water", widths: [1280, 2560], focus: 0.78, clip: "water", title: "Water", lead: "Every litre goes where it is needed.", detail: "Watering starts only when the soil asks for it. You always see how much water was used and how much is left in the tank." },
  { id: "air", picture: "air", widths: [1280, 2560], focus: 0.455, clip: "climate", title: "Air", lead: "The greenhouse cools itself.", detail: "You choose the highest temperature you accept. When it is passed, ventilation starts and X_Farm notes why." },
  { id: "light", picture: "light", widths: [1280, 2560], focus: 0.42, clip: "light", title: "Light", lead: "Grow lights cover what the sun misses.", detail: "During the day X_Farm compares the light with your target and switches the lamps on when there is not enough." },
];
const TALL = "(max-aspect-ratio: 2/3)";
const LAST = FLIGHT_SCENES.length - 1;

/** The scroll position picks a stop; between stops the camera flies there on its own, at full frame rate. */
export function Flight() {
  const { t } = useI18n();
  const section = useRef<HTMLElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const target = useRef(0);
  const at = useRef(0);
  const busy = useRef(false);
  const [scene, setScene] = useState(0);
  const [move, setMove] = useState<"none" | "film" | "cut">("none");
  const [seen, setSeen] = useState(1);

  const travel = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    while (at.current !== target.current) {
      const from = at.current;
      const far = Math.abs(target.current - from) > 1;
      const to = far ? target.current : from + Math.sign(target.current - from);
      setSeen((current) => Math.max(current, to + 1));
      const start = far || calm ? null : moveStart(from, to);
      const flown = start !== null && film.current ? await fly(film.current, start, () => setMove("film"), () => { at.current = to; setScene(to); }) : false;
      if (!flown) {
        setMove("cut");
        at.current = to;
        setScene(to);
        await wait(calm ? 250 : 620);
      }
      setMove("none");
      await wait(flown ? 120 : 0);
    }
    busy.current = false;
  }, []);

  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      const box = section.current?.getBoundingClientRect();
      if (!box) return;
      const next = sceneAt(-box.top / Math.max(1, box.height - window.innerHeight));
      if (next !== target.current) { target.current = next; void travel(); }
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(read); };
    queue();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("scroll", queue); window.removeEventListener("resize", queue); };
  }, [travel]);

  // The film is fetched after the first picture, so the page opens as fast as before.
  useEffect(() => {
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saveData || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const load = () => {
      const src = window.matchMedia(TALL).matches ? clips["flight-tall"] : clips.flight;
      if (film.current && src && !film.current.src) { film.current.src = src; film.current.load(); }
    };
    if (document.readyState === "complete") { const timer = window.setTimeout(load, 200); return () => window.clearTimeout(timer); }
    window.addEventListener("load", load, { once: true });
    return () => window.removeEventListener("load", load);
  }, []);

  function go(index: number) {
    const element = section.current;
    if (!element) return;
    const room = element.offsetHeight - window.innerHeight;
    window.scrollTo({ top: element.offsetTop + room * ((index + 0.5) / FLIGHT_SCENES.length), behavior: "instant" });
  }

  const still = (index: number) => move !== "film" && scene === index;
  return <section className="flight" ref={section} aria-label={t("A flight through the greenhouse")}>
    <div className="flight-stage" data-move={move} data-scene={FLIGHT_SCENES[scene]}>
      {shots.map((shot, index) => index <= seen && <div key={shot.id} className={`shot shot-${shot.id}`} data-on={scene === index} style={{ "--focus": shot.focus } as CSSProperties}>
        <div className="shot-frame">
          <img src={`/media/${shot.picture}-1280.webp`} srcSet={shot.widths.map((width) => `/media/${shot.picture}-${width}.webp ${width}w`).join(", ")} sizes="max(100vw, 178vh)" alt={index === 0 ? t("Concept image: the X_Farm Node sensor in a greenhouse bed") : ""} fetchPriority={index === 0 ? "high" : "low"} decoding={index === 0 ? "sync" : "async"} />
          {shot.clip && still(index) && <AmbientClip id={shot.clip} tall={TALL} />}
        </div>
      </div>)}
      <div className="shot shot-day" data-on={scene === LAST}><GreenhouseDay active={scene === LAST && move !== "film"} near={seen >= LAST - 1} /></div>
      <video ref={film} className="flight-film" muted playsInline preload="none" disablePictureInPicture aria-hidden="true" tabIndex={-1} />
      <div className="flight-shade" aria-hidden="true" />

      <div className="shot-copy hero-copy" data-on={still(0)} inert={scene !== 0}>
        <h1>{t("Precision agriculture, for everyone")}</h1>
        <p>{t("X_Farm watches the soil, air, light and water, explains in plain words what your plants need, and automates their care.")}</p>
        <div className="site-cta"><Link className="site-button" href="/farm">{t("Open my farm")}</Link><Link className="site-button site-button-ghost" href="/hardware">{t("See the devices")}</Link></div>
      </div>
      {shots.slice(1).map((shot, index) => <div key={shot.id} className="shot-copy" data-on={still(index + 1)}>
        <h2>{t(shot.title)}</h2><p className="shot-lead">{t(shot.lead ?? "")}</p><p>{t(shot.detail ?? "")}</p>
      </div>)}
      <nav className="flight-stops" aria-label={t("Stops")}>{[...shots.map((shot) => shot.title), "A day in the greenhouse"].map((title, index) => <button type="button" key={title} aria-label={t(title)} aria-current={scene === index ? "step" : undefined} onClick={() => go(index)} />)}</nav>
    </div>
  </section>;
}

const wait = (milliseconds: number) => new Promise<void>((done) => { window.setTimeout(done, milliseconds); });

/** Plays one move of the film. Resolves false, without showing anything, when the film is not ready in time. */
async function fly(film: HTMLVideoElement, start: number, onShow: () => void, onArrive: () => void) {
  const buffered = () => { for (let index = 0; index < film.buffered.length; index += 1) if (film.buffered.start(index) <= start + 0.05 && film.buffered.end(index) >= start + 0.5) return true; return false; };
  if (!film.src || film.readyState < 1 || film.error) return false;
  if (Math.abs(film.currentTime - start) > 0.04) {
    const landed = new Promise<boolean>((done) => { film.addEventListener("seeked", () => done(true), { once: true }); window.setTimeout(() => done(false), 450); });
    film.currentTime = start;
    if (!await landed) return false;
  }
  if (film.readyState < 3 && !buffered()) return false;
  try { await film.play(); } catch { return false; }
  onShow();
  const end = start + MOVE_SECONDS - 0.02;
  const limit = performance.now() + MOVE_SECONDS * 1000 + 1500;
  await new Promise<void>((done) => {
    let arrived = false;
    const watch = () => {
      if (!arrived && film.currentTime > end - 0.25) { arrived = true; onArrive(); }
      if (film.currentTime >= end || film.ended || performance.now() > limit) { film.pause(); if (!arrived) onArrive(); done(); return; }
      requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  });
  return true;
}
