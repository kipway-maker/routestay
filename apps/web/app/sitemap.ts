import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/mentions-legales", "/confidentialite"].map((p) => ({ url: `https://kipway.fr${p}` }));
}
