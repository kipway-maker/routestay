import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const alt = "Kipway, tous les hôtels sur votre route";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Aperçu affiché quand le lien est partagé (WhatsApp, Messages, réseaux) */
export default async function Image() {
  const logo = await readFile(join(process.cwd(), "public/logo-kipway-v4.png"), "base64");
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "linear-gradient(180deg, #D6EEFF, #A7E7D6)", color: "#1B2D4B" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`data:image/png;base64,${logo}`} height={210} alt="" />
        <div style={{ display: "flex", fontSize: 104, marginTop: 16 }}>Kipway</div>
        <div style={{ display: "flex", fontSize: 46, color: "#2D4A70" }}>Tous les hôtels sur votre route</div>
      </div>
    ),
    size,
  );
}
