import type { Metadata, Viewport } from "next";
import { Inter, Nunito } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const nunito = Nunito({ subsets: ["latin"], variable: "--font-nunito" });

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#D6EEFF" };

export const metadata: Metadata = {
  metadataBase: new URL("https://kipway.fr"),
  title: "Kipway · Tous les hôtels sur votre route",
  openGraph: { siteName: "Kipway", locale: "fr_FR", type: "website" },
  twitter: { card: "summary_large_image" },
  description: "Entrez votre départ et votre arrivée : Kipway calcule la route et affiche les hôtels autour de votre étape, avec le prix et le détour.",
  icons: {
    icon: [
      { url: "/favicon-kipway-v2.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-kipway-v2.png", sizes: "16x16", type: "image/png" },
    ],
    apple: "/favicon-kipway-v2.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${inter.variable} ${nunito.variable}`}>
      <body style={{ fontFamily: "var(--font-inter), sans-serif", background: "#F8F7F4" }}>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
