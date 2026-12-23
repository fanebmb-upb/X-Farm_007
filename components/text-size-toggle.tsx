"use client";

import { useSyncExternalStore } from "react";
import { useI18n } from "@/components/i18n-provider";
import { TEXT_SIZE_STORAGE_KEY } from "@/lib/text-size";

const CHANGE_EVENT = "x-farm-text-size-change";

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
}

/** Larger text and controls for the whole farm app, remembered on this device. */
export function TextSizeToggle() {
  const { t } = useI18n();
  const large = useSyncExternalStore(subscribe, () => document.documentElement.dataset.text === "large", () => false);

  function toggle() {
    document.documentElement.dataset.text = large ? "normal" : "large";
    try { window.localStorage.setItem(TEXT_SIZE_STORAGE_KEY, large ? "normal" : "large"); } catch { /* The choice still applies until the page reloads. */ }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }

  return <button type="button" className="theme-toggle" aria-pressed={large} onClick={toggle}><span aria-hidden="true">{large ? "A−" : "A+"}</span>{large ? t("Normal text") : t("Larger text")}</button>;
}
