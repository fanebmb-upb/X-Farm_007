import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import localFont from "next/font/local";
import { I18nProvider } from "@/components/i18n-provider";
import { LOCALE_COOKIE, parseLocale } from "@/lib/i18n";
import { themeInitScript } from "@/lib/theme";
import "./globals.css";
import "./site.css";
import "./farm.css";

// Archivo (OFL) carries the whole site: its width axis gives the wide headlines and the quiet body text.
// Romanian ș and ț live in the second file. No generated fallback, so it is reached before a system font.
const archivo = localFont({ src: "./fonts/archivo-latin.woff2", variable: "--font-archivo", weight: "100 900", display: "swap", adjustFontFallback: false, declarations: [{ prop: "font-stretch", value: "62% 125%" }] });
const archivoExt = localFont({ src: "./fonts/archivo-latin-ext.woff2", variable: "--font-archivo-ext", weight: "100 900", display: "swap", adjustFontFallback: false, declarations: [{ prop: "font-stretch", value: "62% 125%" }] });

export const metadata: Metadata = {
  title: "X_Farm | Agricultură de precizie",
  description: "X_Farm urmărește solul, aerul, lumina și apa, explică simplu ce au nevoie plantele și automatizează îngrijirea lor.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Romanian by default; a saved choice from the language button is kept in a cookie.
  const locale = parseLocale((await cookies()).get(LOCALE_COOKIE)?.value);
  // The proxy issues a per-request nonce; the theme script needs it to pass the Content-Security-Policy.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang={locale} className={`${archivo.variable} ${archivoExt.variable}`} suppressHydrationWarning>
      <head><script nonce={nonce} dangerouslySetInnerHTML={{ __html: themeInitScript }} /></head>
      <body><I18nProvider initialLocale={locale}>{children}</I18nProvider></body>
    </html>
  );
}
