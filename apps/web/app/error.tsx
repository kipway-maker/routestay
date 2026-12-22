"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "16px", padding: "24px", textAlign: "center", background: "#D6EEFF", color: "#1B2D4B" }}>
      <h1 style={{ fontFamily: "var(--font-nunito), sans-serif", fontWeight: 900, fontSize: "28px" }}>Une erreur est survenue</h1>
      <p style={{ color: "#2D4A70" }}>Réessayez, ou revenez à l&apos;accueil.</p>
      <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "center" }}>
        <button onClick={reset} style={{ padding: "14px 26px", borderRadius: "50px", border: "none", background: "#1B2D4B", color: "#fff", font: "inherit", fontWeight: 700, cursor: "pointer" }}>Réessayer</button>
        {/* Rechargement complet voulu, après un plantage */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" style={{ padding: "14px 26px", borderRadius: "50px", background: "#fff", color: "#1B2D4B", fontWeight: 700, textDecoration: "none" }}>Accueil</a>
      </div>
    </main>
  );
}
