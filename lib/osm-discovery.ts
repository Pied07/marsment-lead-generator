import { isSupabaseStorageConfigured, readStoredValue, writeStoredValue } from "./supabase-store";
import type { DiscoverySearchResult } from "./types";

interface OverpassElement {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements?: OverpassElement[];
}

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://ovp.dresel.systems/api-as/interpreter",
];

const CATEGORY_FILTERS: Record<string, string[]> = {
  "Coaching Institutes": [
    'nwr(area.searchArea)["amenity"~"^(school|college|university|kindergarten)$"];',
    'nwr(area.searchArea)["office"="educational_institution"];',
    'nwr(area.searchArea)["building"~"^(school|college|university)$"];',
  ],
  "Clinics & Healthcare": [
    'nwr(area.searchArea)["amenity"~"^(clinic|hospital|doctors|dentist)$"];',
    'nwr(area.searchArea)["healthcare"~"^(clinic|hospital|doctor|dentist)$"];',
  ],
  "Restaurants & Cafes": [
    'nwr(area.searchArea)["amenity"~"^(restaurant|cafe|fast_food|food_court)$"];',
  ],
  "Gyms & Fitness": [
    'nwr(area.searchArea)["leisure"~"^(fitness_centre|sports_centre)$"];',
    'nwr(area.searchArea)["sport"="fitness"];',
  ],
  "Salons & Beauty": [
    'nwr(area.searchArea)["shop"~"^(hairdresser|beauty|cosmetics)$"];',
  ],
  "Real Estate & Agencies": [
    'nwr(area.searchArea)["office"~"^(estate_agent|property_management)$"];',
  ],
  "Hotels & Hospitality": [
    'nwr(area.searchArea)["tourism"~"^(hotel|guest_house|motel|hostel|resort)$"];',
  ],
  "Local Retail & Stores": ['nwr(area.searchArea)["shop"];'],
};

const memoryCache = new Map<string, { expiresAt: number; results: DiscoverySearchResult[] }>();

function escapeOverpassString(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, "\\\"");
}

function buildQuery(city: string, category: string, resultLimit: number): string {
  const cityPattern = city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const safeCity = escapeOverpassString(cityPattern);
  const filters = CATEGORY_FILTERS[category] || [];
  if (!filters.length) throw new Error(`OpenStreetMap discovery does not support the category “${category}”.`);

  return `[out:json][timeout:25];
rel["boundary"="administrative"]["name"~"^${safeCity}$",i]["admin_level"~"^(6|8)$"]->.city;
map_to_area.city->.searchArea;
(
${filters.join("\n")}
);
out center tags ${Math.min(Math.max(resultLimit, 1), 50)};`;
}

function firstTag(tags: Record<string, string>, ...keys: string[]): string | null {
  for (const key of keys) {
    const value = tags[key]?.trim();
    if (value) return value;
  }
  return null;
}

function toWebsite(value: string | null): string | null {
  if (!value) return null;
  const clean = value.trim().replace(/[.,;]+$/, "");
  if (/^https?:\/\//i.test(clean)) return clean;
  if (/^(mailto:|tel:|javascript:)/i.test(clean)) return null;
  return `https://${clean}`;
}

function toResult(element: OverpassElement, category: string, city: string): DiscoverySearchResult | null {
  const tags = element.tags || {};
  const name = firstTag(tags, "name", "name:en", "brand");
  if (!name) return null;

  const address = firstTag(tags, "addr:full") || [
    firstTag(tags, "addr:housenumber"),
    firstTag(tags, "addr:street"),
    firstTag(tags, "addr:suburb", "addr:neighbourhood"),
    firstTag(tags, "addr:city") || city,
    firstTag(tags, "addr:postcode"),
    firstTag(tags, "addr:state"),
  ].filter(Boolean).join(", ");

  const lat = element.lat ?? element.center?.lat;
  const lon = element.lon ?? element.center?.lon;
  return {
    osmId: `osm-${element.type}-${element.id}`,
    name,
    category,
    city,
    address: address || "Address not listed in OpenStreetMap",
    phone: firstTag(tags, "phone", "contact:phone", "mobile", "contact:mobile"),
    email: firstTag(tags, "email", "contact:email"),
    website: toWebsite(firstTag(tags, "website", "contact:website", "url")),
    ...(typeof lat === "number" ? { lat } : {}),
    ...(typeof lon === "number" ? { lon } : {}),
  };
}

async function queryOverpass(endpoint: string, query: string): Promise<OverpassResponse> {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
      Accept: "application/json",
      "User-Agent": "MarsMentLeadGenerator/1.0 (OpenStreetMap business discovery)",
    },
    body: new URLSearchParams({ data: query }),
    signal: AbortSignal.timeout(30000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`${endpoint} returned HTTP ${response.status}`);
  return (await response.json()) as OverpassResponse;
}

export async function discoverFromOpenStreetMap(params: {
  city: string;
  category: string;
  limit: number;
}): Promise<DiscoverySearchResult[]> {
  const { city, category, limit } = params;
  const cacheKey = `osm-v1:${city.trim().toLowerCase()}:${category.toLowerCase()}:${limit}`;
  const now = Date.now();
  const cached = memoryCache.get(cacheKey);
  if (cached && cached.expiresAt > now) return cached.results;

  if (isSupabaseStorageConfigured()) {
    try {
      const shared = await readStoredValue<{ expiresAt: number; results: DiscoverySearchResult[] }>(cacheKey);
      if (shared && shared.expiresAt > now) {
        memoryCache.set(cacheKey, shared);
        return shared.results;
      }
    } catch {
      // Continue with the public OSM instances if the optional cache is unavailable.
    }
  }

  const query = buildQuery(city, category, Math.min(limit * 2, 50));
  const failures: string[] = [];
  let response: OverpassResponse | null = null;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      response = await queryOverpass(endpoint, query);
      break;
    } catch (error) {
      failures.push(error instanceof Error ? error.message : "request failed");
    }
  }
  if (!response) {
    throw new Error(`OpenStreetMap search is temporarily unavailable. ${failures.join(" | ")}`);
  }

  const seen = new Set<string>();
  const results = (response.elements || [])
    .map((element) => toResult(element, category, city.trim()))
    .filter((result): result is DiscoverySearchResult => {
      if (!result) return false;
      const key = result.osmId || result.name.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, Math.min(limit * 2, 50));

  const cacheEntry = { results, expiresAt: Date.now() + 30 * 60 * 1000 };
  memoryCache.set(cacheKey, cacheEntry);
  if (isSupabaseStorageConfigured()) {
    try {
      await writeStoredValue(cacheKey, cacheEntry);
    } catch {
      // Results remain usable when the optional shared cache is unavailable.
    }
  }
  return results;
}
