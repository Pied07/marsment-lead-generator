import * as cheerio from "cheerio";
import { LeadPriority, ScoreBreakdown, WebsiteAudit } from "./types";

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function extractPublicEmails(html: string, $: cheerio.CheerioAPI): string[] {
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

export async function auditWebsite(rawUrl: string): Promise<WebsiteAudit> {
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
      contactPageUrl: null,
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

    const extractedEmails = extractPublicEmails(html, $);
    const extractedPhones = extractPublicPhones($);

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
      contactPageUrl,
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
      contactPageUrl: null,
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
    // Businesses with no website also lack enquiry form, mobile experience, and web SEO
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
      (audit && (audit.extractedEmails.length > 0 || audit.extractedPhones.length > 0))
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

  let priority: LeadPriority = "cold";
  if (score >= 80) priority = "hot";
  else if (score >= 50) priority = "warm";

  let suggestedService = "Digital Presence Audit";
  if (noWebsite > 0) {
    suggestedService = "New High-Converting Website + Lead Funnel";
  } else if (outdatedWebsite >= 15 && noEnquiryForm > 0) {
    suggestedService = "Website Redesign + Lead Generation";
  } else if (poorMobile > 0 || weakSeo > 0) {
    suggestedService = "Mobile UX & Local SEO Optimization";
  } else if (noEnquiryForm > 0) {
    suggestedService = "Enquiry Funnel & Conversion Upgrade";
  }

  return { score, priority, breakdown, suggestedService };
}
