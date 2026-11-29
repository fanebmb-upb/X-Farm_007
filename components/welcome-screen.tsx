"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/components/i18n-provider";

export const WELCOME_SESSION_KEY = "x-farm-welcomed";

/** Asks the dashboard to greet the user again, for example right after signing in. */
export function requestWelcome() {
  try {
    window.sessionStorage.removeItem(WELCOME_SESSION_KEY);
  } catch {
    // Without session storage the greeting simply shows on every visit.
  }
}

function shouldWelcome() {
  try {
    if (window.sessionStorage.getItem(WELCOME_SESSION_KEY)) return false;
    window.sessionStorage.setItem(WELCOME_SESSION_KEY, "1");
  } catch {
    // Fall through and greet.
  }
  return true;
}

function greetingFor(hour: number) {
  if (hour < 5) return "Good evening";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

type Phase = "hidden" | "in" | "out";

/**
 * Full-screen greeting shown once per browser session (and after each sign-in).
 * It leaves on its own after a moment, or straight away on click or a key press.
 */
export function WelcomeScreen({ plantCount, attentionCount, onDone }: { plantCount: number; attentionCount: number; onDone: () => void }) {
  const { t } = useI18n();
  const [phase, setPhase] = useState<Phase>("hidden");
  const [greeting, setGreeting] = useState("Good morning");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!shouldWelcome()) { onDone(); return; }
      setGreeting(greetingFor(new Date().getHours()));
      setPhase("in");
    }, 0);
    return () => window.clearTimeout(timer);
  }, [onDone]);

  useEffect(() => {
    if (phase === "hidden") return;
    if (phase === "out") {
      const timer = window.setTimeout(onDone, 650);
      return () => window.clearTimeout(timer);
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const leave = () => setPhase("out");
    const timer = window.setTimeout(leave, reduced ? 1400 : 2900);
    window.addEventListener("keydown", leave);
    return () => { window.clearTimeout(timer); window.removeEventListener("keydown", leave); };
  }, [phase, onDone]);

  if (phase === "hidden") return null;
  const status = plantCount === 0
    ? t("Your farm is ready for its first plant.")
    : attentionCount === 0
      ? plantCount === 1 ? t("Your plant is doing well.") : t("All {count} plants are doing well.", { count: plantCount })
      : attentionCount === 1 ? t("1 of your {total} plants needs a look today.", { total: plantCount }) : t("{count} of your {total} plants need a look today.", { count: attentionCount, total: plantCount });

  return <div className={`welcome-screen welcome-${phase}`} role="dialog" aria-modal="true" aria-labelledby="welcome-title" onClick={() => setPhase("out")}>
    <div className="welcome-content">
      <svg className="welcome-sprout" viewBox="0 0 64 64" aria-hidden="true">
        <path className="welcome-stem" d="M32 58V30" />
        <path className="welcome-leaf welcome-leaf-left" d="M32 34C18 34 12 25 12 14c12 0 20 6 20 20Z" />
        <path className="welcome-leaf welcome-leaf-right" d="M32 30c0-14 9-21 21-21 0 12-7 21-21 21Z" />
        <path className="welcome-ground" d="M14 58h36" />
      </svg>
      <p className="welcome-brand">X_Farm</p>
      <h1 id="welcome-title">{t(greeting)}</h1>
      <p className="welcome-status">{status}</p>
      <button type="button" className="welcome-enter" onClick={(event) => { event.stopPropagation(); setPhase("out"); }}>{t("Open my farm")}</button>
    </div>
  </div>;
}
