// Server-only settings I/O — never imported directly by client components
import { promises as fs } from "fs";
import path from "path";
import { AppSettings, DEFAULT_SETTINGS } from "./settings-types";
import { getDataDir } from "./data-dir";
import { isSupabaseStorageConfigured, readStoredValue, writeStoredValue } from "./supabase-store";

// Re-export types so server-side code only needs one import
export type { AppSettings, CronSettings } from "./settings-types";
export { DEFAULT_SETTINGS } from "./settings-types";

const DATA_DIR = getDataDir();
const SETTINGS_FILE = path.join(DATA_DIR, "settings.json");

export async function readSettings(): Promise<AppSettings> {
  if (isSupabaseStorageConfigured()) {
    const saved = await readStoredValue<AppSettings>("settings");
    if (saved) return mergeSettings(saved);
    const legacy = await readLegacySettings();
    const settings = legacy ? mergeSettings(legacy) : DEFAULT_SETTINGS;
    if (legacy) await writeStoredValue("settings", settings);
    return settings;
  }
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const raw = await fs.readFile(SETTINGS_FILE, "utf-8");
    const parsed = JSON.parse(raw) as AppSettings;
    return mergeSettings(parsed);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    await writeSettings(DEFAULT_SETTINGS);
    return DEFAULT_SETTINGS;
  }
}

export async function writeSettings(settings: AppSettings): Promise<void> {
  const toSave: AppSettings = {
    ...settings,
    updatedAt: new Date().toISOString(),
  };
  if (isSupabaseStorageConfigured()) return writeStoredValue("settings", toSave);
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(SETTINGS_FILE, JSON.stringify(toSave, null, 2), "utf-8");
}

function mergeSettings(settings: AppSettings): AppSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...settings,
    cron: { ...DEFAULT_SETTINGS.cron, ...settings.cron },
  };
}

async function readLegacySettings(): Promise<AppSettings | null> {
  try {
    return JSON.parse(
      await fs.readFile(path.join(process.cwd(), "data", "settings.json"), "utf-8")
    ) as AppSettings;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

/** Convert IST hour+minute to UTC cron expression */
export function toCronExpression(hourIST: number, minuteIST: number): string {
  let utcHour = hourIST - 5;
  let utcMinute = minuteIST - 30;
  if (utcMinute < 0) {
    utcMinute += 60;
    utcHour -= 1;
  }
  if (utcHour < 0) utcHour += 24;
  return `${utcMinute} ${utcHour} * * *`;
}
