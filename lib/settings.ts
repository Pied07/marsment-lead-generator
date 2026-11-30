// Server-only settings I/O — never imported directly by client components
import { promises as fs } from "fs";
import path from "path";
import { AppSettings, DEFAULT_SETTINGS } from "./settings-types";

// Re-export types so server-side code only needs one import
export type { AppSettings, CronSettings } from "./settings-types";
export { DEFAULT_SETTINGS } from "./settings-types";

const DATA_DIR = path.join(process.cwd(), "data");
const SETTINGS_FILE = path.join(DATA_DIR, "settings.json");

export async function readSettings(): Promise<AppSettings> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const raw = await fs.readFile(SETTINGS_FILE, "utf-8");
    const parsed = JSON.parse(raw) as AppSettings;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      cron: { ...DEFAULT_SETTINGS.cron, ...parsed.cron },
    };
  } catch {
    await writeSettings(DEFAULT_SETTINGS);
    return DEFAULT_SETTINGS;
  }
}

export async function writeSettings(settings: AppSettings): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const toSave: AppSettings = {
    ...settings,
    updatedAt: new Date().toISOString(),
  };
  await fs.writeFile(SETTINGS_FILE, JSON.stringify(toSave, null, 2), "utf-8");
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
