import type { DiscoverySearchResult } from "./types";

type OverpassElement = {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

const CATEGORY_FILTERS: Record<string, string[]> = {
  "Coaching Institutes": ['["amenity"~"^(school|college|university)$"]', '["office"="educational_institution"]', '["name"~"coaching|tutorial|academy|institute",i]'],
  "Clinics & Healthcare": ['["amenity"~"^(clinic|doctors|dentist|hospital)$"]', '["healthcare"]'],
  "Restaurants & Cafes": ['["amenity"~"^(restaurant|cafe|fast_food|food_court)$"]'],
  "Gyms & Fitness": ['["leisure"~"^(fitness_centre|sports_centre)$"]', '["sport"="fitness"]'],
  "Salons & Beauty": ['["shop"~"^(hairdresser|beauty|massage)$"]'],
  "Real Estate & Agencies": ['["office"="estate_agent"]'],
  "Hotels & Hospitality": ['["tourism"~"^(hotel|guest_house|hostel|motel|resort)$"]'],
  "Local Retail & Stores": ['["shop"]'],
};

function escapeOverpass(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, "\\\"");
}

export async function discoverFromOverpass(params: {
  city: string;
  state?: string;
  country?: string;
  scope?: "city" | "state" | "country" | "cascade";
  category: string;
  limit: number;
  excludeNames?: string[];
}): Promise<DiscoverySearchResult[]> {
  const location = params.scope === "state"
    ? params.state?.trim() || "West Bengal"
    : params.scope === "country"
      ? params.country?.trim() || "India"
      : params.city.trim();
  const areaName = escapeOverpass(location);
  const mappedCategory = Object.keys(CATEGORY_FILTERS).find(
    (name) => name.toLowerCase() === params.category.trim().toLowerCase(),
  );
  // For arbitrary user-entered queries, rely on web search instead of
  // returning every named OSM object as an unrelated category match.
  if (!mappedCategory) return [];
  const filters = CATEGORY_FILTERS[mappedCategory];
  const blocks = filters.map((filter) => `nwr(area.searchArea)${filter};`).join("");
  const query = `[out:json][timeout:40];area["name"="${areaName}"]->.searchArea;(${blocks});out center ${Math.min(params.limit * 2, 2000)};`;

  const response = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
      "User-Agent": "MarsMentLeadGenerator/1.0 (public business discovery)",
    },
    body: new URLSearchParams({ data: query }),
    signal: AbortSignal.timeout(50_000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`OpenStreetMap Overpass returned HTTP ${response.status}.`);
  const payload = await response.json() as { elements?: OverpassElement[] };
  const excluded = new Set((params.excludeNames || []).map((name) => name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()));
  const seen = new Set<string>();
  const elements = payload.elements || [];
  const results: DiscoverySearchResult[] = [];
  for (const element of elements) {
    const tags = element.tags || {};
    const name = tags.name?.trim();
    if (!name) continue;
    const key = name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (excluded.has(key) || seen.has(key)) continue;
    seen.add(key);
    const lat = element.lat ?? element.center?.lat;
    const lon = element.lon ?? element.center?.lon;
    const address = [tags["addr:housenumber"], tags["addr:street"], tags["addr:suburb"], tags["addr:city"] || location, tags["addr:postcode"]]
      .filter(Boolean).join(", ") || `${location} (OpenStreetMap)`;
    results.push({
      osmId: `osm-${element.type}-${element.id}`,
      name,
      category: params.category,
      city: tags["addr:city"] || location,
      address,
      phone: tags.phone || tags["contact:phone"] || null,
      email: tags.email || tags["contact:email"] || null,
      website: tags.website || tags["contact:website"] || null,
      mapsUrl: lat != null && lon != null
        ? `https://www.openstreetmap.org/${element.type}/${element.id}`
        : `https://www.google.com/maps/search/${encodeURIComponent(`${name} ${location}`)}`,
      ...(lat != null ? { lat } : {}),
      ...(lon != null ? { lon } : {}),
    });
    if (results.length >= Math.min(params.limit * 2, 2000)) break;
  }
  return results;
}
