"use client";

import { Lead, OutreachRecord } from "@/lib/types";
import {
  ArrowUpRight,
  CheckCircle2,
  Flame,
  Mail,
  Search,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import { DashboardTab, SystemConfigStatus } from "./Sidebar";

interface OverviewSectionProps {
  leads: Lead[];
  outreach: OutreachRecord[];
  config: SystemConfigStatus | null;
  onNavigate: (tab: DashboardTab) => void;
  onSendDigest: () => Promise<void>;
  sendingDigest: boolean;
  digestStatus: string | null;
}

export function OverviewSection({
  leads,
  outreach,
  config,
  onNavigate,
  onSendDigest,
  sendingDigest,
  digestStatus,
}: OverviewSectionProps) {
  const hotLeads = leads.filter((l) => l.priority === "hot");
  const warmLeads = leads.filter((l) => l.priority === "warm");
  const qualifiedLeads = leads.filter((l) => l.score >= 50);
  const convertedLeads = leads.filter((l) => l.crmStage === "converted");
  const pipelineValue = leads
    .filter((l) => l.crmStage !== "opted_out")
    .reduce((sum, l) => sum + (l.dealValue || 0), 0);

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="rounded-2xl border border-orange-500/20 bg-gradient-to-br from-[#131826] via-[#0e121d] to-[#1a100e] p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-orange-500/15 text-orange-300 border border-orange-500/30">
            <Sparkles className="h-3 w-3" />
            Automated Business Development Assistant
          </span>
          <h2 className="text-2xl font-bold text-white mt-2">
            MARSMENT LEAD GENERATOR
          </h2>
          <p className="text-sm text-zinc-400 mt-1 max-w-2xl">
            Scrape public search results for local businesses, audit their websites for
            missing enquiry forms &amp; mobile/SEO gaps, score buying intent out
            of 100, and prepare personalized outreach — 100% free.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            onClick={() => onNavigate("finder")}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500 text-white text-sm font-semibold shadow-lg shadow-orange-950/40 cursor-pointer"
          >
            <Search className="h-4 w-4" />
            Find New Leads
          </button>
          <button
            onClick={onSendDigest}
            disabled={sendingDigest}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-sm font-medium cursor-pointer disabled:opacity-60"
          >
            <Mail className="h-4 w-4 text-orange-400" />
            {sendingDigest ? "Sending..." : "Email Daily Digest"}
          </button>
        </div>
      </div>

      {digestStatus && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 px-4 py-3 text-sm text-zinc-200">
          {digestStatus}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-zinc-800 bg-[#0e1320] p-5">
          <div className="flex items-center justify-between text-zinc-400 text-xs font-medium">
            <span>Total Leads</span>
            <Users className="h-4 w-4 text-zinc-500" />
          </div>
          <div className="text-3xl font-bold text-white mt-2">
            {leads.length}
          </div>
          <p className="text-xs text-zinc-500 mt-1">
            {outreach.length} outreach records logged
          </p>
        </div>

        <div className="rounded-xl border border-orange-500/25 bg-[#0e1320] p-5">
          <div className="flex items-center justify-between text-orange-300 text-xs font-medium">
            <span>Qualified Leads (50+)</span>
            <Flame className="h-4 w-4 text-orange-400" />
          </div>
          <div className="text-3xl font-bold text-white mt-2">
            {qualifiedLeads.length}
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            <span className="text-orange-400 font-semibold">
              {hotLeads.length} Hot
            </span>{" "}
            (80–100) •{" "}
            <span className="text-amber-400 font-semibold">
              {warmLeads.length} Warm
            </span>{" "}
            (50–79)
          </p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-[#0e1320] p-5">
          <div className="flex items-center justify-between text-zinc-400 text-xs font-medium">
            <span>Converted Clients</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="text-3xl font-bold text-white mt-2">
            {convertedLeads.length}
          </div>
          <p className="text-xs text-zinc-500 mt-1">
            {leads.length
              ? `${Math.round((convertedLeads.length / leads.length) * 100)}% conversion rate`
              : "0% conversion rate"}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-[#0e1320] p-5">
          <div className="flex items-center justify-between text-zinc-400 text-xs font-medium">
            <span>Est. Pipeline Value</span>
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="text-3xl font-bold text-white mt-2">
            ₹{pipelineValue.toLocaleString("en-IN")}
          </div>
          <p className="text-xs text-zinc-500 mt-1">
            Based on active qualified deals
          </p>
        </div>
      </div>

      {/* Top Priority Leads + Heuristic Scoring Rubric */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl border border-zinc-800 bg-[#0e1320] p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-white">
                Top Priority Prospects
              </h3>
              <p className="text-xs text-zinc-500">
                Highest-scoring leads ready for personalized MarsMent outreach
              </p>
            </div>
            <button
              onClick={() => onNavigate("qualified")}
              className="text-xs font-medium text-orange-400 hover:text-orange-300 inline-flex items-center gap-1 cursor-pointer"
            >
              View all <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="space-y-3">
            {leads
              .slice()
              .sort((a, b) => b.score - a.score)
              .slice(0, 4)
              .map((lead) => (
                <div
                  key={lead.id}
                  className="rounded-xl border border-zinc-800/90 bg-zinc-950/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white text-sm">
                        {lead.name}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded-full ${
                          lead.priority === "hot"
                            ? "bg-red-500/20 text-red-300 border border-red-500/30"
                            : lead.priority === "warm"
                            ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                            : "bg-zinc-700/40 text-zinc-300"
                        }`}
                      >
                        {lead.priority} • {lead.score}/100
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-1">
                      {lead.category} • {lead.city} •{" "}
                      <span className="text-orange-300">
                        {lead.suggestedService}
                      </span>
                    </p>
                    {lead.audit?.issues?.length ? (
                      <p className="text-xs text-zinc-500 mt-1">
                        {lead.audit.issues.slice(0, 2).join(" • ")}
                      </p>
                    ) : null}
                  </div>
                  <button
                    onClick={() => onNavigate("assistant")}
                    className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-200 shrink-0 cursor-pointer"
                  >
                    Prepare Pitch
                  </button>
                </div>
              ))}
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-[#0e1320] p-5 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-white">
              100-Point Lead Scoring Rubric
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Initial heuristic weights for MarsMent qualification
            </p>
          </div>
          <div className="space-y-2 text-xs">
            {[
              ["No website", "+25"],
              ["Outdated website", "+20"],
              ["No enquiry form", "+15"],
              ["Poor mobile experience", "+15"],
              ["Weak SEO fundamentals", "+10"],
              ["Active business", "+10"],
              ["Contact details available", "+5"],
            ].map(([label, pts]) => (
              <div
                key={label}
                className="flex items-center justify-between py-1.5 border-b border-zinc-800/70 text-zinc-300"
              >
                <span>{label}</span>
                <span className="font-mono font-semibold text-orange-400">
                  {pts}
                </span>
              </div>
            ))}
          </div>
          <div className="pt-1 text-[11px] text-zinc-500 space-y-1">
            <div>
              <span className="text-red-400 font-semibold">Hot (80–100):</span>{" "}
              Prioritize personal outreach
            </div>
            <div>
              <span className="text-amber-400 font-semibold">Warm (50–79):</span>{" "}
              Investigate needs before contacting
            </div>
            <div>
              <span className="text-zinc-400 font-semibold">Cold (0–49):</span>{" "}
              Keep in database for later
            </div>
          </div>

          {!config?.smtp.configured && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] text-amber-200">
              Tip: Add <code className="font-mono">SMTP_USER</code>,{" "}
              <code className="font-mono">SMTP_APP_PASSWORD</code>, and your
              MarsMent links in <code className="font-mono">.env.local</code>{" "}
              to enable email alerts &amp; sending.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
