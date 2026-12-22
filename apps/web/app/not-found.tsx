import type { Metadata } from "next";
import Link from "next/link";
import Logo from "@/components/Logo";

export const metadata: Metadata = { title: "Page introuvable · Kipway" };

export default function NotFound() {
  return (
    <main style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "16px", padding: "24px", textAlign: "center", background: "#D6EEFF", color: "#1B2D4B" }}>
      <Logo size={52} />
      <h1 style={{ fontFamily: "var(--font-nunito), sans-serif", fontWeight: 900, fontSize: "30px", marginTop: "12px" }}>Cette route ne mène nulle part</h1>
      <p style={{ color: "#2D4A70" }}>La page demandée n&apos;existe pas ou plus.</p>
      <Link href="/" style={{ marginTop: "8px", padding: "14px 26px", borderRadius: "50px", background: "#1B2D4B", color: "#fff", fontWeight: 700, textDecoration: "none" }}>Revenir à l&apos;accueil</Link>
    </main>
  );
}
