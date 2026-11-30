import { DISCOVERY_CATEGORIES } from "./categories";
import { scrapeNearbyBusinesses } from "./business-enrichment";
import type { DiscoverySearchResult } from "./types";

export { DISCOVERY_CATEGORIES };

function businessNameFromTitle(title: string, city: string): string {
  const firstPart = title.split(/[|:]/)[0].trim();
  let name = firstPart;
  for (const marker of [" in ", " near ", " at "]) {
    const index = firstPart.toLowerCase().indexOf(`${marker}${city.toLowerCase()}`);
    if (index > 0) {
      name = firstPart.slice(0, index);
      break;
    }
  }
  return name.replace(/\s+/g, " ").trim();
}

export async function discoverBusinesses(params: {
  city: string;
  category: string;
  limit?: number;
}): Promise<{
  results: DiscoverySearchResult[];
  resolvedLocation: string;
}> {
  const { city, category, limit = 10 } = params;
  const cleanCity = city.trim() || "Durgapur";
  const candidates = await scrapeNearbyBusinesses(cleanCity, category, limit);
  const results: DiscoverySearchResult[] = [];
  const seenNames = new Set<string>();

  for (const candidate of candidates) {
    const name = businessNameFromTitle(candidate.title, cleanCity);
    const key = name.toLowerCase();
    if (name.length < 3 || seenNames.has(key)) continue;
    seenNames.add(key);

    const url = new URL(candidate.url);
    results.push({
      osmId: `web-${url.hostname}${url.pathname}`,
      name,
      category,
      city: cleanCity,
      address: `${cleanCity}, India`,
      phone: null,
      email: null,
      website: candidate.url,
    });
    if (results.length >= Math.min(limit * 6, 150)) break;
  }

  return { results, resolvedLocation: `${cleanCity}, India` };
}
