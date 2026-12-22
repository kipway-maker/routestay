import type { NextConfig } from "next";

// Fix: the Claude Code preview environment injects a partial localStorage object
// into the Node.js global scope (via --localstorage-file flag) that has no methods.
// This causes Next.js SSR to crash. Patch it before anything else runs.
if (typeof globalThis.localStorage !== "undefined" && typeof (globalThis.localStorage as Storage).getItem !== "function") {
  // Replace the broken stub with a no-op implementation
  (globalThis as unknown as Record<string, unknown>).localStorage = {
    getItem: () => null,
    setItem: () => undefined,
    removeItem: () => undefined,
    clear: () => undefined,
    key: () => null,
    length: 0,
  };
}

const nextConfig: NextConfig = {
  transpilePackages: ["@routestay/ui", "@routestay/core"],
  poweredByHeader: false,
  headers: async () => [{
    source: "/:path*",
    headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ],
  }],
  // Maquettes d'essai : non accessibles en ligne
  redirects: async () =>
    process.env.NODE_ENV === "production"
      ? ["flat", "glass", "realiste"].map((n) => ({ source: `/index-${n}`, destination: "/", permanent: false }))
      : [],
};

export default nextConfig;
