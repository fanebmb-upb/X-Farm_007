"use client";

import Link from "next/link";
import { LanguageToggle, useI18n } from "@/components/i18n-provider";
import { Icon } from "@/components/ui/icon";

export function SiteHeader({ current }: { current: "home" | "hardware" }) {
  const { t } = useI18n();
  return <header className="site-header">
    <Link className="site-brand" href="/" aria-label={t("X Farm home")}><Icon name="sprout" size={24} /><span>X_Farm</span></Link>
    <nav className="site-nav" aria-label={t("Main navigation")}>
      <Link href="/#crops">{t("Crops")}</Link>
      <Link href="/hardware" aria-current={current === "hardware" ? "page" : undefined}>{t("Hardware")}</Link>
    </nav>
    <div className="site-actions"><LanguageToggle /><Link className="site-button site-button-small" href="/farm">{t("Open my farm")}</Link></div>
  </header>;
}

export function SiteFooter() {
  const { t } = useI18n();
  return <footer className="site-footer">
    <span className="site-brand"><Icon name="sprout" size={20} />X_Farm</span>
    <nav aria-label={t("Tools")}><Link href="/#crops">{t("Crops")}</Link><Link href="/hardware">{t("Hardware")}</Link><Link href="/farm">{t("Open my farm")}</Link></nav>
    <p>{t("Student project. Sensor readings and actions are simulated; the hardware is a concept design.")}</p>
  </footer>;
}
