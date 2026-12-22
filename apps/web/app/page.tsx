"use client";

import { useRouter } from "next/navigation";
import SearchBar from "@/components/SearchBar";
import Logo from "@/components/Logo";
import TutorialRoute, { STEPS } from "@/components/home/TutorialRoute";

interface Place { name: string; lat: number; lng: number; }

export default function HomePage() {
  const router = useRouter();

  function handleSearch(origin: Place, destination: Place, departureDate: string) {
    const params = new URLSearchParams({
      fromName: origin.name, fromLat: String(origin.lat), fromLng: String(origin.lng),
      toName: destination.name, toLat: String(destination.lat), toLng: String(destination.lng),
      date: departureDate,
    });
    router.push(`/search?${params.toString()}`);
  }

  return (
    <div style={{ minHeight: "100dvh", overflowX: "clip", background: "#D6EEFF", fontFamily: "var(--font-inter,'Inter'),sans-serif" }}>

      {/* ── HEADER ── */}
      <header className="kw-home-header" style={{
        position: "sticky", top: 0, zIndex: 50,
        background: "rgba(214,238,255,0.88)",
        backdropFilter: "blur(12px)",
        WebkitBackdropFilter: "blur(12px)",
        padding: "0 clamp(24px,6vw,80px)", height: "112px",
        display: "flex", alignItems: "center", justifyContent: "space-between",
      }}>
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: "3px", background: "linear-gradient(90deg, #2EC4A5, #72D6BE, #2D4A70)" }} />
        <a href="/" aria-label="Kipway, accueil" style={{ display: "flex", alignItems: "center", textDecoration: "none" }}>
          <Logo size={64} />
        </a>
      </header>

      <div className="kw-hero" id="comment-ca-marche" style={{ position: "relative" }}>
        <div className="kw-hero-art"><TutorialRoute hideHeader /></div>

        <div className="kw-hero-text" style={{
          position: "absolute",
          top: "calc(11.25vw + 220px)",
          left: 0, right: 0,
          zIndex: 10,
          display: "flex", flexDirection: "column", alignItems: "center",
          textAlign: "center",
          padding: "0 clamp(24px,6vw,80px)",
          pointerEvents: "none",
        }}>
          <h1 style={{
            fontFamily: "var(--font-nunito,'Nunito'),sans-serif",
            fontWeight: 900,
            fontSize: "clamp(34px, 4.5vw, 64px)",
            color: "#1B2D4B",
            lineHeight: 1.08,
            letterSpacing: "-0.03em",
            marginBottom: "16px",
            pointerEvents: "none",
          }}>
            Tous les hôtels{" "}
            <span style={{ color: "#2EC4A5" }}>sur votre route</span>
          </h1>
          <p style={{
            fontSize: "clamp(15px, 1.4vw, 18px)",
            color: "#2D4A70",
            maxWidth: "500px",
            lineHeight: 1.65,
            marginBottom: "28px",
            pointerEvents: "none",
          }}>
            Entrez un départ et une arrivée. La route s&apos;affiche, les hôtels avec.
          </p>
          <div style={{ width: "100%", maxWidth: "860px", pointerEvents: "all" }}>
            <SearchBar onSearch={handleSearch} loading={false} />
          </div>
        </div>

        {/* Petits écrans : les étapes de l'illustration y seraient illisibles */}
        <ol className="kw-steps">
          {STEPS.map((step) => (
            <li key={step.number}>
              <span style={{ background: step.color }}>{Number(step.number)}</span>
              <div>
                <strong>{step.title}</strong>
                <p>{step.desc}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div style={{ height: "80px", background: "linear-gradient(to bottom, #A7E7D6, #2EC4A5)" }} />

      {/* ── CTA FINAL ── */}
      <section id="cta" style={{
        background: "#2EC4A5",
        padding: "60px clamp(24px,6vw,80px) 80px",
        textAlign: "center",
      }}>
        <h2 style={{
          fontFamily: "var(--font-nunito,'Nunito'),sans-serif",
          fontWeight: 900, fontSize: "clamp(28px,3vw,48px)",
          color: "#fff", marginBottom: "12px", letterSpacing: "-0.02em",
        }}>
          Prêt pour votre prochain road trip ?
        </h2>
        <p style={{ fontSize: "16px", color: "#fff", marginBottom: "40px" }}>
          Entrez votre itinéraire ci-dessous. C&apos;est tout.
        </p>
        <div style={{ maxWidth: "820px", margin: "0 auto" }}>
          <SearchBar onSearch={handleSearch} loading={false} />
        </div>
      </section>

      <div style={{ height: "80px", background: "linear-gradient(to bottom, #2EC4A5, #F8F7F4)" }} />

      {/* ── FOOTER ── */}
      <footer style={{ background: "#F8F7F4", fontFamily: "var(--font-inter,'Inter'),sans-serif" }}>
        <div style={{ maxWidth: "1100px", margin: "0 auto", padding: "56px clamp(24px,6vw,80px) 0" }}>
          <div className="kw-pro-card" style={{
            background: "#fff", borderRadius: "24px",
            border: "1px solid rgba(0,0,0,0.07)",
            boxShadow: "0 4px 32px rgba(0,0,0,0.06)",
            display: "flex", alignItems: "center",
            padding: "48px 56px", gap: "48px", overflow: "hidden", position: "relative",
          }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: "12px", fontWeight: 700, color: "#2EC4A5", letterSpacing: "1px", textTransform: "uppercase", marginBottom: "10px" }}>
                Vous gérez un hébergement ?
              </div>
              <h3 style={{
                fontFamily: "var(--font-nunito,'Nunito'),sans-serif",
                fontWeight: 900, fontSize: "clamp(22px,2.5vw,32px)",
                color: "#1B2D4B", marginBottom: "12px", lineHeight: 1.15, letterSpacing: "-0.02em",
              }}>
                Référencez votre établissement sur Kipway
              </h3>
              <p style={{ fontSize: "14px", color: "#6B7280", lineHeight: 1.7, marginBottom: "28px", maxWidth: "460px" }}>
                Hôtel, auberge, chambre d&apos;hôtes, gîte : rejoignez Kipway et soyez visible auprès des voyageurs road trip.
              </p>
              <a href="mailto:contact@kipway.fr" style={{
                display: "inline-flex", alignItems: "center", gap: "8px",
                padding: "13px 24px", borderRadius: "50px",
                background: "#1B2D4B", color: "#fff",
                fontSize: "14px", fontWeight: 700, textDecoration: "none",
                fontFamily: "var(--font-nunito,'Nunito'),sans-serif",
              }}>
                Nous contacter ↗
              </a>
            </div>
            <div className="kw-pro-art" style={{ flexShrink: 0, width: "220px", height: "180px", position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div style={{ position: "absolute", width: "180px", height: "180px", borderRadius: "50%", border: "1px dashed rgba(46,196,165,0.2)" }} />
              <div style={{ position: "absolute", width: "110px", height: "110px", borderRadius: "50%", border: "1px dashed rgba(46,196,165,0.15)" }} />
              <div style={{ width: "48px", height: "48px", borderRadius: "50%", background: "linear-gradient(135deg,#2EC4A5,#72D6BE)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "20px", boxShadow: "0 8px 24px rgba(46,196,165,0.35)", zIndex: 1 }}>📍</div>
              {[{ icon: "🏨", x: "50%", y: "6%" }, { icon: "🛖", x: "84%", y: "38%" }, { icon: "🏡", x: "70%", y: "80%" }, { icon: "🏕️", x: "14%", y: "72%" }, { icon: "🏩", x: "8%", y: "28%" }].map((item, i) => (
                <div key={i} style={{ position: "absolute", left: item.x, top: item.y, transform: "translate(-50%,-50%)", width: "40px", height: "40px", borderRadius: "50%", background: "#fff", border: "1.5px solid rgba(46,196,165,0.2)", boxShadow: "0 2px 12px rgba(0,0,0,0.08)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "16px" }}>
                  {item.icon}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div style={{ maxWidth: "1100px", margin: "0 auto", padding: "48px clamp(24px,6vw,80px) 32px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "clamp(24px,5vw,60px)", alignItems: "start" }}>
          <div>
            <p style={{ fontSize: "13px", color: "#6B7280", lineHeight: 1.7, marginBottom: "16px", maxWidth: "220px" }}>Tous les hôtels sur votre route, avec le prix et le détour.</p>
            <Logo size={36} />
          </div>
          <div>
            <div style={{ fontSize: "11px", fontWeight: 700, color: "#6B7280", letterSpacing: "1px", textTransform: "uppercase", marginBottom: "14px" }}>Produit</div>
            <nav style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              {[{ label: "Accueil", href: "/" }, { label: "Comment ça marche", href: "#comment-ca-marche" }, { label: "Référencer mon hébergement ↗", href: "mailto:contact@kipway.fr" }].map(l => (
                <a key={l.label} href={l.href} style={{ fontSize: "14px", color: "#4B5563", textDecoration: "none", padding: "4px 0" }}>{l.label}</a>
              ))}
            </nav>
          </div>
          <div>
            <div style={{ fontSize: "11px", fontWeight: 700, color: "#6B7280", letterSpacing: "1px", textTransform: "uppercase", marginBottom: "14px" }}>Légal</div>
            <nav style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              {[{ label: "Mentions légales", href: "/mentions-legales" }, { label: "Confidentialité", href: "/confidentialite" }].map(l => (
                <a key={l.href} href={l.href} style={{ fontSize: "14px", color: "#4B5563", textDecoration: "none", padding: "4px 0" }}>{l.label}</a>
              ))}
            </nav>
          </div>
        </div>

        <div style={{ borderTop: "1px solid rgba(0,0,0,0.07)", padding: "16px clamp(24px,6vw,80px)", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
          <span style={{ fontSize: "12px", color: "#6B7280" }}>© {new Date().getFullYear()} Kipway · Tous droits réservés</span>
          <span style={{ fontSize: "12px", color: "#6B7280" }}>Données cartographiques © OpenStreetMap contributors</span>
        </div>
      </footer>

    </div>
  );
}
