import { promises as fs } from "fs";
import path from "path";
import { Lead, OutreachRecord } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const LEADS_FILE = path.join(DATA_DIR, "leads.json");
const OUTREACH_FILE = path.join(DATA_DIR, "outreach.json");

const SEED_LEADS: Lead[] = [
  {
    id: "lead-abc-coaching",
    name: "ABC Coaching Institute",
    category: "Coaching Institutes",
    city: "Durgapur",
    address: "City Centre, Durgapur, West Bengal",
    phone: "+91 98320 00112",
    email: "admissions@abccoaching-example.in",
    website: "http://abccoaching-example.in",
    source: "directory",
    score: 92,
    priority: "hot",
    scoreBreakdown: {
      noWebsite: 0,
      outdatedWebsite: 20,
      noEnquiryForm: 15,
      poorMobile: 15,
      weakSeo: 10,
      activeBusiness: 10,
      contactAvailable: 5,
    },
    suggestedService: "Website Redesign + Lead Generation",
    audit: {
      url: "http://abccoaching-example.in",
      reachable: true,
      statusCode: 200,
      hasSsl: false,
      loadTimeMs: 4100,
      mobileResponsive: false,
      hasEnquiryForm: false,
      hasTitle: true,
      titleText: "ABC Coaching Institute",
      hasMetaDescription: false,
      hasH1: false,
      designQuality: "outdated",
      issues: [
        "No admission enquiry form on landing page",
        "Outdated mobile layout & missing viewport",
        "No course-specific landing pages",
        "Missing SSL / HTTPS security",
      ],
      extractedEmails: ["admissions@abccoaching-example.in"],
      extractedPhones: ["+91 98320 00112"],
      contactPageUrl: null,
      auditedAt: "2026-11-30T06:00:00.000Z",
    },
    pitchSubject:
      "Quick admission enquiry & website audit for ABC Coaching Institute (Durgapur)",
    pitchBody:
      "Hi ABC Coaching Institute Team,\n\nWe noticed your website currently lacks an admission enquiry form, uses an outdated mobile layout, and doesn't have course-specific landing pages for students in Durgapur.\n\nAt MarsMent, we help coaching institutes turn local searches into daily student enquiries with modern, mobile-first websites and automated enquiry capture.\n\nWould you be open to a quick 15-minute walkthrough this week?",
    pitchSource: "heuristic",
    crmStage: "qualified",
    dealValue: 25000,
    notes: "High-intent prospect in Durgapur City Centre. Prioritize personal outreach.",
    followUpDate: "2026-12-01",
    optedOut: false,
    createdAt: "2026-11-30T06:00:00.000Z",
    updatedAt: "2026-11-30T06:00:00.000Z",
  },
  {
    id: "lead-steelcity-dental",
    name: "Steel City Dental Care",
    category: "Clinics & Healthcare",
    city: "Durgapur",
    address: "Benachity, Durgapur, West Bengal",
    phone: "+91 94340 11223",
    email: null,
    website: null,
    source: "openstreetmap",
    score: 80,
    priority: "hot",
    scoreBreakdown: {
      noWebsite: 25,
      outdatedWebsite: 0,
      noEnquiryForm: 15,
      poorMobile: 15,
      weakSeo: 10,
      activeBusiness: 10,
      contactAvailable: 5,
    },
    suggestedService: "New High-Converting Website + Lead Funnel",
    audit: null,
    pitchSubject:
      "Helping Steel City Dental Care capture more Durgapur patient bookings online",
    pitchBody:
      "Hi Steel City Dental Care Team,\n\nWe noticed your clinic is listed in Durgapur but doesn't currently have an official website or online appointment booking form.\n\nMarsMent builds fast, mobile-friendly clinic websites that convert Google searches into booked appointments.\n\nHappy to share a quick mockup idea if you're interested!",
    pitchSource: "heuristic",
    crmStage: "new",
    dealValue: 18000,
    notes: "No website listed on OpenStreetMap; phone available for direct call/WhatsApp.",
    followUpDate: null,
    optedOut: false,
    createdAt: "2026-11-30T06:05:00.000Z",
    updatedAt: "2026-11-30T06:05:00.000Z",
  },
  {
    id: "lead-asansol-fitness",
    name: "IronCore Fitness Hub",
    category: "Gyms & Fitness",
    city: "Asansol",
    address: "Burnpur Road, Asansol, West Bengal",
    phone: "+91 97321 44556",
    email: "info@ironcore-example.in",
    website: "https://ironcore-example.in",
    source: "openstreetmap",
    score: 65,
    priority: "warm",
    scoreBreakdown: {
      noWebsite: 0,
      outdatedWebsite: 10,
      noEnquiryForm: 15,
      poorMobile: 15,
      weakSeo: 10,
      activeBusiness: 10,
      contactAvailable: 5,
    },
    suggestedService: "Mobile UX & Local SEO Optimization",
    audit: {
      url: "https://ironcore-example.in",
      reachable: true,
      statusCode: 200,
      hasSsl: true,
      loadTimeMs: 3600,
      mobileResponsive: false,
      hasEnquiryForm: false,
      hasTitle: true,
      titleText: "IronCore Gym",
      hasMetaDescription: false,
      hasH1: true,
      designQuality: "average",
      issues: [
        "Poor or missing mobile viewport layout",
        "No free-trial / membership enquiry form",
        "Weak SEO meta fundamentals",
      ],
      extractedEmails: ["info@ironcore-example.in"],
      extractedPhones: ["+91 97321 44556"],
      contactPageUrl: null,
      auditedAt: "2026-11-30T06:10:00.000Z",
    },
    pitchSubject: "Quick mobile & trial-booking audit for IronCore Fitness Hub",
    pitchBody:
      "Hi IronCore Fitness Hub Team,\n\nWe reviewed your website and noticed it isn't mobile-responsive and lacks a quick membership/trial enquiry form.\n\nWe'd love to show you how a fast trial-booking funnel can bring more Asansol members through the door.",
    pitchSource: "heuristic",
    crmStage: "contacted",
    dealValue: 15000,
    notes: "Warm lead. Sent initial audit summary.",
    followUpDate: "2026-12-03",
    optedOut: false,
    createdAt: "2026-11-30T06:10:00.000Z",
    updatedAt: "2026-11-30T06:10:00.000Z",
  },
];

async function ensureDataDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

export async function readLeads(): Promise<Lead[]> {
  await ensureDataDir();
  try {
    const raw = await fs.readFile(LEADS_FILE, "utf-8");
    const parsed = JSON.parse(raw) as Lead[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    await fs.writeFile(LEADS_FILE, JSON.stringify(SEED_LEADS, null, 2), "utf-8");
    return SEED_LEADS;
  }
}

export async function writeLeads(leads: Lead[]): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(LEADS_FILE, JSON.stringify(leads, null, 2), "utf-8");
}

export async function upsertLead(lead: Lead): Promise<Lead[]> {
  const leads = await readLeads();
  const idx = leads.findIndex(
    (l) =>
      l.id === lead.id ||
      (lead.osmId && l.osmId === lead.osmId) ||
      (l.name.toLowerCase() === lead.name.toLowerCase() &&
        l.city.toLowerCase() === lead.city.toLowerCase())
  );
  if (idx >= 0) {
    leads[idx] = { ...leads[idx], ...lead, updatedAt: new Date().toISOString() };
  } else {
    leads.unshift(lead);
  }
  await writeLeads(leads);
  return leads;
}

export async function readOutreach(): Promise<OutreachRecord[]> {
  await ensureDataDir();
  try {
    const raw = await fs.readFile(OUTREACH_FILE, "utf-8");
    const parsed = JSON.parse(raw) as OutreachRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    await fs.writeFile(OUTREACH_FILE, JSON.stringify([], null, 2), "utf-8");
    return [];
  }
}

export async function writeOutreach(records: OutreachRecord[]): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(OUTREACH_FILE, JSON.stringify(records, null, 2), "utf-8");
}
