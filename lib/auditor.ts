import * as cheerio from "cheerio";
import {
  DigitalMarketingAudit,
  LeadPriority,
  ScoreBreakdown,
  ServiceTrack,
  WebsiteAudit,
} from "./types";

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function extractPublicEmails($: cheerio.CheerioAPI): string[] {
  const emails = new Set<string>();

  $('a[href^="mailto:"]').each((_, el) => {
    const href = $(el).attr("href") || "";
    const addr = href.replace(/^mailto:/i, "").split("?")[0].trim().toLowerCase();
    if (addr && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) {
      emails.add(addr);
    }
  });

  const text = $.text();
  const regex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  const matches = text.match(regex) || [];
  for (const m of matches) {
    const clean = m.toLowerCase();
    if (
      !clean.endsWith(".png") &&
      !clean.endsWith(".jpg") &&
      !clean.endsWith(".webp") &&
      !clean.includes("example.com") &&
      !clean.includes("sentry.io")
    ) {
      emails.add(clean);
    }
  }

  return Array.from(emails).slice(0, 5);
}

function extractPublicPhones($: cheerio.CheerioAPI): string[] {
  const phones = new Set<string>();

  $('a[href^="tel:"]').each((_, el) => {
    const href = $(el).attr("href") || "";
    const num = href.replace(/^tel:/i, "").trim();
    if (num.length >= 7) phones.add(num);
  });

  const text = $.text();
  const indianOrIntl = /(?:\+91[\s-]?)?[6-9]\d{9}|\+\d{1,3}[\s-]?\d{6,12}/g;
  const matches = text.match(indianOrIntl) || [];
  for (const m of matches) {
    phones.add(m.trim());
  }

  return Array.from(phones).slice(0, 4);
}

function extractStructuredAddress($: cheerio.CheerioAPI): string | null {
  const scripts = $('script[type="application/ld+json"]').toArray();
  for (const script of scripts) {
    const raw = $(script).html();
    if (!raw) continue;
    try {
      const parsed: unknown = JSON.parse(raw);
      const queue: unknown[] = Array.isArray(parsed) ? [...parsed] : [parsed];
      while (queue.length) {
        const value = queue.shift();
        if (!value || typeof value !== "object") continue;
        const record = value as Record<string, unknown>;
        if (Array.isArray(record["@graph"])) queue.push(...(record["@graph"] as unknown[]));
        const address = record.address;
        if (!address || typeof address !== "object") continue;
        const parts = address as Record<string, unknown>;
        const formatted = [
          parts.streetAddress,
          parts.addressLocality,
          parts.addressRegion,
          parts.postalCode,
          parts.addressCountry,
        ].filter((part): part is string => typeof part === "string" && Boolean(part.trim()));
        if (formatted.length) return Array.from(new Set(formatted)).join(", ");
      }
    } catch {
      // Ignore malformed JSON-LD and keep checking the site's other blocks.
    }
  }
  const itempropAddress = $('[itemprop="address"]').first();
  const addressParts = [
    itempropAddress.find('[itemprop="streetAddress"]').text(),
    itempropAddress.find('[itemprop="addressLocality"]').text(),
    itempropAddress.find('[itemprop="addressRegion"]').text(),
    itempropAddress.find('[itemprop="postalCode"]').text(),
  ].map((part) => part.replace(/\s+/g, " ").trim()).filter(Boolean);
  if (addressParts.length) return Array.from(new Set(addressParts)).join(", ");

  const addressMeta = [
    'meta[property="business:contact_data:street_address"]',
    'meta[name="address"]',
  ];
  for (const selector of addressMeta) {
    const content = $(selector).attr("content")?.trim();
    if (content) return content;
  }
  return null;
}

function analyzeDigitalMarketing(
  $: cheerio.CheerioAPI,
  html: string,
  city?: string
): DigitalMarketingAudit {
  const title = $("title").first().text().trim();
  const metaDesc = $('meta[name="description"]').attr("content")?.trim() || "";
  const h1Count = $("h1").length;
  const hasOgTags =
    $('meta[property^="og:"]').length >= 2 ||
    Boolean($('meta[property="og:title"]').attr("content"));
  const hasCanonical = Boolean($('link[rel="canonical"]').attr("href"));

  // GEO (Generative Engine Optimization & Local Schema)
  const ldJsonScripts = $('script[type="application/ld+json"]')
    .map((_, el) => $(el).html() || "")
    .get()
    .join(" ");
  const hasLocalSchema =
    /LocalBusiness|Organization|EducationalOrganization|MedicalClinic|Restaurant|Store/i.test(
      ldJsonScripts
    );

  const lowerBody = $.text().toLowerCase();
  const cleanCity = (city || "").trim().toLowerCase();
  const cityMentionedOnSite = cleanCity
    ? lowerBody.includes(cleanCity) || title.toLowerCase().includes(cleanCity)
    : false;

  // GMB / Google Maps & Social Presence
  const allLinks = $("a[href], iframe[src]")
    .map((_, el) => $(el).attr("href") || $(el).attr("src") || "")
    .get()
    .join(" ")
    .toLowerCase();

  const hasGoogleMapsLink =
    /maps\.google\.|google\.com\/maps|goo\.gl\/maps|g\.page/i.test(allLinks);
  const hasSocialLinks =
    /facebook\.com|instagram\.com|linkedin\.com|youtube\.com|x\.com|twitter\.com/i.test(
      allLinks
    );

  // Calculate SEO Score (0-100 health; lower = worse SEO)
  let seoScore = 0;
  if (title.length >= 10) seoScore += 25;
  if (metaDesc.length >= 40) seoScore += 25;
  if (h1Count > 0) seoScore += 20;
  if (hasOgTags) seoScore += 15;
  if (hasCanonical) seoScore += 15;

  // Calculate GEO Score (0-100 health)
  let geoScore = 0;
  if (hasLocalSchema) geoScore += 50;
  if (cityMentionedOnSite) geoScore += 30;
  if (hasOgTags && metaDesc.length >= 40) geoScore += 20;

  // Calculate GMB / Local Presence Score (0-100 health)
  let gmbScore = 0;
  if (hasGoogleMapsLink) gmbScore += 50;
  if (hasSocialLinks) gmbScore += 30;
  if (extractPublicPhones($).length > 0) gmbScore += 20;

  const marketingIssues: string[] = [];
  if (seoScore < 60) {
    marketingIssues.push(
      `Low SEO (${seoScore}/100): missing ${
        !metaDesc ? "meta description" : !hasOgTags ? "OpenGraph tags" : "canonical/H1"
      }`
    );
  }
  if (geoScore < 50) {
    marketingIssues.push(
      `Low GEO (${geoScore}/100): missing LocalBusiness schema & AI-ready location signals`
    );
  }
  if (gmbScore < 50) {
    marketingIssues.push(
      `Poor GMB / Local Signals (${gmbScore}/100): no Google Maps/GMB embed or social proof links`
    );
  }

  return {
    seoScore,
    geoScore,
    gmbScore,
    hasOgTags,
    hasCanonical,
    hasLocalSchema,
    hasGoogleMapsLink,
    hasSocialLinks,
    cityMentionedOnSite,
    marketingIssues,
  };
}

export async function auditWebsite(
  rawUrl: string,
  city?: string
): Promise<WebsiteAudit> {
  const url = normalizeUrl(rawUrl);
  const auditedAt = new Date().toISOString();

  if (!url) {
    return {
      url: "",
      reachable: false,
      statusCode: null,
      hasSsl: false,
      loadTimeMs: null,
      mobileResponsive: false,
      hasEnquiryForm: false,
      hasTitle: false,
      titleText: null,
      hasMetaDescription: false,
      hasH1: false,
      designQuality: "none",
      issues: ["No official website found"],
      extractedEmails: [],
      extractedPhones: [],
      extractedAddress: null,
      contactPageUrl: null,
      marketing: {
        seoScore: 0,
        geoScore: 0,
        gmbScore: 0,
        hasOgTags: false,
        hasCanonical: false,
        hasLocalSchema: false,
        hasGoogleMapsLink: false,
        hasSocialLinks: false,
        cityMentionedOnSite: false,
        marketingIssues: [
          "Low SEO (0/100): no website indexed",
          "Low GEO (0/100): no LocalBusiness schema",
          "Poor GMB / Local Presence: no web-to-GMB authority",
        ],
      },
      auditedAt,
    };
  }

  const start = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);

  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent":
          "MarsMentLeadAuditor/1.0 (+https://marsment.local; public-audit)",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    clearTimeout(timeout);

    const loadTimeMs = Date.now() - start;
    const finalUrl = res.url || url;
    const hasSsl = finalUrl.startsWith("https://");
    const html = await res.text();
    const $ = cheerio.load(html);

    const titleText = $("title").first().text().trim() || null;
    const hasTitle = Boolean(titleText && titleText.length >= 4);
    const metaDesc =
      $('meta[name="description"]').attr("content")?.trim() || "";
    const hasMetaDescription = metaDesc.length >= 15;
    const hasH1 = $("h1").length > 0;

    const viewport =
      $('meta[name="viewport"]').attr("content")?.toLowerCase() || "";
    const mobileResponsive = viewport.includes("width=device-width");

    // Enquiry / admission / contact form detection
    const forms = $("form");
    let hasEnquiryForm = false;
    forms.each((_, formEl) => {
      const formHtml = $(formEl).html()?.toLowerCase() || "";
      const hasContactInputs =
        formHtml.includes("email") ||
        formHtml.includes("phone") ||
        formHtml.includes("tel") ||
        formHtml.includes("message") ||
        formHtml.includes("enquiry") ||
        formHtml.includes("inquiry") ||
        formHtml.includes("admission") ||
        formHtml.includes("contact");
      if (hasContactInputs) hasEnquiryForm = true;
    });

    // Contact page detection
    let contactPageUrl: string | null = null;
    $("a[href]").each((_, aEl) => {
      if (contactPageUrl) return;
      const href = ($(aEl).attr("href") || "").trim();
      const label = $(aEl).text().toLowerCase();
      if (
        /contact|enquiry|inquiry|admission/i.test(href) ||
        /contact|enquiry|inquiry|admission/i.test(label)
      ) {
        try {
          contactPageUrl = new URL(href, finalUrl).toString();
        } catch {
          // ignore malformed href
        }
      }
    });

    // Design quality heuristic
    const inlineStylesCount = $("[style]").length;
    const hasDeprecatedTags =
      $("marquee, center, font").length > 0 || $("table[width]").length > 2;
    const stylesheetCount = $('link[rel="stylesheet"]').length;

    let designQuality: WebsiteAudit["designQuality"] = "modern";
    if (hasDeprecatedTags || (!mobileResponsive && stylesheetCount <= 1)) {
      designQuality = "outdated";
    } else if (inlineStylesCount > 25 || loadTimeMs > 3500 || !hasSsl) {
      designQuality = "average";
    }

    const issues: string[] = [];
    if (!hasSsl) issues.push("Missing SSL / HTTPS security");
    if (!mobileResponsive) issues.push("Poor or missing mobile viewport layout");
    if (!hasEnquiryForm) issues.push("No admission / enquiry form on landing page");
    if (!hasTitle || !hasMetaDescription) issues.push("Weak SEO meta fundamentals");
    if (!hasH1) issues.push("Missing primary H1 heading structure");
    if (loadTimeMs > 3000) issues.push(`Slow page load (${(loadTimeMs / 1000).toFixed(1)}s)`);
    if (designQuality === "outdated") issues.push("Outdated website layout & UI");

    const extractedEmails = extractPublicEmails($);
    const extractedPhones = extractPublicPhones($);
    let extractedAddress = extractStructuredAddress($);
    if (contactPageUrl) {
      try {
        const contactUrl = new URL(contactPageUrl);
        if (contactUrl.hostname === new URL(finalUrl).hostname) {
          const contactController = new AbortController();
          const contactTimeout = setTimeout(() => contactController.abort(), 3500);
          const contactResponse = await fetch(contactUrl, {
            redirect: "follow",
            signal: contactController.signal,
            headers: { "User-Agent": "MarsMentLeadAuditor/1.0", Accept: "text/html" },
          });
          clearTimeout(contactTimeout);
          if (contactResponse.ok) {
            const contactHtml = await contactResponse.text();
            const contactPage = cheerio.load(contactHtml);
            extractedAddress = extractedAddress || extractStructuredAddress(contactPage);
            for (const email of extractPublicEmails(contactPage)) {
              if (!extractedEmails.includes(email)) extractedEmails.push(email);
            }
            for (const phone of extractPublicPhones(contactPage)) {
              if (!extractedPhones.includes(phone)) extractedPhones.push(phone);
            }
          }
        }
      } catch {
        // Contact details on an inaccessible contact page remain unknown.
      }
    }
    const marketing = analyzeDigitalMarketing($, html, city);

    return {
      url: finalUrl,
      reachable: res.ok,
      statusCode: res.status,
      hasSsl,
      loadTimeMs,
      mobileResponsive,
      hasEnquiryForm,
      hasTitle,
      titleText,
      hasMetaDescription,
      hasH1,
      designQuality,
      issues,
      extractedEmails,
      extractedPhones,
      extractedAddress,
      contactPageUrl,
      marketing,
      auditedAt,
    };
  } catch {
    clearTimeout(timeout);
    return {
      url,
      reachable: false,
      statusCode: null,
      hasSsl: url.startsWith("https://"),
      loadTimeMs: null,
      mobileResponsive: false,
      hasEnquiryForm: false,
      hasTitle: false,
      titleText: null,
      hasMetaDescription: false,
      hasH1: false,
      designQuality: "outdated",
      issues: [
        "Website unreachable or timed out",
        "Potential broken domain or hosting downtime",
      ],
      extractedEmails: [],
      extractedPhones: [],
      extractedAddress: null,
      contactPageUrl: null,
      marketing: {
        seoScore: 0,
        geoScore: 0,
        gmbScore: 0,
        hasOgTags: false,
        hasCanonical: false,
        hasLocalSchema: false,
        hasGoogleMapsLink: false,
        hasSocialLinks: false,
        cityMentionedOnSite: false,
        marketingIssues: [
          "Low SEO (0/100): website unreachable",
          "Low GEO (0/100): unreachable for AI/local search",
          "Poor GMB / Local Presence: broken website link",
        ],
      },
      auditedAt,
    };
  }
}

export function calculateLeadScore(params: {
  website: string | null;
  audit: WebsiteAudit | null;
  phone: string | null;
  email: string | null;
  isActive?: boolean;
}): {
  score: number;
  websiteScore: number;
  marketingScore: number;
  primaryTrack: ServiceTrack;
  priority: LeadPriority;
  breakdown: ScoreBreakdown;
  suggestedService: string;
} {
  const { website, audit, phone, email, isActive = true } = params;

  const hasWebsite = Boolean(website && website.trim());
  const noWebsite = !hasWebsite ? 25 : 0;

  let outdatedWebsite = 0;
  let noEnquiryForm = 0;
  let poorMobile = 0;
  let weakSeo = 0;

  if (!hasWebsite) {
    noEnquiryForm = 15;
    poorMobile = 15;
    weakSeo = 10;
  } else if (audit) {
    if (!audit.reachable || audit.designQuality === "outdated" || !audit.hasSsl) {
      outdatedWebsite = 20;
    } else if (audit.designQuality === "average") {
      outdatedWebsite = 10;
    }

    if (!audit.hasEnquiryForm) noEnquiryForm = 15;
    if (!audit.mobileResponsive) poorMobile = 15;
    if (!audit.hasTitle || !audit.hasMetaDescription || !audit.hasH1) {
      weakSeo = 10;
    }
  }

  const activeBusiness = isActive ? 10 : 0;
  const hasAnyContact = Boolean(
    phone ||
      email ||
      (audit &&
        (audit.extractedEmails.length > 0 || audit.extractedPhones.length > 0))
  );
  const contactAvailable = hasAnyContact ? 5 : 0;

  const breakdown: ScoreBreakdown = {
    noWebsite,
    outdatedWebsite,
    noEnquiryForm,
    poorMobile,
    weakSeo,
    activeBusiness,
    contactAvailable,
  };

  const score = Math.min(
    100,
    noWebsite +
      outdatedWebsite +
      noEnquiryForm +
      poorMobile +
      weakSeo +
      activeBusiness +
      contactAvailable
  );

  // Separate Website Need Score (0-100) vs Digital Marketing Need Score (0-100)
  const websiteScore = !hasWebsite
    ? 95
    : Math.min(
        100,
        Math.round(
          ((outdatedWebsite + noEnquiryForm + poorMobile) / 50) * 100
        )
      );

  let marketingScore = 70;
  if (audit?.marketing) {
    const avgHealth =
      (audit.marketing.seoScore +
        audit.marketing.geoScore +
        audit.marketing.gmbScore) /
      3;
    // Higher marketingScore = bigger gap = higher buying intent for Digital Marketing
    marketingScore = Math.max(10, Math.min(100, Math.round(100 - avgHealth)));
  } else if (!hasWebsite) {
    // No website yet -> primary need is Website Development first
    marketingScore = 60;
  }

  // Classify primary track so Website Leads and Digital Marketing Leads each show relevant prospects
  const primaryTrack: ServiceTrack =
    !hasWebsite || websiteScore >= marketingScore
      ? "website"
      : "digital_marketing";

  let priority: LeadPriority = "cold";
  if (score >= 80) priority = "hot";
  else if (score >= 50) priority = "warm";

  let suggestedService = "Digital Presence Audit";
  if (noWebsite > 0) {
    suggestedService = "New High-Converting Website + Lead Funnel";
  } else if (primaryTrack === "digital_marketing") {
    suggestedService = "SEO, GEO & Google Business (GMB) Growth";
  } else if (outdatedWebsite >= 15 && noEnquiryForm > 0) {
    suggestedService = "Website Redesign + Lead Generation";
  } else if (poorMobile > 0 || weakSeo > 0) {
    suggestedService = "Mobile UX & Local SEO Optimization";
  } else if (noEnquiryForm > 0) {
    suggestedService = "Enquiry Funnel & Conversion Upgrade";
  }

  return {
    score,
    websiteScore,
    marketingScore,
    primaryTrack,
    priority,
    breakdown,
    suggestedService,
  };
}
