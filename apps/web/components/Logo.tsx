export default function Logo({ size }: { size: number }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: size * 0.2 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-kipway-v4.png" alt="" style={{ height: size, width: "auto" }} />
      <span style={{ fontFamily: "var(--font-nunito,'Nunito'),sans-serif", fontWeight: 900, fontSize: size * 0.58, letterSpacing: "-0.02em", color: "#1B2D4B" }}>Kipway</span>
    </span>
  );
}
