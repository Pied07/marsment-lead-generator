import { promises as fs } from "fs";
import path from "path";
import { DISCOVERY_CATEGORIES } from "./discovery";

const DATA_DIR = path.join(process.cwd(), "data");
const SETTINGS_FILE = path.join(DATA_DIR, "settings.json");

export interface CronSettings {
  enabled: boolean;
  timeHour: number;   // 0-23 (IST)
  timeMinute: number; // 0 or 30
  cities: string[];
  categories: string[];
  limitPerRun: number; // per city+category
  notifyEmail: boolean;
}

export interface AppSettings {
  cron: CronSettings;
  updatedAt: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  cron: {
    enabled: true,
    timeHour: 9,
    timeMinute: 0,
    cities: ["Durgapur"],
    categories: [DISCOVERY_CATEGORIES[0]],
    limitPerRun: 10,
    notifyEmail: true,
  },
  updatedAt: new Date().toISOString(),
};

export async function readSettings(): Promise<AppSettings> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const raw = await fs.readFile(SETTINGS_FILE, "utf-8");
    const parsed = JSON.parse(raw) as AppSettings;
    // Merge with defaults so new keys are always present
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

/** Convert IST hour+minute to UTC cron expression for cron-job.org */
export function toCronExpression(hourIST: number, minuteIST: number): string {
  // IST = UTC + 5:30
  let utcHour = hourIST - 5;
  let utcMinute = minuteIST - 30;
  if (utcMinute < 0) {
    utcMinute += 60;
    utcHour -= 1;
  }
  if (utcHour < 0) utcHour += 24;
  return `${utcMinute} ${utcHour} * * *`;
}

export function formatISTTime(hour: number, minute: number): string {
  const suffix = hour >= 12 ? "PM" : "AM";
  const h = hour % 12 || 12;
  const m = minute.toString().padStart(2, "0");
  return `${h}:${m} ${suffix} IST`;
}
