import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { Bricolage_Grotesque } from "next/font/google";
import { I18nProvider } from "@/components/i18n-provider";
import { LOCALE_COOKIE, parseLocale } from "@/lib/i18n";
import { themeInitScript } from "@/lib/theme";
import "./globals.css";

// Display face for headings and key numbers; body text keeps the system UI font.
const display = Bricolage_Grotesque({ subsets: ["latin", "latin-ext"], variable: "--font-display", display: "swap" });

export const metadata: Metadata = {
  title: "X_Farm | Panou virtual de cultivare",
  description: "Monitorizează plante virtuale și condiții de creștere simulate cu X_Farm.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Romanian by default; a saved choice from the language button is kept in a cookie.
  const locale = parseLocale((await cookies()).get(LOCALE_COOKIE)?.value);
  // The proxy issues a per-request nonce; the theme script needs it to pass the Content-Security-Policy.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang={locale} className={display.variable} suppressHydrationWarning>
      <head><script nonce={nonce} dangerouslySetInnerHTML={{ __html: themeInitScript }} /></head>
      <body><I18nProvider initialLocale={locale}>{children}</I18nProvider></body>
    </html>
  );
}
