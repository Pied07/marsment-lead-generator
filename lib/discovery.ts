import { DISCOVERY_CATEGORIES } from "./categories";
import { discoverFromOpenStreetMap } from "./osm-discovery";

export { DISCOVERY_CATEGORIES };

export async function discoverBusinesses(params: {
  city: string;
  category: string;
  limit?: number;
}) {
  const city = params.city.trim() || "Durgapur";
  const limit = Math.min(Math.max(Number(params.limit || 10), 1), 25);
  const results = await discoverFromOpenStreetMap({
    city,
    category: params.category,
    limit,
  });

  if (!results.length) {
    throw new Error(
      `OpenStreetMap has no mapped ${params.category.toLowerCase()} businesses for ${city}. Try a nearby area or another category.`
    );
  }

  return { results, resolvedLocation: `${city}, India` };
}
