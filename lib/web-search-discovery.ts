import * as cheerio from "cheerio";
import type { DiscoverySearchResult } from "./types";
import { isCategorySearchPageTitle } from "./search-result-filter";

interface Candidate {
  title: string;
  location?: string;
  url: string | null;
  mapsUrl?: string;
  snippet: string;
  phone: string | null;
  email: string | null;
  address: string | null;
}

interface SearchState {
  blockedUntil: Map<string, number>;
  nextRequestAt: Map<string, number>;
}

const globalSearchState = globalThis as typeof globalThis & {
  __marsmentWebSearchState?: SearchState;
};
const previousSearchState = globalSearchState.__marsmentWebSearchState;
const state: SearchState =
  previousSearchState?.blockedUntil instanceof Map &&
  previousSearchState?.nextRequestAt instanceof Map
    ? previousSearchState
    : (globalSearchState.__marsmentWebSearchState = {
        blockedUntil: new Map<string, number>(),
        nextRequestAt: new Map<string, number>(),
      });

const BLOCKED_HOSTS = [
  "facebook.com", "instagram.com", "linkedin.com", "youtube.com", "x.com",
  "justdial.com", "sulekha.com", "shiksha.com", "careers360.com",
  "schoolmykids.com", "mappls.com", "wikipedia.org", "wikidata.org",
  "google.com", "google.co.in", "bing.com", "duckduckgo.com",
  "search.yahoo.com", "search.brave.com",
];
const QUERY_SCOPED_LOCATION_MARKER = "__query_scoped_location__";

const CATEGORY_SEARCHES: Record<string, { query: string; terms: string[] }> = {
  "Coaching Institutes": {
    query: "coaching institutes",
    terms: ["school", "college", "institute", "institution", "academy", "vidyalaya", "polytechnic", "nursing", "coaching", "university", "management", "education", "training"],
  },
  "Clinics & Healthcare": { query: "clinics hospitals doctors", terms: ["clinic", "hospital", "healthcare", "medical", "doctor", "dentist"] },
  "Restaurants & Cafes": { query: "restaurants cafes", terms: ["restaurant", "cafe", "food", "dining"] },
  "Gyms & Fitness": { query: "gyms fitness centers", terms: ["gym", "fitness", "sports", "training"] },
  "Salons & Beauty": { query: "salons beauty parlours", terms: ["salon", "beauty", "hair", "spa"] },
  "Real Estate & Agencies": { query: "real estate agencies", terms: ["real estate", "property", "estate", "realtor"] },
  "Hotels & Hospitality": { query: "hotels guest houses", terms: ["hotel", "resort", "guest house", "hospitality"] },
  "Local Retail & Stores": { query: "local shops retail stores", terms: ["store", "shop", "retail", "market"] },
};

const SEARCH_PAGES = [
  { name: "Google", base: "https://www.google.com", url: (q: string, page: number) => `https://www.google.com/search?hl=en&gl=in&num=30&start=${page * 30}&q=${encodeURIComponent(q)}`, parse: parseGoogle },
  { name: "Bing", base: "https://www.bing.com", url: (q: string, page: number) => `https://www.bing.com/search?q=${encodeURIComponent(q)}&count=30&first=${page * 30 + 1}`, parse: parseBing },
  { name: "DuckDuckGo", base: "https://html.duckduckgo.com", url: (q: string, page: number) => `https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}&s=${page * 30}`, parse: parseDuckDuckGo },
  { name: "Brave Search", base: "https://search.brave.com", url: (q: string, page: number) => `https://search.brave.com/search?q=${encodeURIComponent(q)}&offset=${page}`, parse: parseBrave },
  { name: "Yahoo", base: "https://search.yahoo.com", url: (q: string, page: number) => `https://search.yahoo.com/search?p=${encodeURIComponent(q)}&b=${page * 30 + 1}`, parse: parseYahoo },
];

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function unwrapUrl(href: string, base: string): string | null {
  try {
    const parsed = new URL(href, base);
    let target = parsed.searchParams.get("uddg") || "";
    if (!target && /(^|\.)google\.(com|co\.in)$/.test(parsed.hostname)) {
      target = parsed.searchParams.get("q") || parsed.searchParams.get("url") || "";
    }
    if (!target && parsed.hostname.endsWith("bing.com")) {
      const value = parsed.searchParams.get("u") || "";
      if (value.startsWith("a1")) target = Buffer.from(value.slice(2), "base64url").toString("utf8");
    }
    if (!target && parsed.hostname.endsWith("yahoo.com")) {
      const match = parsed.pathname.match(/\/RU=(.*?)\/RK=/);
      if (match?.[1]) target = decodeURIComponent(match[1]);
    }
    const result = new URL(target || parsed.toString());
    if (!/^https?:$/.test(result.protocol)) return null;
    if (BLOCKED_HOSTS.some((host) => result.hostname === host || result.hostname.endsWith(`.${host}`))) return null;
    return result.toString();
  } catch {
    return null;
  }
}

function cleanTitle(title: string): string {
  return title
    .replace(/\s+/g, " ")
    .split(/\s[|–—]\s|\s-\s|:/)[0]
    .replace(/\s+(official website|contact|admissions|reviews)$/i, "")
    .trim();
}

function isLocalBusiness(title: string, snippet: string, city: string, terms: string[]): boolean {
  const name = normalize(cleanTitle(title));
  const content = normalize(`${title} ${snippet}`);
  const cityName = normalize(city);
  // Search phrases and category landing pages are not individual businesses.
  // These were previously being shown as leads (e.g. "Top Coaching Institutes in Durgapur").
  if (isCategorySearchPageTitle(cleanTitle(title))) return false;
  if (/^(?:contact|about|home|admissions|courses|fees|reviews)\b/i.test(cleanTitle(title))) return false;
  if (name.length < 4) return false;
  const requireLocationMention = !terms.includes(QUERY_SCOPED_LOCATION_MARKER);
  // City searches need an explicit city mention. State/country queries are
  // already scoped by the search phrase, but their snippets often omit it.
  if (requireLocationMention && (!cityName || !content.includes(cityName))) return false;
  return terms
    .filter((term) => term !== QUERY_SCOPED_LOCATION_MARKER)
    .some((term) => content.includes(normalize(term)));
}

function detailsFromSnippet(snippet: string, city: string) {
  const email = snippet.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)?.[0] ?? null;
  const phone = snippet.match(/(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}/)?.[0] ?? null;
  const cityPattern = city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = snippet.match(new RegExp(`[^.!?]{0,100}${cityPattern}[^.!?]{0,100}`, "i"))?.[0]?.trim();
  const address = match && /\b(address|road|rd\.?|street|avenue|lane|sector|pin|west bengal|near)\b|\b\d{6}\b/i.test(match)
    ? match
    : null;
  return { email, phone, address };
}

function candidate(title: string, href: string, snippet: string, base: string, city: string, terms: string[]): Candidate | null {
  const clean = cleanTitle(title);
  const url = unwrapUrl(href, base);
  const text = snippet.replace(/\s+/g, " ").trim().slice(0, 1200);
  if (!clean || !isLocalBusiness(clean, text, city, terms)) return null;
  // Organic links must point to a real external page. A Maps place card may
  // have no website, but its Maps URL is added separately by parseGoogle.
  if (!url && !/\/maps\/place\//i.test(href)) return null;
  return { title: clean, url, snippet: text, ...detailsFromSnippet(text, city) };
}

function parseGoogle(html: string, city: string, terms: string[]): Candidate[] {
  const $ = cheerio.load(html);
  const found: Candidate[] = [];
  $("h3").each((_, heading) => {
    const link = $(heading).closest("a[href]");
    if (!link.length) return;
    const card = link.closest(".MjjYud, .tF2Cxc, .g");
    const item = candidate($(heading).text(), link.attr("href") || "", card.text() || link.parent().parent().text(), "https://www.google.com", city, terms);
    if (item) found.push(item);
  });
  $('a[href*="/maps/place/"]').each((_, element) => {
    const link = $(element);
    const card = link.closest(".VkpGBb, .rllt__details, [data-cid]");
    const item = candidate(link.attr("aria-label") || link.text(), link.attr("href") || "", card.text() || link.parent().parent().text(), "https://www.google.com", city, terms);
    if (!item) return;
    let website: string | null = null;
    card.find("a[href]").each((__, child) => {
      if (website) return;
      const linkEl = $(child);
      if (!/website|visit site|official site/i.test(`${linkEl.text()} ${linkEl.attr("aria-label") || ""}`)) return;
      website = unwrapUrl(linkEl.attr("href") || "", "https://www.google.com");
    });
    found.push({
      ...item,
      url: website,
      mapsUrl: new URL(link.attr("href") || "/maps", "https://www.google.com").toString(),
    });
  });
  return found;
}

function parseBing(html: string, city: string, terms: string[]): Candidate[] {
  const $ = cheerio.load(html);
  const found: Candidate[] = [];
  $("li.b_algo").each((_, element) => {
    const card = $(element);
    const link = card.find("h2 a").first();
    const item = candidate(link.text(), link.attr("href") || "", card.find(".b_caption").text() || card.text(), "https://www.bing.com", city, terms);
    if (item) found.push(item);
  });
  return found;
}

function parseDuckDuckGo(html: string, city: string, terms: string[]): Candidate[] {
  const $ = cheerio.load(html);
  const found: Candidate[] = [];
  $(".result").each((_, element) => {
    const card = $(element);
    const link = card.find("a.result__a").first();
    const item = candidate(link.text(), link.attr("href") || "", card.find(".result__snippet").text(), "https://html.duckduckgo.com", city, terms);
    if (item) found.push(item);
  });
  return found;
}

function parseBrave(html: string, city: string, terms: string[]): Candidate[] {
  const $ = cheerio.load(html);
  const found: Candidate[] = [];
  $("a.result-header, .snippet-title a").each((_, element) => {
    const link = $(element);
    const card = link.closest(".snippet, .result");
    const item = candidate(link.text(), link.attr("href") || "", card.text(), "https://search.brave.com", city, terms);
    if (item) found.push(item);
  });
  return found;
}

function parseYahoo(html: string, city: string, terms: string[]): Candidate[] {
  const $ = cheerio.load(html);
  const found: Candidate[] = [];
  $(".algo h3 a, h3 a").each((_, element) => {
    const link = $(element);
    const item = candidate(link.text(), link.attr("href") || "", link.closest(".algo").text(), "https://search.yahoo.com", city, terms);
    if (item) found.push(item);
  });
  return found;
}

async function searchPage(engine: typeof SEARCH_PAGES[number], query: string, page: number, city: string, terms: string[]): Promise<Candidate[]> {
  const now = Date.now();
  if ((state.blockedUntil.get(engine.name) || 0) > now) return [];
  const slot = Math.max(now, state.nextRequestAt.get(engine.name) || 0);
  state.nextRequestAt.set(engine.name, slot + 1200);
  if (slot > now) await new Promise((resolve) => setTimeout(resolve, slot - now));

  const response = await fetch(engine.url(query, page), {
    signal: AbortSignal.timeout(8000),
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/142 Safari/537.36",
      "Accept-Language": "en-IN,en;q=0.9",
      Accept: "text/html,application/xhtml+xml",
    },
    cache: "no-store",
  });
  if (response.status === 429) {
    const seconds = Number(response.headers.get("retry-after")) || 15 * 60;
    state.blockedUntil.set(engine.name, Date.now() + Math.min(Math.max(seconds, 60), 60 * 60) * 1000);
    throw new Error(`${engine.name} rate-limited this search.`);
  }
  if (response.status === 403 || response.status >= 500) {
    const cooldownMs = response.status === 403 ? 10 * 60 * 1000 : 2 * 60 * 1000;
    state.blockedUntil.set(engine.name, Date.now() + cooldownMs);
    throw new Error(`${engine.name} temporarily unavailable (HTTP ${response.status}).`);
  }
  if (!response.ok) throw new Error(`${engine.name} returned HTTP ${response.status}.`);
  const html = await response.text();
  if (/unusual traffic|recaptcha|before you continue|consent\.google\.com/i.test(html)) {
    state.blockedUntil.set(engine.name, Date.now() + 10 * 60 * 1000);
    throw new Error(`${engine.name} requires consent or is blocking automated page access.`);
  }
  return engine.parse(html, city, terms);
}

export async function discoverFromPublicSearch(params: {
  city: string;
  state?: string;
  country?: string;
  scope?: "city" | "state" | "country" | "cascade";
  category: string;
  limit: number;
  excludeNames?: string[];
}): Promise<DiscoverySearchResult[]> {
  const city = params.city.trim();
  const stateName = params.state?.trim() || "West Bengal";
  const country = params.country?.trim() || "India";
  const categorySearch = CATEGORY_SEARCHES[params.category] || { query: params.category, terms: [params.category] };
  const limit = Math.min(Math.max(params.limit, 1), 1000);
  const excluded = new Set((params.excludeNames || []).map(normalize));
  const errors = new Map<string, string>();
  const candidates: Candidate[] = [];
  const maxPagesPerEngine = 10;
  const allSearchLevels = [
    { location: city, query: `${categorySearch.query} ${city} ${stateName} ${country}`, requireLocationMention: true },
    { location: stateName, query: `${categorySearch.query} ${stateName} ${country}`, requireLocationMention: false },
    { location: country, query: `${categorySearch.query} ${country}`, requireLocationMention: false },
  ];
  const selectedScope = params.scope || "cascade";
  const searchLevels = (selectedScope === "cascade"
    ? allSearchLevels
    : [allSearchLevels[{ city: 0, state: 1, country: 2 }[selectedScope]]]
  ).filter((level, index, all) => all.findIndex((other) => normalize(other.location) === normalize(level.location)) === index);
  const enoughNewCandidates = () => {
    const unique = new Set(candidates
      .map((item) => normalize(cleanTitle(item.title)))
      .filter((name) => name && !excluded.has(name)));
    return unique.size >= limit * 2;
  };
  const searchLocation = searchLevels[0]?.location || city;

  const queryVariants = (base: string) => {
    if (normalize(params.category) !== normalize("Coaching Institutes")) return [base];
    return ["coaching institutes", "coaching centres", "coaching classes tutorials"]
      .map((terms) => `${terms} ${base.replace(/^coaching institutes\s*/i, "")}`);
  };

  // Expand in order: selected city, state, then country. Wider searches are
  // used only if the more specific location has not filled the requested cap.
  for (const level of searchLevels) {
    if (enoughNewCandidates()) break;
    for (const query of queryVariants(level.query)) {
      for (let page = 0; page < maxPagesPerEngine && !enoughNewCandidates(); page++) {
        const terms = level.requireLocationMention
          ? categorySearch.terms
          : [...categorySearch.terms, QUERY_SCOPED_LOCATION_MARKER];
        const pageResults = await Promise.allSettled(
          SEARCH_PAGES.map((engine) => searchPage(engine, query, page, level.location, terms)),
        );
        for (const [index, outcome] of pageResults.entries()) {
          if (outcome.status === "fulfilled") {
            candidates.push(...outcome.value.map((item) => ({ ...item, location: level.location })));
          } else {
            errors.set(
              SEARCH_PAGES[index].name,
              outcome.reason instanceof Error ? outcome.reason.message : `${SEARCH_PAGES[index].name} search failed`,
            );
          }
        }
      }
      if (enoughNewCandidates()) break;
    }
  }

  if (!candidates.length && errors.size === SEARCH_PAGES.length) {
    throw new Error(`Public search pages are temporarily unavailable: ${Array.from(errors.values()).join(" | ")}`);
  }

  const seen = new Set<string>();
  const results: DiscoverySearchResult[] = [];
  for (const item of candidates) {
    const businessName = cleanTitle(item.title);
    // Multiple unrelated local businesses can share a directory/domain, so
    // deduplicate by the business name rather than by website hostname.
    const dedupeKey = normalize(businessName);
    if (!businessName || excluded.has(dedupeKey) || seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    results.push({
      osmId: `web-${dedupeKey}`,
      name: businessName,
      category: params.category,
      city: item.location || city,
      address: item.address || "Address not listed in search results",
      phone: item.phone,
      email: item.email,
      website: item.url,
      mapsUrl: item.mapsUrl || `https://www.google.com/maps/search/${encodeURIComponent(`${businessName} ${city}`)}`,
    });
    if (results.length >= limit * 2) break;
  }

  if (!results.length) {
    if (excluded.size) {
      throw new Error(`No additional ${params.category.toLowerCase()} businesses were found in ${searchLocation}; the available search results were already in your leads.`);
    }
    throw new Error(`Search pages returned no matching ${params.category.toLowerCase()} businesses in ${searchLocation}.`);
  }

  return results;
}
