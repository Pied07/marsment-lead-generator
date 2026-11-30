import { promises as fs } from "fs";
import path from "path";
import { Lead, OutreachRecord } from "./types";
import { getDataDir } from "./data-dir";
import { isSupabaseStorageConfigured, readStoredValue, writeStoredValue } from "./supabase-store";

const DATA_DIR = getDataDir();
const LEADS_FILE = path.join(DATA_DIR, "leads.json");
const OUTREACH_FILE = path.join(DATA_DIR, "outreach.json");

async function ensureDataDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

export async function readLeads(): Promise<Lead[]> {
  if (isSupabaseStorageConfigured()) {
    const saved = await readStoredValue<Lead[]>("leads");
    if (saved) return normalizeLeads(saved);
    const legacy = await readLegacyFile<Lead[]>("leads.json");
    const leads = normalizeLeads(legacy ?? []);
    if (legacy) await writeStoredValue("leads", leads);
    return leads;
  }
  await ensureDataDir();
  try {
    const raw = await fs.readFile(LEADS_FILE, "utf-8");
    const parsed = JSON.parse(raw) as Lead[];
    return normalizeLeads(parsed);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    await fs.writeFile(LEADS_FILE, JSON.stringify([], null, 2), "utf-8");
    return [];
  }
}

export async function writeLeads(leads: Lead[]): Promise<void> {
  if (isSupabaseStorageConfigured()) return writeStoredValue("leads", leads);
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
  if (isSupabaseStorageConfigured()) {
    const saved = await readStoredValue<OutreachRecord[]>("outreach");
    if (saved) return saved;
    const legacy = await readLegacyFile<OutreachRecord[]>("outreach.json");
    const records = legacy ?? [];
    if (legacy) await writeStoredValue("outreach", records);
    return records;
  }
  await ensureDataDir();
  try {
    const raw = await fs.readFile(OUTREACH_FILE, "utf-8");
    const parsed = JSON.parse(raw) as OutreachRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    await fs.writeFile(OUTREACH_FILE, JSON.stringify([], null, 2), "utf-8");
    return [];
  }
}

export async function writeOutreach(records: OutreachRecord[]): Promise<void> {
  if (isSupabaseStorageConfigured()) return writeStoredValue("outreach", records);
  await ensureDataDir();
  await fs.writeFile(OUTREACH_FILE, JSON.stringify(records, null, 2), "utf-8");
}

function normalizeLeads(leads: Lead[]): Lead[] {
  if (!Array.isArray(leads)) return [];
  return leads.map((lead) => ({
    ...lead,
    leadStatus: lead.leadStatus || "New",
    websiteScore:
      typeof lead.websiteScore === "number" ? lead.websiteScore : lead.score,
    marketingScore:
      typeof lead.marketingScore === "number" ? lead.marketingScore : 50,
    primaryTrack:
      lead.primaryTrack || (lead.website ? "digital_marketing" : "website"),
  }));
}

async function readLegacyFile<T>(filename: string): Promise<T | null> {
  const legacyFile = path.join(process.cwd(), "data", filename);
  try {
    const raw = await fs.readFile(legacyFile, "utf-8");
    return JSON.parse(raw) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}
