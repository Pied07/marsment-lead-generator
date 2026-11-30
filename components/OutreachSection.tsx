"use client";

import { useState } from "react";
import { Lead, OutreachRecord } from "@/lib/types";
import {
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  Reply,
  Send,
  XCircle,
} from "lucide-react";

interface OutreachSectionProps {
  leads: Lead[];
  outreach: OutreachRecord[];
  onLeadsUpdated: (leads: Lead[]) => void;
  onOutreachUpdated: (records: OutreachRecord[]) => void;
}

const STATUS_STYLES: Record<
  OutreachRecord["status"],
  { label: string; className: string }
> = {
  pending_approval: {
    label: "Pending Approval",
    className: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
  approved: {
    label: "Approved",
    className: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  },
  sent: {
    label: "Sent",
    className: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  replied: {
    label: "Replied ✦",
    className: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  },
  failed: {
    label: "Failed",
    className: "bg-red-500/15 text-red-300 border-red-500/30",
  },
};

const CHANNEL_ICONS: Record<
  OutreachRecord["channel"],
  React.ComponentType<{ className?: string }>
> = {
  email: Mail,
  whatsapp: MessageCircle,
  call: Phone,
};

export function OutreachSection({
  leads,
  outreach,
  onLeadsUpdated,
  onOutreachUpdated,
}: OutreachSectionProps) {
  const [loading, setLoading] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState<string | null>(null);
  const [digestSending, setDigestSending] = useState(false);

  async function handleAction(
    outreachId: string,
    action: "approve_and_send" | "mark_replied"
  ) {
    setLoading((p) => ({ ...p, [outreachId]: true }));
    setFeedback(null);
    try {
      const res = await fetch("/api/outreach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, outreachId }),
      });
      const data = await res.json();
      if (data.records) onOutreachUpdated(data.records);
      if (data.leads) onLeadsUpdated(data.leads);
      if (!res.ok)
        throw new Error(data.error || "Action failed");
      setFeedback(
        action === "mark_replied"
          ? "Marked as replied. Lead CRM stage updated."
          : "Email sent successfully!"
      );
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : "Action failed"
      );
    } finally {
      setLoading((p) => ({ ...p, [outreachId]: false }));
    }
  }

  async function handleSendDigest() {
    setDigestSending(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/outreach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send_digest" }),
      });
      const data = await res.json();
      setFeedback(
        data.sent
          ? "Daily digest email sent to your notification address!"
          : `Digest not sent: ${data.reason}`
      );
    } catch {
      setFeedback("Digest send failed");
    } finally {
      setDigestSending(false);
    }
  }

  const pending = outreach.filter((o) => o.status === "pending_approval");
  const others = outreach.filter((o) => o.status !== "pending_approval");

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Outreach Manager</h2>
          <p className="text-sm text-zinc-400 mt-0.5">
            Review and manually approve every outreach before it reaches a
            prospect. Track sent emails, replies, and follow-ups.
          </p>
        </div>
        <button
          onClick={handleSendDigest}
          disabled={digestSending}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-sm font-medium text-zinc-200 cursor-pointer disabled:opacity-60 shrink-0"
        >
          {digestSending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Mail className="h-4 w-4 text-orange-400" />
          )}
          Send Email Digest
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl border border-zinc-700 bg-zinc-900/80 px-4 py-3 text-sm text-zinc-200">
          {feedback}
        </div>
      )}

      {/* Pending Approval Section */}
      {pending.length > 0 && (
        <div className="rounded-xl border border-amber-500/25 bg-[#0e1320] p-5 space-y-4">
          <h3 className="text-sm font-semibold text-amber-300 flex items-center gap-2">
            <Clock className="h-4 w-4" />
            Pending Your Approval ({pending.length})
          </h3>
          <div className="space-y-3">
            {pending.map((rec) => {
              const ChannelIcon = CHANNEL_ICONS[rec.channel];
              const lead = leads.find((l) => l.id === rec.leadId);
              return (
                <div
                  key={rec.id}
                  className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ChannelIcon className="h-4 w-4 text-orange-400 shrink-0" />
                      <span className="font-semibold text-white text-sm">
                        {rec.leadName}
                      </span>
                      {lead && (
                        <span className="text-xs text-zinc-500">
                          {lead.city} • Score: {lead.score}/100
                        </span>
                      )}
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${STATUS_STYLES[rec.status].className}`}
                    >
                      {STATUS_STYLES[rec.status].label}
                    </span>
                  </div>

                  <div className="rounded-lg bg-zinc-900 border border-zinc-800 p-3 text-xs">
                    <div className="text-zinc-500 mb-1">
                      To: {rec.recipientEmail || "No email address"}
                    </div>
                    <div className="text-zinc-200 font-medium">
                      Subject: {rec.subject}
                    </div>
                    <pre className="whitespace-pre-wrap text-zinc-400 mt-2 font-sans">
                      {rec.body.length > 300
                        ? rec.body.slice(0, 300) + "…"
                        : rec.body}
                    </pre>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => handleAction(rec.id, "approve_and_send")}
                      disabled={loading[rec.id] || !rec.recipientEmail}
                      title={
                        !rec.recipientEmail
                          ? "No public email address available"
                          : ""
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                    >
                      {loading[rec.id] ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      Approve &amp; Send
                    </button>
                    {!rec.recipientEmail && (
                      <span className="text-xs text-zinc-500 self-center">
                        (No public email — use WhatsApp or Call)
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* All Outreach History */}
      <div className="rounded-xl border border-zinc-800 bg-[#0e1320] p-5 space-y-3">
        <h3 className="text-sm font-semibold text-white">
          Outreach History ({others.length})
        </h3>
        {others.length === 0 && outreach.length === 0 ? (
          <div className="py-6 text-sm text-center text-zinc-500">
            No outreach records yet. Use AI Sales Assistant to generate and
            queue personalized pitches.
          </div>
        ) : null}

        <div className="space-y-2">
          {others.map((rec) => {
            const ChannelIcon = CHANNEL_ICONS[rec.channel];
            const style = STATUS_STYLES[rec.status];
            return (
              <div
                key={rec.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5"
              >
                <div className="flex items-center gap-3">
                  <ChannelIcon className="h-4 w-4 text-zinc-500 shrink-0" />
                  <div>
                    <div className="text-sm font-medium text-white">
                      {rec.leadName}
                    </div>
                    <div className="text-xs text-zinc-500">
                      {rec.recipientEmail || "No email"} •{" "}
                      {new Date(rec.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                      })}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${style.className}`}
                  >
                    {style.label}
                  </span>
                  {rec.status === "sent" && (
                    <button
                      onClick={() => handleAction(rec.id, "mark_replied")}
                      disabled={loading[rec.id]}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-xs font-medium text-zinc-200 cursor-pointer"
                    >
                      <Reply className="h-3 w-3" />
                      Mark Replied
                    </button>
                  )}
                  {rec.status === "replied" && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  )}
                  {rec.status === "failed" && (
                    <XCircle className="h-4 w-4 text-red-400" />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
