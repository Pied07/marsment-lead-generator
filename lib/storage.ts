import { promises as fs } from "fs";
import path from "path";
import { Lead, OutreachRecord } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const LEADS_FILE = path.join(DATA_DIR, "leads.json");
const OUTREACH_FILE = path.join(DATA_DIR, "outreach.json");

async function ensureDataDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

export async function readLeads(): Promise<Lead[]> {
  await ensureDataDir();
  try {
    const raw = await fs.readFile(LEADS_FILE, "utf-8");
    const parsed = JSON.parse(raw) as Lead[];
    if (!Array.isArray(parsed)) return [];
    // Normalize any legacy records without new fields
    return parsed.map((l) => ({
      ...l,
      leadStatus: l.leadStatus || "New",
      websiteScore: typeof l.websiteScore === "number" ? l.websiteScore : l.score,
      marketingScore:
        typeof l.marketingScore === "number" ? l.marketingScore : 50,
      primaryTrack: l.primaryTrack || (l.website ? "digital_marketing" : "website"),
    }));
  } catch {
    await fs.writeFile(LEADS_FILE, JSON.stringify([], null, 2), "utf-8");
    return [];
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
