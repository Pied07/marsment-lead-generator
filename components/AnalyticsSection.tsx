"use client";

import { Lead, OutreachRecord } from "@/lib/types";
import {
  BarChart3,
  IndianRupee,
  MessageSquare,
  TrendingUp,
  Users2,
} from "lucide-react";

interface AnalyticsSectionProps {
  leads: Lead[];
  outreach: OutreachRecord[];
}

export function AnalyticsSection({ leads, outreach }: AnalyticsSectionProps) {
  const hot = leads.filter((l) => l.priority === "hot").length;
  const warm = leads.filter((l) => l.priority === "warm").length;
  const cold = leads.filter((l) => l.priority === "cold").length;

  const contacted = leads.filter((l) =>
    ["contacted", "replied", "meeting", "converted"].includes(l.crmStage)
  ).length;
  const converted = leads.filter((l) => l.crmStage === "converted").length;
  const convertRate = leads.length
    ? Math.round((converted / leads.length) * 100)
    : 0;
  const contactRate = leads.length
    ? Math.round((contacted / leads.length) * 100)
    : 0;

  const totalPipelineValue = leads
    .filter((l) => l.crmStage !== "opted_out")
    .reduce((s, l) => s + (l.dealValue || 0), 0);
  const convertedValue = leads
    .filter((l) => l.crmStage === "converted")
    .reduce((s, l) => s + (l.dealValue || 0), 0);

  const sentCount = outreach.filter((o) => o.status === "sent").length;
  const repliedCount = outreach.filter((o) => o.status === "replied").length;
  const replyRate =
    sentCount > 0 ? Math.round((repliedCount / sentCount) * 100) : 0;

  const heuristicPitches = leads.filter((l) => l.pitchSource === "heuristic").length;
  const ollamaPitches = leads.filter((l) => l.pitchSource === "ollama").length;

  const avgScore =
    leads.length > 0
      ? Math.round(leads.reduce((s, l) => s + l.score, 0) / leads.length)
      : 0;

  const categoryBreakdown = leads.reduce<Record<string, number>>((acc, l) => {
    acc[l.category] = (acc[l.category] || 0) + 1;
    return acc;
  }, {});

  const cityBreakdown = leads.reduce<Record<string, number>>((acc, l) => {
    acc[l.city] = (acc[l.city] || 0) + 1;
    return acc;
  }, {});

  const topCategories = Object.entries(categoryBreakdown)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  const topCities = Object.entries(cityBreakdown)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  const maxCat = Math.max(...topCategories.map((c) => c[1]), 1);
  const maxCity = Math.max(...topCities.map((c) => c[1]), 1);

  const sourceBreakdown = leads.reduce<Record<string, number>>((acc, l) => {
    acc[l.source] = (acc[l.source] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white">Analytics</h2>
        <p className="text-sm text-zinc-400 mt-0.5">
          Track conversion rates, revenue pipeline, outreach performance, and
          AI pitch effectiveness.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            label: "Avg Lead Score",
            value: `${avgScore}/100`,
            sub: `${hot} hot • ${warm} warm • ${cold} cold`,
            icon: TrendingUp,
            color: "text-orange-400",
          },
          {
            label: "Contact Rate",
            value: `${contactRate}%`,
            sub: `${contacted} of ${leads.length} leads contacted`,
            icon: Users2,
            color: "text-blue-400",
          },
          {
            label: "Conversion Rate",
            value: `${convertRate}%`,
            sub: `${converted} clients converted`,
            icon: BarChart3,
            color: "text-emerald-400",
          },
          {
            label: "Outreach Reply Rate",
            value: `${replyRate}%`,
            sub: `${repliedCount} replies from ${sentCount} sent`,
            icon: MessageSquare,
            color: "text-purple-400",
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-xl border border-zinc-800 bg-[#0e1320] p-5"
            >
              <div className="flex items-center justify-between text-xs font-medium text-zinc-400">
                <span>{kpi.label}</span>
                <Icon className={`h-4 w-4 ${kpi.color}`} />
              </div>
              <div className="text-3xl font-bold text-white mt-2">
                {kpi.value}
              </div>
              <p className="text-xs text-zinc-500 mt-1">{kpi.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Pipeline Revenue */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-zinc-800 bg-[#0e1320] p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-zinc-400 mb-3">
            <IndianRupee className="h-4 w-4 text-emerald-400" />
            Revenue Pipeline
          </div>
          <div className="space-y-3">
            {[
              {
                label: "Total Pipeline",
                value: totalPipelineValue,
                bar: 100,
                color: "bg-zinc-700",
              },
              {
                label: "Converted Revenue",
                value: convertedValue,
                bar: totalPipelineValue
                  ? Math.round((convertedValue / totalPipelineValue) * 100)
                  : 0,
                color: "bg-emerald-500",
              },
              {
                label: "Active Pipeline",
                value: totalPipelineValue - convertedValue,
                bar: totalPipelineValue
                  ? Math.round(
                      ((totalPipelineValue - convertedValue) /
                        totalPipelineValue) *
                        100
                    )
                  : 0,
                color: "bg-orange-500",
              },
            ].map((row) => (
              <div key={row.label}>
                <div className="flex justify-between text-xs text-zinc-400 mb-1">
                  <span>{row.label}</span>
                  <span className="font-semibold text-white">
                    ₹{row.value.toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-zinc-900 border border-zinc-800">
                  <div
                    className={`h-full rounded-full ${row.color}`}
                    style={{ width: `${row.bar}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* AI Pitch & Source Stats */}
        <div className="rounded-xl border border-zinc-800 bg-[#0e1320] p-5">
          <div className="text-xs font-medium text-zinc-400 mb-3">
            AI Pitch & Lead Source Breakdown
          </div>
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between py-2 border-b border-zinc-800">
              <span className="text-zinc-300">Heuristic AI pitches</span>
              <span className="font-mono font-semibold text-orange-400">
                {heuristicPitches}
              </span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-zinc-800">
              <span className="text-zinc-300">Ollama AI pitches</span>
              <span className="font-mono font-semibold text-emerald-400">
                {ollamaPitches}
              </span>
            </div>
            {Object.entries(sourceBreakdown).map(([src, count]) => (
              <div
                key={src}
                className="flex items-center justify-between py-2 border-b border-zinc-800"
              >
                <span className="text-zinc-300 capitalize">
                  {src === "openstreetmap"
                    ? "OpenStreetMap (Free)"
                    : src === "manual"
                    ? "Manually Added"
                    : src}
                </span>
                <span className="font-mono font-semibold text-zinc-200">
                  {count}
                </span>
              </div>
            ))}
            <div className="flex items-center justify-between py-2">
              <span className="text-zinc-300">Outreach emails queued</span>
              <span className="font-mono font-semibold text-zinc-200">
                {outreach.length}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Category & City Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-zinc-800 bg-[#0e1320] p-5">
          <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-4">
            Leads by Category
          </h3>
          {topCategories.length === 0 ? (
            <div className="text-xs text-zinc-600 py-4">
              No leads yet. Start discovering businesses.
            </div>
          ) : (
            <div className="space-y-3">
              {topCategories.map(([cat, count]) => (
                <div key={cat}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-zinc-300 truncate max-w-[70%]">
                      {cat}
                    </span>
                    <span className="text-zinc-500 font-mono">{count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-900 border border-zinc-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-orange-500 to-red-500"
                      style={{
                        width: `${Math.round((count / maxCat) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-zinc-800 bg-[#0e1320] p-5">
          <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-4">
            Leads by City
          </h3>
          {topCities.length === 0 ? (
            <div className="text-xs text-zinc-600 py-4">
              No leads yet. Start discovering businesses.
            </div>
          ) : (
            <div className="space-y-3">
              {topCities.map(([city, count]) => (
                <div key={city}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-zinc-300">{city}</span>
                    <span className="text-zinc-500 font-mono">{count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-900 border border-zinc-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-500 to-purple-500"
                      style={{
                        width: `${Math.round((count / maxCity) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
