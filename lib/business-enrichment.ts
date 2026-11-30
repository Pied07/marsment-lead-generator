import * as cheerio from "cheerio";

interface SearchCandidate {
  title: string;
  url: string | null;
  mapsUrl?: string;
  snippet: string;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
}

const DIRECTORY_HOSTS = [
  "facebook.com", "instagram.com", "linkedin.com", "youtube.com", "google.co.in",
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
    if (!target && /(^|\.)google\.(com|co\.in)$/.test(parsed.hostname)) {
      target = parsed.searchParams.get("q") || parsed.searchParams.get("url") || "";
    }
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
    const hostname = candidate.url ? new URL(candidate.url).hostname.toLowerCase() : "";
  return words.reduce((score, word) => score + (hostname.includes(word) ? 4 : 0), 0);
}

function extractContactDetails(text: string, city: string) {
  const email = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)?.[0] ?? null;
  const phone = text.match(/(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}/)?.[0] ?? null;
  const escapedCity = city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const addressMatch = text.match(new RegExp(`[^.!?]{0,120}${escapedCity}[^.!?]{0,120}`, "i"));
  const addressLine = addressMatch?.[0]?.trim();
  const looksLikeAddress = Boolean(
    addressLine &&
      /\b(address|road|rd\.?|street|st\.?|avenue|lane|sector|pin|west bengal|near)\b|\b\d{6}\b/i.test(addressLine)
  );
  return { email, phone, address: looksLikeAddress ? addressLine! : null };
}

function cleanResultName(title: string): string {
  return title
    .split(/\s[|–—]\s|\s-\s|:/)[0]
    .replace(/\s+(official website|contact|admissions|reviews)$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isLikelyBusinessResult(title: string, snippet: string, city: string): boolean {
  const name = normalizeName(cleanResultName(title));
  const allText = normalizeName(`${title} ${snippet}`);
  const genericPages = [
    "top colleges", "best colleges", "colleges in india", "schools in india",
    "top schools", "best schools", "list of", "ranking", "rankings",
    "course admission", "college admission", "directory", "businesses near me",
    "best coaching institutes", "top coaching institutes", "coaching institutes near me",
  ];
  if (genericPages.some((phrase) => name.includes(phrase))) return false;
  if (name.split(" ").length < 2 || name.length < 5) return false;
  const genericWords = new Set([
    "the", "and", "for", "of", "in", "india", "durgapur", "school", "schools",
    "college", "colleges", "institute", "institutes", "academy", "education",
    "public", "best", "top", "official", "website", "near", "list", "ranking",
  ]);
  const hasDistinctiveName = name.split(" ").some((word) => word.length > 2 && !genericWords.has(word));
  const startsWithLocalEntity =
    name.startsWith(normalizeName(city) + " ") &&
    /\b(school|college|institute|academy|university|coaching|training)\b/.test(name);
  if (!hasDistinctiveName && !startsWithLocalEntity) return false;
  // The query itself is location-scoped. Google does not always repeat the
  // locality in each organic snippet, so don't discard otherwise named
  // businesses solely because its snippet omits the city.
  return Boolean(allText) && Boolean(city.trim());
}

function parseGoogleResults(html: string, city: string, baseUrl: string): SearchCandidate[] {
  const $ = cheerio.load(html);
  const found: SearchCandidate[] = [];
  $("h3").each((_, heading) => {
    const title = $(heading).text().replace(/\s+/g, " ").trim();
    let link = $(heading).closest("a[href]");
    if (!link.length) link = $(heading).parent().find("a[href]").first();
    const target = unwrapSearchUrl(link.attr("href") || "", baseUrl);
    if (!target) return;

    const container = link.closest(".MjjYud, .tF2Cxc, .g, [data-hveid]");
    let containerText = container.text();
    if (!containerText || !normalizeName(containerText).includes(normalizeName(city))) {
      for (const parent of $(heading).parents().toArray()) {
        const text = $(parent).text().replace(/\s+/g, " ").trim();
        if (text.length > 60 && text.length < 1600 && normalizeName(text).includes(normalizeName(city))) {
          containerText = text;
          break;
        }
      }
    }
    const snippet = (containerText || link.parent().parent().text())
      .replace(/\s+/g, " ").trim().slice(0, 1200);
    if (!isLikelyBusinessResult(title, snippet, city)) return;
    const contacts = extractContactDetails(snippet, city);
    found.push({ title, url: target, snippet, ...contacts });
  });

  // Google basic/mobile HTML uses styled spans for titles instead of h3 tags.
  $(".BNeawe.vvjwJb, .LC20lb, .DKV0Md").each((_, titleElement) => {
    const title = $(titleElement).text().replace(/\s+/g, " ").trim();
    const link = $(titleElement).closest("a[href]");
    const target = unwrapSearchUrl(link.attr("href") || "", baseUrl);
    if (!title || !target) return;
    const container = link.parent().parent();
    const snippet = container.text().replace(/\s+/g, " ").trim().slice(0, 1200);
    if (!isLikelyBusinessResult(title, snippet, city)) return;
    found.push({ title, url: target, snippet, ...extractContactDetails(snippet, city) });
  });

  // Google Search's local pack links straight to Maps places instead of the
  // business website. Keep those real business cards, including businesses
  // that do not publish a website.
  $('a[href*="/maps/place/"]').each((_, element) => {
    const link = $(element);
    const href = link.attr("href") || "";
    let mapsUrl: string;
    try {
      mapsUrl = new URL(href, baseUrl).toString();
    } catch {
      return;
    }
    const title = (link.attr("aria-label") || link.text()).replace(/\s+/g, " ").trim();
    if (!title) return;
    let card = link.closest(".VkpGBb, .rllt__details, [data-cid]");
    if (!card.length) {
      for (const parent of link.parents().toArray()) {
        const text = $(parent).text().replace(/\s+/g, " ").trim();
        if (text.length > 40 && text.length < 700 && normalizeName(text).includes(normalizeName(city))) {
          card = $(parent);
          break;
        }
      }
    }
    const snippet = (card.length ? card.text() : link.parent().parent().text())
      .replace(/\s+/g, " ").trim().slice(0, 1200);
    if (!isLikelyBusinessResult(title, snippet, city)) return;

    let website: string | null = null;
    card.find("a[href]").each((__, child) => {
      if (website) return;
      const childLink = $(child);
      const label = `${childLink.text()} ${childLink.attr("aria-label") || ""}`.toLowerCase();
      if (!/website|visit site|official site/.test(label)) return;
      website = unwrapSearchUrl(childLink.attr("href") || "", baseUrl);
    });
    found.push({
      title,
      url: website,
      mapsUrl,
      snippet,
      ...extractContactDetails(snippet, city),
    });
  });

  // The legacy Google local-results HTML uses cards that don't always expose
  // a Maps place URL. Read the rendered card itself and keep its public fields.
  $(".VkpGBb, .rllt__details, [data-cid], [role='article']").each((_, element) => {
    const card = $(element);
    const titleNode = card.find(".qBF1Pd, .dbg0pd, [role='heading'], .OSrXXb").first();
    const mapLink = card.find('a[href*="/maps"]').first();
    const title = (titleNode.text() || mapLink.attr("aria-label") || mapLink.text())
      .replace(/\s+/g, " ").trim();
    const snippet = card.text().replace(/\s+/g, " ").trim().slice(0, 1200);
    if (!title || !isLikelyBusinessResult(title, snippet, city)) return;

    let website: string | null = null;
    card.find("a[href]").each((__, child) => {
      if (website) return;
      const childLink = $(child);
      const label = `${childLink.text()} ${childLink.attr("aria-label") || ""}`.toLowerCase();
      if (!/website|visit site|official site/.test(label)) return;
      website = unwrapSearchUrl(childLink.attr("href") || "", baseUrl);
    });
    let mapsUrl: string | undefined;
    const mapHref = mapLink.attr("href");
    if (mapHref) {
      try {
        mapsUrl = new URL(mapHref, baseUrl).toString();
      } catch {
        mapsUrl = undefined;
      }
    }
    found.push({
      title,
      url: website,
      mapsUrl,
      snippet,
      ...extractContactDetails(snippet, city),
    });
  });

  // Last-resort support for Google markup where result headings are rendered
  // as plain anchors. Only accept named, non-directory external links; never
  // turn Google navigation or generic rankings into a business lead.
  if (!found.length) {
    $("a[href]").each((_, element) => {
      const link = $(element);
      const title = (link.text() || link.attr("aria-label") || "")
        .replace(/\s+/g, " ").trim();
      const target = unwrapSearchUrl(link.attr("href") || "", baseUrl);
      if (!target || title.length < 5) return;
      const snippet = link.parent().parent().text().replace(/\s+/g, " ").trim().slice(0, 1000);
      if (!isLikelyBusinessResult(title, snippet, city)) return;
      found.push({ title, url: target, snippet, ...extractContactDetails(snippet, city) });
    });
  }

  const seen = new Set<string>();
  return found.filter((item) => {
    const key = item.url
      ? new URL(item.url).hostname + new URL(item.url).pathname.replace(/\/$/, "")
      : normalizeName(cleanResultName(item.title));
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).sort((a, b) => {
    const cityText = normalizeName(city);
    const aLocal = normalizeName(`${a.title} ${a.snippet}`).includes(cityText) ? 1 : 0;
    const bLocal = normalizeName(`${b.title} ${b.snippet}`).includes(cityText) ? 1 : 0;
    return bLocal - aLocal;
  });
}

async function searchGoogle(
  query: string,
  city: string,
  start = 0,
  localResults = false
): Promise<SearchCandidate[]> {
  let lastError: unknown;
  const endpoints = [
    { host: "www.google.co.in", basic: true, igu: false },
    { host: "www.google.com", basic: true, igu: false },
    { host: "www.google.com", basic: false, igu: true },
  ];

  for (const endpoint of endpoints) {
    const baseUrl = `https://${endpoint.host}`;
    const params = new URLSearchParams({
      hl: "en",
      gl: "in",
      num: "10",
      start: String(start),
      q: query,
    });
    if (endpoint.basic) params.set("gbv", "1");
    if (endpoint.igu) params.set("igu", "1");
    if (localResults) params.set("tbm", "lcl");

    try {
      const response = await fetch(`${baseUrl}/search?${params.toString()}`, {
        signal: AbortSignal.timeout(10000),
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36",
          "Accept-Language": "en-IN,en;q=0.9",
          Accept: "text/html,application/xhtml+xml",
          "Upgrade-Insecure-Requests": "1",
          "Sec-Fetch-Dest": "document",
          "Sec-Fetch-Mode": "navigate",
          "Sec-Fetch-Site": "none",
        },
      });
      if (!response.ok) {
        lastError = new Error(`Google search returned HTTP ${response.status}.`);
        continue;
      }
      const html = await response.text();
      if (/unusual traffic|detected unusual traffic|recaptcha|sorry\/index|before you continue to google|consent\.google\.com/i.test(html)) {
        lastError = new Error("Google is temporarily limiting automated searches or requiring consent.");
        continue;
      }
      const candidates = parseGoogleResults(html, city, baseUrl);
      if (candidates.length) return candidates;
      lastError = new Error("Google returned a page without readable business result cards.");
    } catch (error) {
      lastError = error;
    }
  }

  if (lastError && !(lastError instanceof Error && lastError.message.includes("without readable"))) {
    throw lastError;
  }
  return [];
}

const CATEGORY_SEARCHES: Record<string, { query: string; terms: string[] }> = {
  "Coaching Institutes": { query: "schools colleges coaching institutes", terms: ["school", "college", "institute", "institution", "academy", "vidyalaya", "polytechnic", "nursing", "coaching", "education", "management", "university", "training"] },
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
  const query = `${search.query} near ${city} India`;
  const pageCount = Math.ceil(Math.min(limit * 2, 50) / 10);
  const pages = await Promise.allSettled(
    [
      ...Array.from({ length: pageCount }, (_, page) => searchGoogle(query, city, page * 10)),
      searchGoogle(query, city, 0, true),
    ]
  );
  const failedPage = pages.find((page) => page.status === "rejected");
  const results = pages.flatMap((page) => page.status === "fulfilled" ? page.value : []);
  if (!results.length && failedPage?.status === "rejected") throw failedPage.reason;
  const categoryTerms = search.terms.map((term) => normalizeName(term));
  const relevant = results.sort((a, b) => {
    const score = (candidate: SearchCandidate) => {
    const content = normalizeName(`${candidate.title} ${candidate.snippet}`);
      return categoryTerms.filter((term) => content.includes(term)).length;
    };
    return score(b) - score(a);
  });
  if (!relevant.length) {
    throw new Error(
      `Google returned no readable ${category.toLowerCase()} business result cards for ${city}. It may be showing a consent or CAPTCHA page, or a result layout the scraper cannot parse.`
    );
  }
  return relevant.slice(0, Math.min(limit * 2, 50));
}

/** Search public web results for the organization's own website. */
export async function findBusinessWebsite(
  businessName: string,
  city: string
): Promise<string | null> {
  const query = `"${businessName}" ${city} official website`;
  const candidates = await searchGoogle(query, city);
  const exactMatches = candidates.filter((candidate) =>
    candidate.url && titleMatchesBusiness(candidate.title, businessName)
  );
  if (!exactMatches.length) return null;
  exactMatches.sort((a, b) => domainMatchScore(b, businessName) - domainMatchScore(a, businessName));
  return exactMatches[0].url;
}

export const findBusinessWebsiteDetails = findBusinessWebsite;
