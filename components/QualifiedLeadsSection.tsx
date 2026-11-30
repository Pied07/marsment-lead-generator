"use client";

import { useState } from "react";
import { Lead, LeadPriority } from "@/lib/types";
import { ExternalLink, Flame, Mail, Phone, Sparkles, Trash2 } from "lucide-react";

interface QualifiedLeadsSectionProps {
  leads: Lead[];
  onLeadsUpdated: (leads: Lead[]) => void;
  onSelectForPitch: (leadId: string) => void;
}

export function QualifiedLeadsSection({
  leads,
  onLeadsUpdated,
  onSelectForPitch,
}: QualifiedLeadsSectionProps) {
  const [filter, setFilter] = useState<"all" | LeadPriority>("all");
  const [search, setSearch] = useState("");

  const filtered = leads
    .filter((l) => (filter === "all" ? true : l.priority === filter))
    .filter(
      (l) =>
        !search.trim() ||
        l.name.toLowerCase().includes(search.toLowerCase()) ||
        l.city.toLowerCase().includes(search.toLowerCase()) ||
        l.category.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => b.score - a.score);

  async function handleDelete(id: string) {
    const res = await fetch(`/api/leads?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (res.ok && data.leads) onLeadsUpdated(data.leads);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Qualified Leads</h2>
          <p className="text-sm text-zinc-400 mt-0.5">
            Prioritized prospects scored by website gaps, enquiry readiness, and
            contact availability.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(["all", "hot", "warm", "cold"] as const).map((tier) => (
            <button
              key={tier}
              onClick={() => setFilter(tier)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase cursor-pointer ${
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

      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Filter by business name, city, or category..."
        className="w-full rounded-xl border border-zinc-800 bg-[#0e1320] px-4 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
      />

      <div className="grid grid-cols-1 gap-4">
        {filtered.map((lead) => (
          <div
            key={lead.id}
            className="rounded-xl border border-zinc-800 bg-[#0e1320] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
          >
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h3 className="text-base font-bold text-white">{lead.name}</h3>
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
                <span className="text-xs text-zinc-500">
                  {lead.category} • {lead.city}
                </span>
              </div>

              <div className="text-xs text-orange-300 font-medium">
                Suggested service: {lead.suggestedService}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(lead.audit?.issues?.length
                  ? lead.audit.issues
                  : lead.website
                  ? ["Audit pending"]
                  : ["No official website"]
                ).map((issue) => (
                  <span
                    key={issue}
                    className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-300"
                  >
                    {issue}
                  </span>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-400 pt-1">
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

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => onSelectForPitch(lead.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500 text-xs font-semibold text-white cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                AI Pitch &amp; Outreach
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
        ))}

        {filtered.length === 0 && (
          <div className="rounded-xl border border-zinc-800 bg-[#0e1320] p-8 text-center text-sm text-zinc-500">
            No leads match this filter yet. Use Lead Finder to discover
            businesses.
          </div>
        )}
      </div>
    </div>
  );
}
