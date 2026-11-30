import { DiscoverySearchResult } from "./types";

const CATEGORY_OSM_TAGS: Record<string, string[]> = {
  "Coaching Institutes": [
    '["amenity"="school"]',
    '["amenity"="college"]',
    '["amenity"="training"]',
    '["office"="educational_institution"]',
  ],
  "Clinics & Healthcare": [
    '["amenity"="clinic"]',
    '["amenity"="doctors"]',
    '["amenity"="dentist"]',
    '["amenity"="hospital"]',
  ],
  "Restaurants & Cafes": [
    '["amenity"="restaurant"]',
    '["amenity"="cafe"]',
    '["amenity"="fast_food"]',
  ],
  "Gyms & Fitness": [
    '["leisure"="fitness_centre"]',
    '["leisure"="sports_centre"]',
  ],
  "Salons & Beauty": ['["shop"="beauty"]', '["shop"="hairdresser"]'],
  "Real Estate & Agencies": [
    '["office"="estate_agent"]',
    '["office"="company"]',
  ],
  "Hotels & Hospitality": [
    '["tourism"="hotel"]',
    '["tourism"="guest_house"]',
  ],
  "Local Retail & Stores": [
    '["shop"="electronics"]',
    '["shop"="clothes"]',
    '["shop"="supermarket"]',
  ],
};

export const DISCOVERY_CATEGORIES = Object.keys(CATEGORY_OSM_TAGS);

interface NominatimResult {
  lat: string;
  lon: string;
  display_name: string;
  boundingbox?: [string, string, string, string];
}

interface OverpassElement {
  id: number;
  type: string;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

export async function discoverBusinessesOSM(params: {
  city: string;
  category: string;
  limit?: number;
}): Promise<{
  results: DiscoverySearchResult[];
  resolvedLocation: string;
}> {
  const { city, category, limit = 15 } = params;
  const cleanCity = city.trim() || "Durgapur";

  // 1. Geocode city via free OpenStreetMap Nominatim
  const geoUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
    cleanCity
  )}`;
  const geoRes = await fetch(geoUrl, {
    headers: {
      "User-Agent": "MarsMentLeadGenerator/1.0 (contact@marsment.local)",
    },
  });

  if (!geoRes.ok) {
    throw new Error(`Nominatim geocoding failed (${geoRes.status})`);
  }

  const geoData = (await geoRes.json()) as NominatimResult[];
  if (!geoData.length) {
    throw new Error(`Could not locate city "${cleanCity}" on OpenStreetMap.`);
  }

  const target = geoData[0];
  const lat = parseFloat(target.lat);
  const lon = parseFloat(target.lon);
  const radiusMeters = 9000;

  // 2. Build Overpass QL query for selected category
  const tagFilters = CATEGORY_OSM_TAGS[category] || [
    '["amenity"]',
    '["shop"]',
    '["office"]',
  ];

  const unionBlocks = tagFilters
    .map(
      (filter) =>
        `node${filter}(around:${radiusMeters},${lat},${lon});\n  way${filter}(around:${radiusMeters},${lat},${lon});`
    )
    .join("\n  ");

  const overpassQuery = `
[out:json][timeout:20];
(
  ${unionBlocks}
);
out center ${Math.min(limit * 2, 40)};
`;

  const overpassRes = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": "MarsMentLeadGenerator/1.0 (contact@marsment.local)",
    },
    body: `data=${encodeURIComponent(overpassQuery)}`,
  });

  if (!overpassRes.ok) {
    throw new Error(`Overpass API failed (${overpassRes.status})`);
  }

  const overpassJson = (await overpassRes.json()) as {
    elements?: OverpassElement[];
  };
  const elements = overpassJson.elements || [];

  const seenNames = new Set<string>();
  const results: DiscoverySearchResult[] = [];

  for (const el of elements) {
    const tags = el.tags || {};
    const name = tags.name || tags["name:en"];
    if (!name || seenNames.has(name.toLowerCase())) continue;
    seenNames.add(name.toLowerCase());

    const addressParts = [
      tags["addr:housenumber"],
      tags["addr:street"],
      tags["addr:suburb"],
      tags["addr:city"] || cleanCity,
    ].filter(Boolean);

    const website =
      tags.website || tags["contact:website"] || tags.url || null;
    const phone =
      tags.phone || tags["contact:phone"] || tags["contact:mobile"] || null;
    const email = tags.email || tags["contact:email"] || null;

    results.push({
      osmId: `${el.type}-${el.id}`,
      name,
      category,
      city: tags["addr:city"] || cleanCity,
      address: addressParts.join(", ") || `${cleanCity}, India`,
      phone,
      email,
      website,
      lat: el.lat ?? el.center?.lat ?? lat,
      lon: el.lon ?? el.center?.lon ?? lon,
    });

    if (results.length >= limit) break;
  }

  return {
    results,
    resolvedLocation: target.display_name,
  };
}
