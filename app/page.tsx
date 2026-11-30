"use client";

import { useCallback, useEffect, useState } from "react";
import { Lead, OutreachRecord } from "@/lib/types";
import { Sidebar, DashboardTab, SystemConfigStatus } from "@/components/Sidebar";
import { OverviewSection } from "@/components/OverviewSection";
import { LeadFinderSection } from "@/components/LeadFinderSection";
import { AuditorSection } from "@/components/AuditorSection";
import { QualifiedLeadsSection } from "@/components/QualifiedLeadsSection";
import { SalesAssistantSection } from "@/components/SalesAssistantSection";
import { OutreachSection } from "@/components/OutreachSection";
import { CRMSection } from "@/components/CRMSection";
import { AnalyticsSection } from "@/components/AnalyticsSection";
import { Loader2 } from "lucide-react";

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [outreach, setOutreach] = useState<OutreachRecord[]>([]);
  const [config, setConfig] = useState<SystemConfigStatus | null>(null);
  const [loading, setLoading] = useState(true);

  // AI Sales Assistant: selected lead cross-navigation
  const [selectedPitchLeadId, setSelectedPitchLeadId] = useState<string>("");

  // Email digest state
  const [sendingDigest, setSendingDigest] = useState(false);
  const [digestStatus, setDigestStatus] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [leadsRes, outreachRes, configRes] = await Promise.all([
        fetch("/api/leads"),
        fetch("/api/outreach"),
        fetch("/api/config"),
      ]);

      const leadsData = await leadsRes.json();
      const outreachData = await outreachRes.json();
      const configData = await configRes.json();

      if (leadsData.leads) setLeads(leadsData.leads);
      if (outreachData.records) setOutreach(outreachData.records);
      setConfig(configData);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSelectForPitch = useCallback(
    (leadId: string) => {
      setSelectedPitchLeadId(leadId);
      setActiveTab("assistant");
    },
    []
  );

  const handleSendDigest = useCallback(async () => {
    setSendingDigest(true);
    setDigestStatus(null);
    try {
      const res = await fetch("/api/outreach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send_digest" }),
      });
      const data = await res.json();
      setDigestStatus(
        data.sent
          ? `Daily digest sent to your notification email!`
          : `Email not sent: ${data.reason || "Check SMTP settings in .env.local"}`
      );
    } catch {
      setDigestStatus("Failed to send digest. Check SMTP config.");
    } finally {
      setSendingDigest(false);
    }
  }, []);

  const hotCount = leads.filter((l) => l.priority === "hot").length;
  const pendingOutreachCount = outreach.filter(
    (o) => o.status === "pending_approval"
  ).length;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#07090f]">
        <div className="flex flex-col items-center gap-4">
          <div className="relative h-14 w-14 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/marsment-logo.png"
              alt="MARSMENT"
              className="h-12 w-12 object-contain"
            />
          </div>
          <div className="flex items-center gap-2 text-sm text-zinc-400">
            <Loader2 className="h-4 w-4 animate-spin text-orange-400" />
            Loading MarsMent Lead Intelligence...
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row min-h-screen">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        hotCount={hotCount}
        pendingOutreachCount={pendingOutreachCount}
        config={config}
      />

      <main className="flex-1 overflow-auto">
        <div className="max-w-7xl mx-auto p-6 lg:p-8">
          {activeTab === "overview" && (
            <OverviewSection
              leads={leads}
              outreach={outreach}
              config={config}
              onNavigate={(tab) => setActiveTab(tab)}
              onSendDigest={handleSendDigest}
              sendingDigest={sendingDigest}
              digestStatus={digestStatus}
            />
          )}

          {activeTab === "finder" && (
            <LeadFinderSection onLeadsUpdated={setLeads} />
          )}

          {activeTab === "auditor" && (
            <AuditorSection leads={leads} onLeadsUpdated={setLeads} />
          )}

          {activeTab === "qualified" && (
            <QualifiedLeadsSection
              leads={leads}
              onLeadsUpdated={setLeads}
              onSelectForPitch={handleSelectForPitch}
            />
          )}

          {activeTab === "assistant" && (
            <SalesAssistantSection
              leads={leads}
              selectedLeadId={
                selectedPitchLeadId ||
                leads.slice().sort((a, b) => b.score - a.score)[0]?.id ||
                ""
              }
              onSelectLeadId={setSelectedPitchLeadId}
              onLeadsUpdated={setLeads}
              onOutreachUpdated={setOutreach}
            />
          )}

          {activeTab === "outreach" && (
            <OutreachSection
              leads={leads}
              outreach={outreach}
              onLeadsUpdated={setLeads}
              onOutreachUpdated={setOutreach}
            />
          )}

          {activeTab === "crm" && (
            <CRMSection leads={leads} onLeadsUpdated={setLeads} />
          )}

          {activeTab === "analytics" && (
            <AnalyticsSection leads={leads} outreach={outreach} />
          )}
        </div>
      </main>
    </div>
  );
}
