import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, Literata } from "next/font/google";
import * as Sentry from "@sentry/nextjs";
import { Footer } from "@/components/Footer";
import { Nav } from "@/components/Nav";
import { APP_NAME, APP_TAGLINE } from "@/lib/config";
import "./globals.css";

const literata = Literata({ subsets: ["latin"], variable: "--font-display", display: "swap", axes: ["opsz"] });
const plexSans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-sans", display: "swap" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-mono", display: "swap" });

export const viewport: Viewport = {
  themeColor: "#0c3f44",
};

export function generateMetadata(): Metadata {
  return {
    title: { default: APP_NAME, template: "%s, " + APP_NAME },
    description: APP_TAGLINE,
    other: { ...Sentry.getTraceData() },
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={literata.variable + " " + plexSans.variable + " " + plexMono.variable}>
      <body className="flex min-h-screen flex-col">
        <a href="#main" className="skip-link">Skip to content</a>
        <Nav />
        <main id="main" className="mx-auto w-full max-w-[1240px] flex-1 px-4 pt-6 pb-6 sm:px-6 sm:pt-8">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
