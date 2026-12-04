import type { Metadata } from "next";
import { IBM_Plex_Mono, Inter, JetBrains_Mono, Newsreader } from "next/font/google";
import { BackendNotice } from "@/components/BackendNotice";
import { SiteHeader } from "@/components/SiteHeader";
import { themeBootScript } from "@/lib/themes";
import { Providers } from "./providers";
import "./globals.css";

// Fonts are downloaded at build time and self-hosted by next/font.
const newsreader = Newsreader({ variable: "--font-newsreader", subsets: ["latin"] });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const plexMono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "600"] });
// Display face of the editor themes (Darcula, Dracula, ...)
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "DotAim",
  description: "Practice quizzes with instant review and progress tracking.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // data-theme is set by the boot script before React hydrates, hence suppressHydrationWarning
    // Font variables sit on <html> because the theme tokens that use them (--font-display) are defined there
    <html
      lang="en"
      suppressHydrationWarning
      className={`${newsreader.variable} ${inter.variable} ${plexMono.variable} ${jetbrains.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body className="min-h-screen antialiased">
        <Providers>
          <SiteHeader />
          <BackendNotice />
          <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{children}</main>
        </Providers>
      </body>
    </html>
  );
}
