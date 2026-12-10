"use client";

import { useState } from "react";
import { DISCOVERY_CATEGORIES } from "@/lib/categories";
import { AppSettings } from "@/lib/settings-types";
import { Lead } from "@/lib/types";
import {
  Check,
  Clock,
  Copy,
  Loader2,
  MapPin,
  Play,
  Power,
  Save,
} from "lucide-react";

interface SettingsSectionProps {
  settings: AppSettings;
  onSettingsUpdated: (settings: AppSettings) => void;
  onLeadsUpdated: (leads: Lead[]) => void;
}

const PRESET_CITIES = [
  "Durgapur",
  "Asansol",
  "Kolkata",
  "Siliguri",
  "Bengaluru",
  "Pune",
];

function computeUtcCron(hourIST: number, minuteIST: number): string {
  let utcHour = hourIST - 5;
  let utcMinute = minuteIST - 30;
  if (utcMinute < 0) {
    utcMinute += 60;
    utcHour -= 1;
  }
  if (utcHour < 0) utcHour += 24;
  return `${utcMinute} ${utcHour} * * *`;
}

export function SettingsSection({
  settings,
  onSettingsUpdated,
  onLeadsUpdated,
}: SettingsSectionProps) {
  const [local, setLocal] = useState<AppSettings>(settings);
  const [newCity, setNewCity] = useState("");
  const [saving, setSaving] = useState(false);
  const [runningCron, setRunningCron] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
  const cronUrl = `${origin}/api/cron/daily-discovery?secret=marsment-cron-2026`;
  const utcCronExpr = computeUtcCron(local.cron.timeHour, local.cron.timeMinute);

  async function persistSettings(next: AppSettings, msg?: string) {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      const data = (await res.json()) as AppSettings;
      if (res.ok) {
        setLocal(data);
        onSettingsUpdated(data);
        if (msg) setFeedback(msg);
      }
    } finally {
      setSaving(false);
    }
  }

  function handleToggleCron() {
    const next: AppSettings = {
      ...local,
      cron: { ...local.cron, enabled: !local.cron.enabled },
    };
    setLocal(next);
    void persistSettings(
      next,
      next.cron.enabled
        ? "Daily Cron Automation turned ON."
        : "Daily Cron Automation turned OFF."
    );
  }

  function toggleCity(city: string) {
    const exists = local.cron.cities.some(
      (c) => c.toLowerCase() === city.toLowerCase()
    );
    const nextCities = exists
      ? local.cron.cities.filter((c) => c.toLowerCase() !== city.toLowerCase())
      : [...local.cron.cities, city];
    setLocal({ ...local, cron: { ...local.cron, cities: nextCities } });
  }

  function addCustomCity() {
    const clean = newCity.trim();
    if (!clean) return;
    if (
      !local.cron.cities.some((c) => c.toLowerCase() === clean.toLowerCase())
    ) {
      setLocal({
        ...local,
        cron: { ...local.cron, cities: [...local.cron.cities, clean] },
      });
    }
    setNewCity("");
  }

  function toggleCategory(cat: string) {
    const exists = local.cron.categories.includes(cat);
    const nextCats = exists
      ? local.cron.categories.filter((c) => c !== cat)
      : [...local.cron.categories, cat];
    setLocal({ ...local, cron: { ...local.cron, categories: nextCats } });
  }

  async function handleRunNow() {
    setRunningCron(true);
    setFeedback(null);
    try {
      await persistSettings(local);
      const res = await fetch("/api/cron/daily-discovery?manual=true&force=true", {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Cron run failed");
      if (data.leads) onLeadsUpdated(data.leads);
      setFeedback(
        `Cron run complete: Found ${data.totalFound} businesses, saved ${data.totalSaved} new real leads.`
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Cron run failed");
    } finally {
      setRunningCron(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">
            Cron Automation &amp; Settings
          </h2>
          <p className="text-sm text-zinc-400 mt-0.5">
            Turn daily discovery ON or OFF anytime, choose target locations and
            categories, and set your preferred schedule timing.
          </p>
        </div>

        {/* Master ON / OFF Toggler */}
        <button
          type="button"
          onClick={handleToggleCron}
          disabled={saving}
          className={`inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl font-semibold text-sm border transition-all cursor-pointer ${
            local.cron.enabled
              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25"
              : "bg-zinc-900 border-zinc-700 text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <Power className="h-4 w-4" />
          Daily Cron: {local.cron.enabled ? "ON (Active)" : "OFF (Paused)"}
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl border border-zinc-700 bg-zinc-900/90 px-4 py-3 text-sm text-zinc-200">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Target Locations */}
        <div className="rounded-xl border border-zinc-800 bg-[#0e1320] p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <MapPin className="h-4 w-4 text-orange-400" />
            Target Locations (Cities)
          </div>
          <div className="flex flex-wrap gap-2">
            {Array.from(new Set([...PRESET_CITIES, ...local.cron.cities])).map(
              (city) => {
                const selected = local.cron.cities.some(
                  (c) => c.toLowerCase() === city.toLowerCase()
                );
                return (
                  <button
                    key={city}
                    type="button"
                    onClick={() => toggleCity(city)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                      selected
                        ? "bg-orange-500/20 text-orange-300 border-orange-500/40"
                        : "bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-zinc-200"
                    }`}
                  >
                    {city}
                  </button>
                );
              }
            )}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newCity}
              onChange={(e) => setNewCity(e.target.value)}
              placeholder="Add another city (e.g. Howrah, Siliguri)"
              className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={addCustomCity}
              className="px-3.5 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-white cursor-pointer"
            >
              Add City
            </button>
          </div>
        </div>

        {/* Schedule Timing */}
        <div className="rounded-xl border border-zinc-800 bg-[#0e1320] p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Clock className="h-4 w-4 text-orange-400" />
            Daily Schedule Timing (IST)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                Hour (IST)
              </label>
              <select
                value={local.cron.timeHour}
                onChange={(e) =>
                  setLocal({
                    ...local,
                    cron: { ...local.cron, timeHour: Number(e.target.value) },
                  })
                }
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
              >
                {Array.from({ length: 24 }, (_, h) => {
                  const label = `${h % 12 || 12}:00 ${h >= 12 ? "PM" : "AM"}`;
                  return (
                    <option key={h} value={h}>
                      {label}
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Minute</label>
              <select
                value={local.cron.timeMinute}
                onChange={(e) =>
                  setLocal({
                    ...local,
                    cron: { ...local.cron, timeMinute: Number(e.target.value) },
                  })
                }
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
              >
                <option value={0}>:00</option>
                <option value={15}>:15</option>
                <option value={30}>:30</option>
                <option value={45}>:45</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                Max Leads / City+Category
              </label>
              <input
                type="number"
                min={1}
                max={25}
                value={local.cron.limitPerRun}
                onChange={(e) =>
                  setLocal({
                    ...local,
                    cron: {
                      ...local.cron,
                      limitPerRun: Number(e.target.value),
                    },
                  })
                }
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-zinc-300 mt-5 cursor-pointer">
              <input
                type="checkbox"
                checked={local.cron.notifyEmail}
                onChange={(e) =>
                  setLocal({
                    ...local,
                    cron: { ...local.cron, notifyEmail: e.target.checked },
                  })
                }
                className="accent-orange-500"
              />
              Email Digest (.env)
            </label>
          </div>
        </div>
      </div>

      {/* Categories */}
      <div className="rounded-xl border border-zinc-800 bg-[#0e1320] p-5 space-y-3">
        <div className="text-sm font-semibold text-white">
          Categories to Scan Automatically
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {DISCOVERY_CATEGORIES.map((cat) => {
            const checked = local.cron.categories.includes(cat);
            return (
              <label
                key={cat}
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs cursor-pointer ${
                  checked
                    ? "bg-orange-500/15 border-orange-500/40 text-orange-200"
                    : "bg-zinc-950 border-zinc-800 text-zinc-400"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleCategory(cat)}
                  className="accent-orange-500"
                />
                {cat}
              </label>
            );
          })}
        </div>
      </div>

      {/* Cron Link & Save Actions */}
      <div className="rounded-xl border border-zinc-800 bg-[#0e1320] p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-white">
              Your Cron Job Link (for cron-job.org)
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Set cron-job.org UTC schedule to{" "}
              <code className="font-mono text-orange-300">{utcCronExpr}</code>{" "}
              for your selected IST time.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(cronUrl);
              setCopiedUrl(true);
              setTimeout(() => setCopiedUrl(false), 1800);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-xs font-medium text-zinc-200 cursor-pointer shrink-0"
          >
            {copiedUrl ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copiedUrl ? "Copied URL" : "Copy Cron URL"}
          </button>
        </div>

        <div className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs font-mono text-zinc-400 break-all">
          {cronUrl}
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={saving}
            onClick={() =>
              persistSettings(local, "Cron locations & timing saved!")
            }
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Cron Settings"}
          </button>

          <button
            type="button"
            disabled={runningCron}
            onClick={handleRunNow}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {runningCron ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4 text-emerald-400" />
            )}
            {runningCron ? "Running Discovery..." : "Run Cron Now (Test)"}
          </button>
        </div>
      </div>
    </div>
  );
}
