import { DISCOVERY_CATEGORIES } from "./categories";
import { discoverFromOverpass } from "./overpass-discovery";
import { discoverFromPublicSearch } from "./web-search-discovery";

export { DISCOVERY_CATEGORIES };

export async function discoverBusinesses(params: {
  city: string;
  state?: string;
  country?: string;
  scope?: "city" | "state" | "country" | "cascade";
  category: string;
  limit?: number;
  excludeNames?: string[];
}) {
  const city = params.city.trim() || "Durgapur";
  const limit = Math.min(Math.max(Number(params.limit || 10), 1), 1000);
  const searchParams = {
    city,
    state: params.state,
    country: params.country,
    scope: params.scope,
    category: params.category,
    limit,
    excludeNames: params.excludeNames,
  };
  // OpenStreetMap supplies structured, location-scoped business records for
  // free. Public search pages remain a fallback and can add businesses OSM
  // contributors have not mapped.
  const [osm, web] = await Promise.allSettled([
    discoverFromOverpass(searchParams),
    discoverFromPublicSearch(searchParams),
  ]);
  // Prefer organic business pages so a broad OSM response cannot crowd them out.
  const results = [...(web.status === "fulfilled" ? web.value : []), ...(osm.status === "fulfilled" ? osm.value : [])];
  const unique = new Set<string>();
  const merged = results.filter((item) => {
    const key = item.name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (!key || unique.has(key)) return false;
    unique.add(key);
    return true;
  }).slice(0, limit * 2);
  if (!merged.length) {
    const failures = [
      ...(web.status === "rejected" ? [`Web search: ${web.reason instanceof Error ? web.reason.message : "unavailable"}`] : []),
      ...(osm.status === "rejected" ? [`OpenStreetMap: ${osm.reason instanceof Error ? osm.reason.message : "unavailable"}`] : []),
    ];
    throw new Error(`No matching businesses were found. ${failures.join("; ")}`.trim());
  }
  const state = params.state || "West Bengal";
  const country = params.country || "India";
  const resolvedLocation = params.scope === "state"
    ? `${state}, ${country}`
    : params.scope === "country"
      ? country
      : `${city}, ${state}, ${country}`;
  return { results: merged, resolvedLocation };
}
