import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Newsreader, Public_Sans } from "next/font/google";
import * as Sentry from "@sentry/nextjs";
import { Footer } from "@/components/Footer";
import { Nav } from "@/components/Nav";
import { APP_NAME, APP_TAGLINE } from "@/lib/config";
import "./globals.css";

const newsreader = Newsreader({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-display", display: "swap" });
const publicSans = Public_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-sans", display: "swap" });
const ibmPlexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-mono", display: "swap" });

export const viewport: Viewport = {
  themeColor: "#0b5d63",
};

export function generateMetadata(): Metadata {
  return {
    title: { default: APP_NAME, template: '%s — ' + APP_NAME },
    description: APP_TAGLINE,
    other: { ...Sentry.getTraceData() },
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={newsreader.variable + " " + publicSans.variable + " " + ibmPlexMono.variable}>
      <body className="flex min-h-screen flex-col">
        <Nav />
        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pt-8 pb-4 sm:px-6">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
