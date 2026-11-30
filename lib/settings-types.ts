import { DISCOVERY_CATEGORIES } from "./categories";

export interface CronSettings {
  enabled: boolean;
  timeHour: number;
  timeMinute: number;
  cities: string[];
  categories: string[];
  limitPerRun: number;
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
