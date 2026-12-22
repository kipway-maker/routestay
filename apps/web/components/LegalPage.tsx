import Link from "next/link";
import Logo from "@/components/Logo";

export default function LegalPage({ title, sections }: { title: string; sections: { title: string; body: React.ReactNode }[] }) {
  return (
    <div style={{ height: "100vh", overflowY: "auto", background: "#F8F7F4", color: "#1B2D4B" }}>
      <main style={{ maxWidth: "720px", margin: "0 auto", padding: "40px 24px 80px", lineHeight: 1.7, fontSize: "15px" }}>
        <Link href="/" aria-label="Retour à l'accueil" style={{ textDecoration: "none" }}><Logo size={44} /></Link>
        <h1 style={{ fontFamily: "var(--font-nunito,'Nunito'),sans-serif", fontWeight: 900, fontSize: "34px", lineHeight: 1.2, margin: "40px 0 8px" }}>{title}</h1>
        {sections.map((s) => (
          <section key={s.title}>
            <h2 style={{ fontFamily: "var(--font-nunito,'Nunito'),sans-serif", fontWeight: 800, fontSize: "19px", margin: "28px 0 6px" }}>{s.title}</h2>
            <div style={{ color: "#4B5563" }}>{s.body}</div>
          </section>
        ))}
      </main>
    </div>
  );
}
