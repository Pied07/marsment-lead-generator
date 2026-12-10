import { promises as fs } from "fs";
import path from "path";
import { ClientRecord, Lead, MeetingRecord, OutreachRecord } from "./types";
import { getDataDir } from "./data-dir";
import { isBlobStorageConfigured, readStoredValue, writeStoredValue } from "./blob-store";

const DATA_DIR = getDataDir();
const LEADS_FILE = path.join(DATA_DIR, "leads.json");
const OUTREACH_FILE = path.join(DATA_DIR, "outreach.json");
const MEETINGS_FILE = path.join(DATA_DIR, "meetings.json");
const CLIENTS_FILE = path.join(DATA_DIR, "clients.json");

async function ensureDataDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

export async function readLeads(): Promise<Lead[]> {
  if (isBlobStorageConfigured()) {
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
  if (isBlobStorageConfigured()) return writeStoredValue("leads", leads);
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
  if (isBlobStorageConfigured()) {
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
  if (isBlobStorageConfigured()) return writeStoredValue("outreach", records);
  await ensureDataDir();
  await fs.writeFile(OUTREACH_FILE, JSON.stringify(records, null, 2), "utf-8");
}

async function readLocalJson<T>(file: string): Promise<T[]> {
  await ensureDataDir();
  try {
    const parsed = JSON.parse(await fs.readFile(file, "utf-8")) as T[];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    await fs.writeFile(file, "[]", "utf-8");
    return [];
  }
}

export async function readMeetings(): Promise<MeetingRecord[]> {
  if (isBlobStorageConfigured()) return (await readStoredValue<MeetingRecord[]>("meetings")) || [];
  return readLocalJson<MeetingRecord>(MEETINGS_FILE);
}

export async function writeMeetings(records: MeetingRecord[]): Promise<void> {
  if (isBlobStorageConfigured()) return writeStoredValue("meetings", records);
  if (process.env.VERCEL === "1" || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NETLIFY === "true") {
    throw new Error("Meetings were not saved: connect a Vercel Blob store so records persist across serverless requests.");
  }
  await ensureDataDir();
  await fs.writeFile(MEETINGS_FILE, JSON.stringify(records, null, 2), "utf-8");
}

export async function readClients(): Promise<ClientRecord[]> {
  if (isBlobStorageConfigured()) return (await readStoredValue<ClientRecord[]>("clients")) || [];
  return readLocalJson<ClientRecord>(CLIENTS_FILE);
}

export async function writeClients(records: ClientRecord[]): Promise<void> {
  if (isBlobStorageConfigured()) return writeStoredValue("clients", records);
  if (process.env.VERCEL === "1" || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NETLIFY === "true") {
    throw new Error("Client was not saved: connect a Vercel Blob store so records persist across serverless requests.");
  }
  await ensureDataDir();
  await fs.writeFile(CLIENTS_FILE, JSON.stringify(records, null, 2), "utf-8");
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
