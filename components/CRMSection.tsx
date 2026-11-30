"use client";

import { useState } from "react";
import { Lead, CrmStage } from "@/lib/types";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  IndianRupee,
  Loader2,
  StickyNote,
} from "lucide-react";

interface CRMSectionProps {
  leads: Lead[];
  onLeadsUpdated: (leads: Lead[]) => void;
}

const STAGES: { id: CrmStage; label: string; color: string }[] = [
  { id: "new", label: "New", color: "zinc" },
  { id: "qualified", label: "Qualified", color: "blue" },
  { id: "contacted", label: "Contacted", color: "amber" },
  { id: "replied", label: "Replied", color: "orange" },
  { id: "meeting", label: "Meeting", color: "purple" },
  { id: "converted", label: "Converted", color: "emerald" },
  { id: "opted_out", label: "Opted Out", color: "red" },
];

const STAGE_HEADER_STYLES: Record<CrmStage, string> = {
  new: "text-zinc-300 border-zinc-700",
  qualified: "text-blue-300 border-blue-700",
  contacted: "text-amber-300 border-amber-700",
  replied: "text-orange-300 border-orange-700",
  meeting: "text-purple-300 border-purple-700",
  converted: "text-emerald-300 border-emerald-700",
  opted_out: "text-red-300 border-red-700",
};

export function CRMSection({ leads, onLeadsUpdated }: CRMSectionProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [editNotes, setEditNotes] = useState("");
  const [editFollowUp, setEditFollowUp] = useState("");
  const [editDealValue, setEditDealValue] = useState<number>(0);

  async function handleStageChange(lead: Lead, stage: CrmStage) {
    setSavingId(lead.id);
    try {
      const res = await fetch("/api/leads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: lead.id, crmStage: stage }),
      });
      const data = await res.json();
      if (res.ok && data.leads) onLeadsUpdated(data.leads);
    } finally {
      setSavingId(null);
    }
  }

  function beginEdit(lead: Lead) {
    setEditingId(lead.id);
    setEditNotes(lead.notes);
    setEditFollowUp(lead.followUpDate || "");
    setEditDealValue(lead.dealValue);
  }

  async function saveEdit(leadId: string) {
    setSavingId(leadId);
    try {
      const res = await fetch("/api/leads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: leadId,
          notes: editNotes,
          followUpDate: editFollowUp || null,
          dealValue: editDealValue,
        }),
      });
      const data = await res.json();
      if (res.ok && data.leads) onLeadsUpdated(data.leads);
    } finally {
      setSavingId(null);
      setEditingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white">CRM Pipeline</h2>
        <p className="text-sm text-zinc-400 mt-0.5">
          Manage deal stages, deal values, follow-up dates, and notes for every
          prospect. Drag stages or use the dropdown to advance leads.
        </p>
      </div>

      {/* Kanban Columns */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
        {STAGES.filter((s) => s.id !== "opted_out").map((stage) => {
          const stageLeads = leads
            .filter((l) => l.crmStage === stage.id)
            .sort((a, b) => b.score - a.score);

          const columnValue = stageLeads.reduce(
            (sum, l) => sum + (l.dealValue || 0),
            0
          );

          return (
            <div
              key={stage.id}
              className="rounded-xl border border-zinc-800 bg-[#0e1320] flex flex-col min-h-[180px]"
            >
              <div
                className={`flex items-center justify-between px-4 py-3 border-b border-zinc-800 ${STAGE_HEADER_STYLES[stage.id]}`}
              >
                <span className="text-xs font-bold uppercase tracking-wider">
                  {stage.label}
                </span>
                <div className="flex items-center gap-2 text-xs text-zinc-500">
                  <span>{stageLeads.length}</span>
                  {columnValue > 0 && (
                    <span className="text-emerald-400">
                      ₹{columnValue.toLocaleString("en-IN")}
                    </span>
                  )}
                </div>
              </div>

              <div className="p-3 space-y-2 flex-1">
                {stageLeads.map((lead) => (
                  <div
                    key={lead.id}
                    className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-white leading-tight">
                          {lead.name}
                        </div>
                        <div className="text-[11px] text-zinc-500 mt-0.5">
                          {lead.city} • {lead.score}/100
                        </div>
                      </div>
                      {savingId === lead.id && (
                        <Loader2 className="h-3.5 w-3.5 text-orange-400 animate-spin shrink-0" />
                      )}
                    </div>

                    {editingId === lead.id ? (
                      <div className="space-y-2">
                        <textarea
                          rows={2}
                          value={editNotes}
                          onChange={(e) => setEditNotes(e.target.value)}
                          placeholder="Notes..."
                          className="w-full rounded bg-zinc-900 border border-zinc-700 px-2 py-1 text-xs text-zinc-200 focus:border-orange-500 focus:outline-none"
                        />
                        <div className="flex gap-2">
                          <input
                            type="date"
                            value={editFollowUp}
                            onChange={(e) => setEditFollowUp(e.target.value)}
                            className="flex-1 rounded bg-zinc-900 border border-zinc-700 px-2 py-1 text-xs text-zinc-200 focus:border-orange-500 focus:outline-none"
                          />
                          <input
                            type="number"
                            value={editDealValue}
                            onChange={(e) =>
                              setEditDealValue(Number(e.target.value))
                            }
                            placeholder="Deal ₹"
                            className="w-20 rounded bg-zinc-900 border border-zinc-700 px-2 py-1 text-xs text-zinc-200 focus:border-orange-500 focus:outline-none"
                          />
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => saveEdit(lead.id)}
                            className="flex-1 py-1 rounded bg-orange-600 hover:bg-orange-500 text-white text-xs font-medium cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="flex-1 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="text-[11px] text-zinc-500 space-y-1">
                        {lead.notes && (
                          <div className="flex items-start gap-1">
                            <StickyNote className="h-3 w-3 shrink-0 mt-0.5" />
                            <span className="line-clamp-2">{lead.notes}</span>
                          </div>
                        )}
                        {lead.followUpDate && (
                          <div className="flex items-center gap-1 text-orange-400">
                            <Calendar className="h-3 w-3" />
                            Follow-up:{" "}
                            {new Date(lead.followUpDate).toLocaleDateString(
                              "en-IN",
                              { day: "numeric", month: "short" }
                            )}
                          </div>
                        )}
                        {lead.dealValue > 0 && (
                          <div className="flex items-center gap-1 text-emerald-400">
                            <IndianRupee className="h-3 w-3" />
                            ₹{lead.dealValue.toLocaleString("en-IN")}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-1.5 pt-1">
                      <select
                        value={lead.crmStage}
                        onChange={(e) =>
                          handleStageChange(lead, e.target.value as CrmStage)
                        }
                        className="flex-1 rounded bg-zinc-900 border border-zinc-800 px-1.5 py-1 text-[11px] text-zinc-300 focus:border-orange-500 focus:outline-none cursor-pointer"
                      >
                        {STAGES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                      <button
                        onClick={() => beginEdit(lead)}
                        className="p-1.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-zinc-200 cursor-pointer"
                        title="Edit notes and deal value"
                      >
                        <StickyNote className="h-3 w-3" />
                      </button>
                      {lead.crmStage !== "converted" && (
                        <button
                          onClick={() =>
                            handleStageChange(lead, "converted")
                          }
                          className="p-1.5 rounded bg-emerald-900/50 hover:bg-emerald-800/60 text-emerald-400 cursor-pointer"
                          title="Mark as Converted Client"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {stageLeads.length === 0 && (
                  <div className="py-4 text-[11px] text-zinc-600 text-center">
                    No leads in this stage
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Automation Flow Visual */}
      <div className="rounded-xl border border-zinc-800 bg-[#0e1320] p-5">
        <h3 className="text-sm font-semibold text-white mb-3">
          Full Automation Pipeline (n8n)
        </h3>
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-400">
          {[
            "Daily 9 AM Trigger",
            "OSM Discovery",
            "Website Audit",
            "AI Scoring",
            "Score ≥50?",
            "Pitch Generation",
            "CRM Save",
            "Manual Approval",
            "Send Outreach",
            "Track Replies",
          ].map((step, i, arr) => (
            <span key={step} className="flex items-center gap-1.5">
              <span className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300">
                {step}
              </span>
              {i < arr.length - 1 && (
                <ArrowRight className="h-3.5 w-3.5 text-orange-500 shrink-0" />
              )}
            </span>
          ))}
        </div>
        <p className="text-xs text-zinc-600 mt-3">
          Import <code className="font-mono text-orange-400">n8n/marsment-daily-workflow.json</code> into
          your self-hosted n8n instance to enable fully automated daily discovery.
        </p>
      </div>
    </div>
  );
}
