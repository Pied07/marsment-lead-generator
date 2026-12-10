"use client";

import { useState } from "react";
import { Lead, LeadPriority, LeadStatus, ServiceTrack } from "@/lib/types";
import { googleMapsSearchUrl } from "@/lib/maps-url";
import { leadBelongsToTrack } from "@/lib/lead-tracks";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Flame,
  Globe,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  Trash2,
} from "lucide-react";

interface QualifiedLeadsSectionProps {
  leads: Lead[];
  trackFilter?: ServiceTrack;
  onLeadsUpdated: (leads: Lead[]) => void;
  onSelectForPitch: (leadId: string) => void;
}

const LEAD_STATUS_OPTIONS: LeadStatus[] = [
  "New",
  "Contacted",
  "Didn't Connect",
  "Possibly a Lead",
  "Potential Client",
  "Not Interested",
  "Converted",
  "Opted Out",
];

export function QualifiedLeadsSection({
  leads,
  trackFilter,
  onLeadsUpdated,
  onSelectForPitch,
}: QualifiedLeadsSectionProps) {
  const [filter, setFilter] = useState<"all" | LeadPriority>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | LeadStatus>("all");
  const [search, setSearch] = useState("");
  const [copiedSheet, setCopiedSheet] = useState(false);
  const [enriching, setEnriching] = useState(false);
  const [enrichMessage, setEnrichMessage] = useState<string | null>(null);
  const [deletingAll, setDeletingAll] = useState(false);
  const [deleteAllMessage, setDeleteAllMessage] = useState<string | null>(null);

  const trackScoped = trackFilter
    ? leads.filter((l) => leadBelongsToTrack(l, trackFilter))
    : leads;

  const filtered = trackScoped
    .filter((l) => (filter === "all" ? true : l.priority === filter))
    .filter((l) =>
      statusFilter === "all" ? true : (l.leadStatus || "New") === statusFilter
    )
    .filter(
      (l) =>
        !search.trim() ||
        l.name.toLowerCase().includes(search.toLowerCase()) ||
        l.city.toLowerCase().includes(search.toLowerCase()) ||
        l.category.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => b.score - a.score);

  async function handleStatusChange(id: string, leadStatus: LeadStatus) {
    const res = await fetch("/api/leads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, leadStatus }),
    });
    const data = await res.json();
    if (res.ok && data.leads) onLeadsUpdated(data.leads);
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/leads?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (res.ok && data.leads) onLeadsUpdated(data.leads);
  }

  async function handleDeleteAll() {
    if (!window.confirm("Delete every lead saved in the database? This cannot be undone. Outreach history will be kept.")) return;
    setDeletingAll(true);
    setDeleteAllMessage(null);
    try {
      const response = await fetch("/api/leads?all=true", { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Failed to delete leads.");
      onLeadsUpdated(data.leads || []);
      setDeleteAllMessage(`Deleted ${data.deletedCount || 0} leads. Outreach history was kept.`);
    } catch (error) {
      setDeleteAllMessage(error instanceof Error ? error.message : "Failed to delete leads.");
    } finally {
      setDeletingAll(false);
    }
  }

  async function handleFindMissingWebsites() {
    setEnriching(true);
    setEnrichMessage(null);
    try {
      const response = await fetch("/api/leads/enrich", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Website lookup failed.");
      onLeadsUpdated(data.leads);
      setEnrichMessage(
        `Found ${data.websiteCount} websites and refreshed details for ${data.enrichedCount} of ${data.checkedCount} leads.`
      );
    } catch (error) {
      setEnrichMessage(error instanceof Error ? error.message : "Website lookup failed.");
    } finally {
      setEnriching(false);
    }
  }

  function handleCopyForGoogleSheets() {
    const headers = [
      "Business Name",
      "Status",
      "Track",
      "Score",
      "Priority",
      "Category",
      "City",
      "Address",
      "Google Maps URL",
      "Phone",
      "Email",
      "Website",
      "Suggested Service",
      "SEO Score",
      "GEO Score",
      "GMB Score",
      "Issues",
    ];
    const rows = filtered.map((l) => [
      l.name,
      l.leadStatus || "New",
      l.primaryTrack === "digital_marketing" ? "Digital Marketing" : "Website",
      l.score,
      l.priority.toUpperCase(),
      l.category,
      l.city,
      l.address,
      l.mapsUrl || googleMapsSearchUrl(l.name, l.city),
      l.phone || "",
      l.email || "",
      l.website || "",
      l.suggestedService,
      l.audit?.marketing?.seoScore ?? "",
      l.audit?.marketing?.geoScore ?? "",
      l.audit?.marketing?.gmbScore ?? "",
      [
        ...(l.audit?.issues || []),
        ...(l.audit?.marketing?.marketingIssues || []),
      ].join(" | "),
    ]);
    const tsv = [headers, ...rows]
      .map((r) => r.map((v) => String(v).replace(/\t|\n/g, " ")).join("\t"))
      .join("\n");
    navigator.clipboard.writeText(tsv);
    setCopiedSheet(true);
    setTimeout(() => setCopiedSheet(false), 2000);
  }

  const exportUrl = trackFilter
    ? `/api/leads/export?track=${trackFilter}`
    : "/api/leads/export";

  const title =
    trackFilter === "website"
      ? "Website Development Leads"
      : trackFilter === "digital_marketing"
      ? "Digital Marketing Leads (SEO • GEO • GMB)"
      : "All Leads History & Export";

  const subtitle =
    trackFilter === "website"
      ? "Businesses with no website, outdated layout, missing enquiry forms, or poor mobile experience."
      : trackFilter === "digital_marketing"
      ? "Businesses with an existing website that suffer from low SEO, weak GEO/local schema, or poor GMB signals."
      : "Complete real-data lead history with Status tracking and one-click Google Sheets export.";

  return (
    <div className="min-h-0 flex flex-col gap-6 lg:h-full">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">{title}</h2>
          <p className="text-sm text-zinc-400 mt-0.5">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!trackFilter && (
            <button
              type="button"
              onClick={handleDeleteAll}
              disabled={deletingAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 text-xs font-medium text-red-200 disabled:opacity-60"
            >
              {deletingAll ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
              {deletingAll ? "Deleting leads..." : "Delete All Leads"}
            </button>
          )}
          {trackScoped.some((lead) => !lead.website?.trim()) && (
            <button
              type="button"
              onClick={handleFindMissingWebsites}
              disabled={enriching}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-orange-500/40 bg-orange-500/10 hover:bg-orange-500/20 text-xs font-medium text-orange-200 disabled:opacity-60"
            >
              {enriching ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Globe className="h-3.5 w-3.5" />
              )}
              {enriching ? "Searching websites..." : "Find missing websites & contacts"}
            </button>
          )}
          <button
            type="button"
            onClick={handleCopyForGoogleSheets}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-xs font-medium text-zinc-200 cursor-pointer"
          >
            {copiedSheet ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-emerald-400" />
            )}
            {copiedSheet ? "Copied! Paste in Google Sheets" : "Copy for Google Sheets"}
          </button>

          <a
            href={exportUrl}
            download
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
          >
            <Download className="h-3.5 w-3.5" />
            Export Google Sheet (.CSV)
          </a>
        </div>
      </div>

      {enrichMessage && (
        <div className="rounded-lg border border-zinc-800 bg-[#0e1320] px-3 py-2 text-xs text-zinc-300">
          {enrichMessage}
        </div>
      )}

      {deleteAllMessage && (
        <div role="status" className="rounded-lg border border-zinc-800 bg-[#0e1320] px-3 py-2 text-xs text-zinc-300">
          {deleteAllMessage}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by business name, city, or category..."
          className="flex-1 rounded-xl border border-zinc-800 bg-[#0e1320] px-4 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
        />

        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "all" | LeadStatus)
          }
          className="rounded-xl border border-zinc-800 bg-[#0e1320] px-3 py-2.5 text-xs font-medium text-zinc-200 focus:border-orange-500 focus:outline-none"
        >
          <option value="all">All Statuses</option>
          {LEAD_STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <div className="flex flex-wrap gap-1.5 items-center">
          {(["all", "hot", "warm", "cold"] as const).map((tier) => (
            <button
              key={tier}
              onClick={() => setFilter(tier)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold uppercase cursor-pointer ${
                filter === tier
                  ? "bg-orange-500/20 text-orange-300 border border-orange-500/40"
                  : "bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200"
              }`}
            >
              {tier}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:pr-2">
        <div className="grid grid-cols-1 gap-4">
        {filtered.map((lead) => {
          const mkt = lead.audit?.marketing;
          const issuesList =
            trackFilter === "digital_marketing"
              ? mkt?.marketingIssues?.length
                ? mkt.marketingIssues
                : ["Low local SEO / GEO / GMB visibility"]
              : lead.audit?.issues?.length
              ? lead.audit.issues
              : lead.website
              ? ["Website audit pending"]
              : ["No official website"];

          return (
            <div
              key={lead.id}
              className="rounded-xl border border-zinc-800 bg-[#0e1320] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="text-base font-bold text-white">
                    {lead.name}
                  </h3>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase ${
                      lead.priority === "hot"
                        ? "bg-red-500/20 text-red-300 border border-red-500/30"
                        : lead.priority === "warm"
                        ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                        : "bg-zinc-800 text-zinc-400"
                    }`}
                  >
                    <Flame className="h-3 w-3" />
                    {lead.priority} • {lead.score}/100
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${
                      (trackFilter || lead.primaryTrack) === "digital_marketing"
                        ? "bg-purple-500/15 text-purple-300 border-purple-500/30"
                        : "bg-blue-500/15 text-blue-300 border-blue-500/30"
                    }`}
                  >
                    {(trackFilter || lead.primaryTrack) === "digital_marketing"
                      ? "Digital Marketing"
                      : "Website"}
                  </span>
                  <span className="text-xs text-zinc-500">
                    {lead.category} • {lead.city}
                  </span>
                </div>

                <div className="text-xs text-orange-300 font-medium">
                  Suggested service: {lead.suggestedService}
                </div>

                {/* Marketing SEO / GEO / GMB pills when available */}
                {mkt && (
                  <div className="flex flex-wrap gap-2 text-[11px]">
                    <span className="px-2 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-zinc-300">
                      SEO: <strong className="text-orange-300">{mkt.seoScore}/100</strong>
                    </span>
                    <span className="px-2 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-zinc-300">
                      GEO: <strong className="text-orange-300">{mkt.geoScore}/100</strong>
                    </span>
                    <span className="px-2 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-zinc-300">
                      GMB: <strong className="text-orange-300">{mkt.gmbScore}/100</strong>
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {issuesList.map((issue) => (
                    <span
                      key={issue}
                      className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-300"
                    >
                      {issue}
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-400 pt-1">
                  {lead.address && (
                    <span className="flex items-center gap-1 max-w-xl">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-orange-400" />
                      {lead.address}
                    </span>
                  )}
                  <a
                    href={lead.mapsUrl || googleMapsSearchUrl(lead.name, lead.city)}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-sky-400 hover:underline"
                  >
                    <MapPin className="h-3.5 w-3.5" /> Google Maps
                  </a>
                  {lead.email && (
                    <span className="flex items-center gap-1 text-emerald-400">
                      <Mail className="h-3.5 w-3.5" />
                      {lead.email}
                    </span>
                  )}
                  {lead.phone && (
                    <span className="flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5 text-zinc-500" />
                      {lead.phone}
                    </span>
                  )}
                  {lead.website && (
                    <a
                      href={lead.website}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1 text-orange-400 hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Website
                    </a>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
                <select
                  value={lead.leadStatus || "New"}
                  onChange={(e) =>
                    handleStatusChange(lead.id, e.target.value as LeadStatus)
                  }
                  aria-label="Lead Status"
                  className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-xs font-medium text-zinc-200 focus:border-orange-500 focus:outline-none cursor-pointer"
                >
                  {LEAD_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>

                <button
                  onClick={() => onSelectForPitch(lead.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500 text-xs font-semibold text-white cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  AI Pitch
                </button>
                <button
                  onClick={() => handleDelete(lead.id)}
                  title="Remove lead"
                  className="p-2 rounded-lg border border-zinc-800 bg-zinc-900 hover:bg-red-950/50 hover:border-red-500/30 text-zinc-400 hover:text-red-300 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="rounded-xl border border-zinc-800 bg-[#0e1320] p-8 text-center text-sm text-zinc-500">
            No real leads in this section yet. Run Lead Finder or Cron
            Discovery to fetch live businesses.
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
