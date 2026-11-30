import { DISCOVERY_CATEGORIES } from "./categories";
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
  const results = await discoverFromPublicSearch({
    city,
    state: params.state,
    country: params.country,
    scope: params.scope,
    category: params.category,
    limit,
    excludeNames: params.excludeNames,
  });
  const state = params.state || "West Bengal";
  const country = params.country || "India";
  const resolvedLocation = params.scope === "state"
    ? `${state}, ${country}`
    : params.scope === "country"
      ? country
      : `${city}, ${state}, ${country}`;
  return { results, resolvedLocation };
}
