import * as cheerio from "cheerio";

interface SearchCandidate {
  title: string;
  url: string;
  snippet: string;
}

const DIRECTORY_HOSTS = [
  "facebook.com", "instagram.com", "linkedin.com", "youtube.com",
  "justdial.com", "sulekha.com", "shiksha.com", "careers360.com",
  "schoolmykids.com", "mappls.com", "google.com", "bing.com",
  "duckduckgo.com", "search.yahoo.com", "r.search.yahoo.com",
  "search.brave.com", "wikipedia.org", "wikidata.org",
];

function normalizeName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function unwrapSearchUrl(href: string, baseUrl: string): string | null {
  try {
    const parsed = new URL(href, baseUrl);
    let target = parsed.searchParams.get("uddg") || "";
    if (!target && parsed.hostname.endsWith("bing.com")) {
      const wrapped = parsed.searchParams.get("u") || "";
      if (wrapped.startsWith("a1")) {
        target = Buffer.from(wrapped.slice(2), "base64url").toString("utf8");
      }
    }
    if (!target && parsed.hostname.endsWith("yahoo.com")) {
      const yahooTarget = parsed.pathname.match(/\/RU=(.*?)\/RK=/);
      if (yahooTarget?.[1]) target = decodeURIComponent(yahooTarget[1]);
    }
    if (!target) target = parsed.toString();
    const result = new URL(target);
    if (!/^https?:$/.test(result.protocol)) return null;
    if (DIRECTORY_HOSTS.some((host) =>
      result.hostname === host || result.hostname.endsWith(`.${host}`)
    )) return null;
    return result.toString();
  } catch {
    return null;
  }
}

function titleMatchesBusiness(title: string, businessName: string): boolean {
  const titleText = normalizeName(title);
  const businessText = normalizeName(businessName);
  if (businessText.length < 4) return false;
  if (titleText.includes(businessText)) return true;

  const generic = new Set([
    "the", "and", "of", "school", "schools", "institute", "institutes",
    "college", "academy", "india", "official", "website", "public",
  ]);
  const words = businessText.split(" ").filter((word) => word.length > 2 && !generic.has(word));
  if (words.length === 1) return words[0].length >= 4 && titleText.includes(words[0]);
  if (!words.length) return false;
  const matched = words.filter((word) => titleText.includes(word)).length;
  return matched / words.length >= 0.6;
}

function domainMatchScore(candidate: SearchCandidate, businessName: string): number {
  const words = normalizeName(businessName).split(" ").filter((word) =>
    word.length > 3 && !["school", "schools", "institute", "institutes", "college", "academy"].includes(word)
  );
  const hostname = new URL(candidate.url).hostname.toLowerCase();
  return words.reduce((score, word) => score + (hostname.includes(word) ? 4 : 0), 0);
}

function extractGenericSearchLinks(
  $: cheerio.CheerioAPI,
  baseUrl: string,
  businessName: string
): SearchCandidate[] {
  const found: SearchCandidate[] = [];
  $("a[href]").each((_, element) => {
    const link = $(element);
    const title = (link.text() || link.attr("aria-label") || link.attr("title") || "")
      .replace(/\s+/g, " ")
      .trim();
    const url = unwrapSearchUrl(link.attr("href") || "", baseUrl);
    if (title.length < 4 || !url || !titleMatchesBusiness(title, businessName)) return;
    found.push({ title, url, snippet: "" });
  });
  return found;
}

async function searchDuckDuckGo(query: string, businessName?: string): Promise<SearchCandidate[]> {
  const baseUrl = "https://html.duckduckgo.com";
  const response = await fetch(`${baseUrl}/html/?q=${encodeURIComponent(query)}`, {
    signal: AbortSignal.timeout(6500),
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; MarsMentLeadFinder/1.0)",
      Accept: "text/html",
    },
  });
  if (!response.ok) return [];
  const $ = cheerio.load(await response.text());
  const found: SearchCandidate[] = [];
  $(".result").each((_, element) => {
    const link = $(element).find("a.result__a").first();
    const title = link.text().trim();
    const url = unwrapSearchUrl(link.attr("href") || "", baseUrl);
    if (!url || (businessName && !titleMatchesBusiness(title, businessName))) return;
    found.push({ title, url, snippet: $(element).find(".result__snippet").text().trim() });
  });
  return found.length
    ? found
    : businessName
      ? extractGenericSearchLinks($, baseUrl, businessName)
      : extractAllExternalLinks($, baseUrl);
}

async function searchBing(query: string, businessName?: string): Promise<SearchCandidate[]> {
  const baseUrl = "https://www.bing.com";
  const response = await fetch(`${baseUrl}/search?q=${encodeURIComponent(query)}&count=10`, {
    signal: AbortSignal.timeout(6500),
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36",
      Accept: "text/html",
    },
  });
  if (!response.ok) return [];
  const $ = cheerio.load(await response.text());
  const found: SearchCandidate[] = [];
  $("li.b_algo").each((_, element) => {
    const link = $(element).find("h2 a").first();
    const title = link.text().trim();
    const url = unwrapSearchUrl(link.attr("href") || "", baseUrl);
    if (!url || (businessName && !titleMatchesBusiness(title, businessName))) return;
    found.push({ title, url, snippet: $(element).find(".b_caption p").text().trim() });
  });
  return found.length
    ? found
    : businessName
      ? extractGenericSearchLinks($, baseUrl, businessName)
      : extractAllExternalLinks($, baseUrl);
}

async function searchYahoo(query: string, businessName?: string): Promise<SearchCandidate[]> {
  const baseUrl = "https://search.yahoo.com";
  const response = await fetch(`${baseUrl}/search?p=${encodeURIComponent(query)}`, {
    signal: AbortSignal.timeout(6500),
    headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36", Accept: "text/html" },
  });
  if (!response.ok) return [];
  const $ = cheerio.load(await response.text());
  const found: SearchCandidate[] = [];
  $(".algo h3 a, h3 a").each((_, element) => {
    const link = $(element);
    const title = link.text().trim();
    const url = unwrapSearchUrl(link.attr("href") || "", baseUrl);
    if (!url || (businessName && !titleMatchesBusiness(title, businessName))) return;
    found.push({ title, url, snippet: link.closest(".algo").text().trim() });
  });
  return found.length
    ? found
    : businessName
      ? extractGenericSearchLinks($, baseUrl, businessName)
      : extractAllExternalLinks($, baseUrl);
}

async function searchBrave(query: string, businessName?: string): Promise<SearchCandidate[]> {
  const baseUrl = "https://search.brave.com";
  const response = await fetch(`${baseUrl}/search?q=${encodeURIComponent(query)}`, {
    signal: AbortSignal.timeout(6500),
    headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36", Accept: "text/html" },
  });
  if (!response.ok) return [];
  const $ = cheerio.load(await response.text());
  const found: SearchCandidate[] = [];
  $("a.result-header, .snippet-title a, .snippet a[href]").each((_, element) => {
    const link = $(element);
    const title = link.text().trim();
    const url = unwrapSearchUrl(link.attr("href") || "", baseUrl);
    if (!url || (businessName && !titleMatchesBusiness(title, businessName))) return;
    found.push({ title, url, snippet: link.closest(".snippet").text().trim() });
  });
  return found.length
    ? found
    : businessName
      ? extractGenericSearchLinks($, baseUrl, businessName)
      : extractAllExternalLinks($, baseUrl);
}

function extractAllExternalLinks($: cheerio.CheerioAPI, baseUrl: string): SearchCandidate[] {
  const found: SearchCandidate[] = [];
  $("a[href]").each((_, element) => {
    const link = $(element);
    const title = (link.text() || link.attr("aria-label") || link.attr("title") || "")
      .replace(/\s+/g, " ").trim();
    const url = unwrapSearchUrl(link.attr("href") || "", baseUrl);
    if (!url || title.length < 8) return;
    found.push({ title, url, snippet: "" });
  });
  return found;
}

const CATEGORY_SEARCHES: Record<string, { query: string; terms: string[] }> = {
  "Coaching Institutes": { query: "schools colleges coaching institutes", terms: ["school", "college", "institute", "academy", "vidyalaya", "polytechnic", "nursing", "coaching", "education"] },
  "Clinics & Healthcare": { query: "clinics hospitals doctors", terms: ["clinic", "hospital", "healthcare", "medical", "doctor", "dentist"] },
  "Restaurants & Cafes": { query: "restaurants cafes", terms: ["restaurant", "cafe", "food", "dining"] },
  "Gyms & Fitness": { query: "gyms fitness centers", terms: ["gym", "fitness", "sports", "training"] },
  "Salons & Beauty": { query: "salons beauty parlours", terms: ["salon", "beauty", "hair", "spa"] },
  "Real Estate & Agencies": { query: "real estate agencies", terms: ["real estate", "property", "estate", "realtor"] },
  "Hotels & Hospitality": { query: "hotels guest houses", terms: ["hotel", "resort", "guest house", "hospitality"] },
  "Local Retail & Stores": { query: "local shops retail stores", terms: ["store", "shop", "retail", "market"] },
};

/** Scrapes public search-result HTML for nearby business websites without a data API. */
export async function scrapeNearbyBusinesses(
  city: string,
  category: string,
  limit: number
): Promise<SearchCandidate[]> {
  const search = CATEGORY_SEARCHES[category] || { query: category, terms: [category] };
  const query = `${search.query} in ${city} India`;
  const providers = [searchDuckDuckGo(query), searchBing(query), searchYahoo(query), searchBrave(query)];
  const responses = await Promise.allSettled(providers);
  const candidates = responses.flatMap((response) =>
    response.status === "fulfilled" ? response.value : []
  );
  const seen = new Set<string>();
  const keywords = search.terms.map((term) => term.toLowerCase());
  const results: SearchCandidate[] = [];

  for (const candidate of candidates) {
    const title = normalizeName(candidate.title);
    const snippet = normalizeName(candidate.snippet);
    const blob = `${title} ${snippet}`;
    if (!keywords.some((term) => blob.includes(term))) continue;
    const key = new URL(candidate.url).hostname + new URL(candidate.url).pathname;
    if (seen.has(key)) continue;
    seen.add(key);
    results.push(candidate);
    if (results.length >= Math.min(limit * 6, 150)) break;
  }
  if (!results.length) {
    throw new Error(
      `Public search pages returned no ${category.toLowerCase()} results for ${city}. Try another spelling or a nearby city.`
    );
  }
  return results;
}

/** Search public web results for the organization's own website. */
export async function findBusinessWebsite(
  businessName: string,
  city: string
): Promise<string | null> {
  const query = `"${businessName}" ${city} official website`;
  const responses = await Promise.allSettled([
    searchDuckDuckGo(query, businessName),
    searchBing(query, businessName),
    searchYahoo(query, businessName),
    searchBrave(query, businessName),
  ]);
  const candidates = responses.flatMap((response) =>
    response.status === "fulfilled" ? response.value : []
  );
  if (!candidates.length) return null;
  candidates.sort((a, b) => domainMatchScore(b, businessName) - domainMatchScore(a, businessName));
  return candidates[0].url;
}

export const findBusinessWebsiteDetails = findBusinessWebsite;
