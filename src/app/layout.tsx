import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import { SiteFooter, SiteHeader } from "@/components/organisms/SiteHeader";
import { OG_IMAGE, OG_URL, SITE_URL } from "@/lib/site";
import { themeScript } from "@/lib/theme-script";
import { SeasonalEffects } from "@/components/atoms/SeasonalEffects";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Laurel — where champions are crowned",
  description: "Create and run brackets for any game or sport.",
  // Link-preview image, drawn by the image worker (og-worker/).
  openGraph: {
    siteName: "Laurel",
    type: "website",
    images: [{ url: `${OG_URL}/site.png`, ...OG_IMAGE, alt: "Laurel: free tournament brackets for any game or sport" }],
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafa" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The inline script sets data-theme on <html> before React hydrates, hence suppressHydrationWarning.
    <html lang="en" className={`${inter.variable} ${fraunces.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-screen flex-col bg-canvas font-sans text-ink antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-on-ink"
        >
          Skip to content
        </a>
        <SeasonalEffects />
        <SiteHeader />
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 outline-none sm:py-10">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
