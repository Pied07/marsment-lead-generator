"use client";

import { useEffect, useState } from "react";
import { Lead, OutreachRecord } from "@/lib/types";
import { Check, Copy, Loader2, MailPlus, Send, Sparkles } from "lucide-react";

interface SalesAssistantSectionProps {
  leads: Lead[];
  selectedLeadId: string;
  onSelectLeadId: (id: string) => void;
  onLeadsUpdated: (leads: Lead[]) => void;
  onOutreachUpdated: (records: OutreachRecord[]) => void;
}

export function SalesAssistantSection({
  leads,
  selectedLeadId,
  onSelectLeadId,
  onLeadsUpdated,
  onOutreachUpdated,
}: SalesAssistantSectionProps) {
  const lead = leads.find((l) => l.id === selectedLeadId) || leads[0] || null;
  const [tone, setTone] = useState<"consultative" | "direct" | "friendly">(
    "consultative"
  );
  const [subject, setSubject] = useState(lead?.pitchSubject || "");
  const [body, setBody] = useState(lead?.pitchBody || "");
  const [recipientEmail, setRecipientEmail] = useState(lead?.email || "");
  const [generating, setGenerating] = useState(false);
  const [sending, setSending] = useState(false);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (lead) {
      setSubject(lead.pitchSubject);
      setBody(lead.pitchBody);
      setRecipientEmail(lead.email || "");
      setFeedback(null);
    }
  }, [lead?.id]);

  async function handleRegenerate() {
    if (!lead) return;
    setGenerating(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/pitch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId: lead.id, tone, saveToLead: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate pitch");
      setSubject(data.pitch.subject);
      setBody(data.pitch.body);
      if (data.leads) onLeadsUpdated(data.leads);
      setFeedback(`Generated personalized pitch via ${data.pitch.source}.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Generation failed");
    } finally {
      setGenerating(false);
    }
  }

  async function handleQueue(sendNow: boolean) {
    if (!lead) return;
    setSending(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/outreach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: sendNow ? "approve_and_send" : "queue",
          leadId: lead.id,
          channel: "email",
          subject,
          messageBody: body,
          recipientEmail: recipientEmail.trim() || null,
        }),
      });
      const data = await res.json();
      if (data.records) onOutreachUpdated(data.records);
      if (data.leads) onLeadsUpdated(data.leads);
      if (!res.ok) throw new Error(data.error || "Outreach failed");

      setFeedback(
        sendNow
          ? "Email approved & sent successfully!"
          : "Queued in Outreach Manager for manual approval."
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Action failed");
    } finally {
      setSending(false);
    }
  }

  function handleCopy() {
    navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white">AI Sales Assistant</h2>
        <p className="text-sm text-zinc-400 mt-0.5">
          Generate a tailored sales pitch for each prospect based on their real
          audited website issues (uses local Ollama or built-in heuristic AI).
        </p>
      </div>

      {!lead ? (
        <div className="rounded-xl border border-zinc-800 bg-[#0e1320] p-8 text-center text-sm text-zinc-500">
          Add or discover a lead first to generate a personalized sales pitch.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="rounded-xl border border-zinc-800 bg-[#0e1320] p-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Select Prospect
              </label>
              <select
                value={lead.id}
                onChange={(e) => onSelectLeadId(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
              >
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({l.score}/100)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Pitch Tone
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(["consultative", "direct", "friendly"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTone(t)}
                    className={`py-1.5 rounded-lg text-xs font-medium capitalize cursor-pointer ${
                      tone === t
                        ? "bg-orange-500/20 text-orange-300 border border-orange-500/40"
                        : "bg-zinc-900 text-zinc-400 border border-zinc-800"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={handleRegenerate}
              disabled={generating}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4 text-orange-400" />
              )}
              Regenerate AI Pitch
            </button>

            <div className="pt-2 border-t border-zinc-800 text-xs space-y-1.5">
              <div className="text-zinc-500 font-semibold uppercase">
                Audited Problems Used
              </div>
              {(lead.audit?.issues?.length
                ? lead.audit.issues
                : ["No official website found"]
              ).map((i) => (
                <div key={i} className="text-zinc-300">
                  • {i}
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2 rounded-xl border border-zinc-800 bg-[#0e1320] p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">
                  Recipient Email (verified public contact)
                </label>
                <input
                  type="email"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  placeholder="No public email found — enter manually if known"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">
                  Email Subject
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1">
                Personalized Message
              </label>
              <textarea
                rows={11}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 p-3 text-sm text-zinc-100 leading-relaxed focus:border-orange-500 focus:outline-none"
              />
            </div>

            {feedback && (
              <div className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-zinc-200">
                {feedback}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-xs font-medium text-zinc-200 cursor-pointer"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? "Copied" : "Copy Pitch"}
              </button>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => handleQueue(false)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                >
                  <MailPlus className="h-3.5 w-3.5 text-orange-400" />
                  Queue for Approval
                </button>
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => handleQueue(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  Approve &amp; Send Email
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
