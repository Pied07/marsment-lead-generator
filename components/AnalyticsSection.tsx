"use client";

import { Lead, OutreachRecord } from "@/lib/types";
import { leadBelongsToTrack } from "@/lib/lead-tracks";
import {
  BarChart3,
  IndianRupee,
  Megaphone,
  MessageSquare,
  MonitorSmartphone,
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

  const websiteLeads = leads.filter((l) => leadBelongsToTrack(l, "website"));
  const marketingLeads = leads.filter(
    (l) => leadBelongsToTrack(l, "digital_marketing")
  );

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

  const avgScore =
    leads.length > 0
      ? Math.round(leads.reduce((s, l) => s + l.score, 0) / leads.length)
      : 0;

  // Status breakdown
  const statusBreakdown = leads.reduce<Record<string, number>>((acc, l) => {
    const st = l.leadStatus || "New";
    acc[st] = (acc[st] || 0) + 1;
    return acc;
  }, {});

  // Category breakdown
  const categoryBreakdown = leads.reduce<Record<string, number>>((acc, l) => {
    acc[l.category] = (acc[l.category] || 0) + 1;
    return acc;
  }, {});

  // City breakdown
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
  const statusEntries = Object.entries(statusBreakdown).sort(
    (a, b) => b[1] - a[1]
  );

  const maxCat = Math.max(...topCategories.map((c) => c[1]), 1);
  const maxCity = Math.max(...topCities.map((c) => c[1]), 1);
  const maxStatus = Math.max(...statusEntries.map((s) => s[1]), 1);

  // Average digital marketing scores
  const auditedWithMarketing = leads.filter((l) => l.audit?.marketing);
  const avgSeo =
    auditedWithMarketing.length > 0
      ? Math.round(
          auditedWithMarketing.reduce(
            (s, l) => s + (l.audit?.marketing?.seoScore || 0),
            0
          ) / auditedWithMarketing.length
        )
      : null;
  const avgGeo =
    auditedWithMarketing.length > 0
      ? Math.round(
          auditedWithMarketing.reduce(
            (s, l) => s + (l.audit?.marketing?.geoScore || 0),
            0
          ) / auditedWithMarketing.length
        )
      : null;
  const avgGmb =
    auditedWithMarketing.length > 0
      ? Math.round(
          auditedWithMarketing.reduce(
            (s, l) => s + (l.audit?.marketing?.gmbScore || 0),
            0
          ) / auditedWithMarketing.length
        )
      : null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white">Analytics</h2>
        <p className="text-sm text-zinc-400 mt-0.5">
          Conversion rates, pipeline revenue, digital marketing health, and
          outreach performance across both service tracks.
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
            label: "Reply Rate",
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

      {/* Track Split + Pipeline */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-blue-500/20 bg-[#0e1320] p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-blue-300 mb-3">
            <MonitorSmartphone className="h-4 w-4" />
            Website Development Leads
          </div>
          <div className="text-3xl font-bold text-white">
            {websiteLeads.length}
          </div>
          <div className="mt-3 space-y-1.5 text-xs text-zinc-400">
            <div className="flex justify-between">
              <span>Hot</span>
              <span className="text-red-300 font-semibold">
                {websiteLeads.filter((l) => l.priority === "hot").length}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Warm</span>
              <span className="text-amber-300 font-semibold">
                {websiteLeads.filter((l) => l.priority === "warm").length}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Avg Score</span>
              <span className="text-orange-300 font-semibold">
                {websiteLeads.length
                  ? Math.round(
                      websiteLeads.reduce((s, l) => s + l.score, 0) /
                        websiteLeads.length
                    )
                  : 0}
                /100
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-purple-500/20 bg-[#0e1320] p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-purple-300 mb-3">
            <Megaphone className="h-4 w-4" />
            Digital Marketing Leads
          </div>
          <div className="text-3xl font-bold text-white">
            {marketingLeads.length}
          </div>
          <div className="mt-3 space-y-1.5 text-xs text-zinc-400">
            <div className="flex justify-between">
              <span>Avg SEO Health</span>
              <span className="text-purple-300 font-semibold">
                {avgSeo !== null ? `${avgSeo}/100` : "N/A"}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Avg GEO Health</span>
              <span className="text-purple-300 font-semibold">
                {avgGeo !== null ? `${avgGeo}/100` : "N/A"}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Avg GMB Health</span>
              <span className="text-purple-300 font-semibold">
                {avgGmb !== null ? `${avgGmb}/100` : "N/A"}
              </span>
            </div>
          </div>
        </div>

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
                label: "Converted",
                value: convertedValue,
                bar: totalPipelineValue
                  ? Math.round((convertedValue / totalPipelineValue) * 100)
                  : 0,
                color: "bg-emerald-500",
              },
              {
                label: "Active",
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
      </div>

      {/* Status + Category + City Charts */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-zinc-800 bg-[#0e1320] p-5">
          <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-4">
            Leads by Status
          </h3>
          {statusEntries.length === 0 ? (
            <div className="text-xs text-zinc-600 py-4">No leads yet.</div>
          ) : (
            <div className="space-y-2.5">
              {statusEntries.map(([status, count]) => (
                <div key={status}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-zinc-300">{status}</span>
                    <span className="text-zinc-500 font-mono">{count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-900 border border-zinc-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-500"
                      style={{
                        width: `${Math.round((count / maxStatus) * 100)}%`,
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
            Leads by Category
          </h3>
          {topCategories.length === 0 ? (
            <div className="text-xs text-zinc-600 py-4">
              No leads yet. Run discovery to get real data.
            </div>
          ) : (
            <div className="space-y-2.5">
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
                      className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500"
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
              No leads yet. Run discovery to get real data.
            </div>
          ) : (
            <div className="space-y-2.5">
              {topCities.map(([city, count]) => (
                <div key={city}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-zinc-300">{city}</span>
                    <span className="text-zinc-500 font-mono">{count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-900 border border-zinc-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-purple-500 to-pink-500"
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
