"use client";

import { useState } from "react";
import { Lead, ScoreBreakdown, WebsiteAudit } from "@/lib/types";
import {
  AlertTriangle,
  CheckCircle2,
  Globe,
  Loader2,
  ShieldCheck,
  ShieldAlert,
  Smartphone,
} from "lucide-react";

interface AuditorSectionProps {
  leads: Lead[];
  onLeadsUpdated: (leads: Lead[]) => void;
}

export function AuditorSection({ leads, onLeadsUpdated }: AuditorSectionProps) {
  const [urlInput, setUrlInput] = useState("");
  const [selectedLeadId, setSelectedLeadId] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [auditResult, setAuditResult] = useState<WebsiteAudit | null>(null);
  const [scoreResult, setScoreResult] = useState<{
    score: number;
    priority: string;
    breakdown: ScoreBreakdown;
    suggestedService: string;
  } | null>(null);

  async function runAudit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: urlInput,
          leadId: selectedLeadId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Audit failed");

      setAuditResult(data.audit);
      if (data.lead && data.leads) {
        onLeadsUpdated(data.leads);
        setScoreResult({
          score: data.lead.score,
          priority: data.lead.priority,
          breakdown: data.lead.scoreBreakdown,
          suggestedService: data.lead.suggestedService,
        });
      } else if (data.scoring) {
        setScoreResult(data.scoring);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to audit website");
    } finally {
      setLoading(false);
    }
  }

  function handleSelectLead(id: string) {
    setSelectedLeadId(id);
    const lead = leads.find((l) => l.id === id);
    if (lead) {
      setUrlInput(lead.website || "");
      setAuditResult(lead.audit);
      setScoreResult({
        score: lead.score,
        priority: lead.priority,
        breakdown: lead.scoreBreakdown,
        suggestedService: lead.suggestedService,
      });
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white">
          AI Website &amp; Digital Marketing Auditor
        </h2>
        <p className="text-sm text-zinc-400 mt-0.5">
          Inspect any business website for technical gaps (SSL, mobile, enquiry
          forms) AND digital marketing health (SEO, GEO local schema, GMB/Maps
          signals).
        </p>
      </div>

      <form
        onSubmit={runAudit}
        className="rounded-xl border border-zinc-800 bg-[#0e1320] p-5 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Or Pick a Saved Lead
            </label>
            <select
              value={selectedLeadId}
              onChange={(e) => handleSelectLead(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
            >
              <option value="">— Custom URL Audit —</option>
              {leads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.city}) — {l.score}/100
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Website URL
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://example.com"
                className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Globe className="h-4 w-4" />
                )}
                Run Audit
              </button>
            </div>
          </div>
        </div>
      </form>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {auditResult && scoreResult && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-xl border border-zinc-800 bg-[#0e1320] p-5 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-white">
                  Website &amp; Marketing Audit
                </h3>
                <p className="text-xs text-zinc-400 break-all">
                  {auditResult.url || "No website"}
                </p>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-bold uppercase bg-orange-500/20 text-orange-300 border border-orange-500/30">
                {scoreResult.priority} • {scoreResult.score}/100
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3">
                <div className="text-zinc-500">SSL / HTTPS</div>
                <div className="mt-1 font-semibold flex items-center gap-1">
                  {auditResult.hasSsl ? (
                    <span className="text-emerald-400 flex items-center gap-1">
                      <ShieldCheck className="h-3.5 w-3.5" /> Secure
                    </span>
                  ) : (
                    <span className="text-red-400 flex items-center gap-1">
                      <ShieldAlert className="h-3.5 w-3.5" /> Missing
                    </span>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3">
                <div className="text-zinc-500">Mobile Viewport</div>
                <div className="mt-1 font-semibold flex items-center gap-1">
                  {auditResult.mobileResponsive ? (
                    <span className="text-emerald-400 flex items-center gap-1">
                      <Smartphone className="h-3.5 w-3.5" /> Responsive
                    </span>
                  ) : (
                    <span className="text-red-400">Poor / None</span>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3">
                <div className="text-zinc-500">Enquiry Form</div>
                <div className="mt-1 font-semibold">
                  {auditResult.hasEnquiryForm ? (
                    <span className="text-emerald-400">Detected</span>
                  ) : (
                    <span className="text-red-400">Missing</span>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3">
                <div className="text-zinc-500">Load Time</div>
                <div className="mt-1 font-semibold text-zinc-200">
                  {auditResult.loadTimeMs
                    ? `${(auditResult.loadTimeMs / 1000).toFixed(2)}s`
                    : "Unreachable"}
                </div>
              </div>
            </div>

            {auditResult.marketing && (
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="rounded-lg border border-purple-500/20 bg-purple-500/5 p-3">
                  <div className="text-zinc-400">SEO Health</div>
                  <div className="text-lg font-bold text-white mt-0.5">
                    {auditResult.marketing.seoScore}/100
                  </div>
                </div>
                <div className="rounded-lg border border-purple-500/20 bg-purple-500/5 p-3">
                  <div className="text-zinc-400">GEO / Local Schema</div>
                  <div className="text-lg font-bold text-white mt-0.5">
                    {auditResult.marketing.geoScore}/100
                  </div>
                </div>
                <div className="rounded-lg border border-purple-500/20 bg-purple-500/5 p-3">
                  <div className="text-zinc-400">GMB / Maps Signals</div>
                  <div className="text-lg font-bold text-white mt-0.5">
                    {auditResult.marketing.gmbScore}/100
                  </div>
                </div>
              </div>
            )}

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">
                Detected Problems (Website + Marketing)
              </h4>
              {[
                ...auditResult.issues,
                ...(auditResult.marketing?.marketingIssues || []),
              ].length ? (
                <ul className="space-y-1.5 text-xs">
                  {[
                    ...auditResult.issues,
                    ...(auditResult.marketing?.marketingIssues || []),
                  ].map((issue) => (
                    <li
                      key={issue}
                      className="flex items-center gap-2 text-amber-300"
                    >
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      {issue}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-xs text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4" />
                  No major technical or marketing issues detected.
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-zinc-800/80 text-xs text-zinc-400 space-y-1">
              <div>
                <span className="text-zinc-500">Public Emails Found:</span>{" "}
                {auditResult.extractedEmails.length
                  ? auditResult.extractedEmails.join(", ")
                  : "None publicly listed"}
              </div>
              <div>
                <span className="text-zinc-500">Public Phones Found:</span>{" "}
                {auditResult.extractedPhones.length
                  ? auditResult.extractedPhones.join(", ")
                  : "None publicly listed"}
              </div>
            </div>
          </div>

          {/* Score Breakdown */}
          <div className="rounded-xl border border-zinc-800 bg-[#0e1320] p-5 space-y-3">
            <h3 className="text-base font-semibold text-white">
              Score Breakdown
            </h3>
            <p className="text-xs text-orange-300 font-medium">
              Suggested: {scoreResult.suggestedService}
            </p>
            <div className="space-y-2 text-xs">
              {[
                ["No website", scoreResult.breakdown.noWebsite, 25],
                ["Outdated website", scoreResult.breakdown.outdatedWebsite, 20],
                ["No enquiry form", scoreResult.breakdown.noEnquiryForm, 15],
                ["Poor mobile experience", scoreResult.breakdown.poorMobile, 15],
                ["Weak SEO fundamentals", scoreResult.breakdown.weakSeo, 10],
                ["Active business", scoreResult.breakdown.activeBusiness, 10],
                [
                  "Contact details available",
                  scoreResult.breakdown.contactAvailable,
                  5,
                ],
              ].map(([label, val, max]) => (
                <div
                  key={String(label)}
                  className="flex items-center justify-between py-1.5 border-b border-zinc-800/70"
                >
                  <span className="text-zinc-300">{label}</span>
                  <span className="font-mono text-orange-400 font-semibold">
                    +{val} / {max}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
