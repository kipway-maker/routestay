export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import SearchPageClient from "./SearchPageClient";

export const metadata: Metadata = { title: "Hôtels sur votre route · Kipway", robots: { index: false } };

export default function SearchPage() {
  return <SearchPageClient />;
}
