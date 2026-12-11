"use client";

import { useCallback, useEffect, useState } from "react";
import { ClientRecord, Lead, MeetingRecord, OutreachRecord } from "@/lib/types";
import { AppSettings, DEFAULT_SETTINGS } from "@/lib/settings-types";
import { Sidebar, DashboardTab, SystemConfigStatus } from "@/components/Sidebar";
import { OverviewSection } from "@/components/OverviewSection";
import { LeadFinderSection } from "@/components/LeadFinderSection";
import { AuditorSection } from "@/components/AuditorSection";
import { QualifiedLeadsSection } from "@/components/QualifiedLeadsSection";
import { SalesAssistantSection } from "@/components/SalesAssistantSection";
import { OutreachSection } from "@/components/OutreachSection";
import { CRMSection } from "@/components/CRMSection";
import { AnalyticsSection } from "@/components/AnalyticsSection";
import { SettingsSection } from "@/components/SettingsSection";
import { MeetingsSection } from "@/components/MeetingsSection";
import { ClientsSection } from "@/components/ClientsSection";
import { Download, Loader2, Power } from "lucide-react";
import { leadBelongsToTrack } from "@/lib/lead-tracks";

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [outreach, setOutreach] = useState<OutreachRecord[]>([]);
  const [meetings, setMeetings] = useState<MeetingRecord[]>([]);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [config, setConfig] = useState<SystemConfigStatus | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [togglingCron, setTogglingCron] = useState(false);

  const [selectedPitchLeadId, setSelectedPitchLeadId] = useState<string>("");
  const [sendingDigest, setSendingDigest] = useState(false);
  const [digestStatus, setDigestStatus] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [leadsRes, outreachRes, configRes, settingsRes, meetingsRes, clientsRes] = await Promise.all([
        fetch("/api/leads"),
        fetch("/api/outreach"),
        fetch("/api/config"),
        fetch("/api/settings"),
        fetch("/api/meetings"),
        fetch("/api/clients"),
      ]);

      const failedResponse = [leadsRes, outreachRes, settingsRes, meetingsRes, clientsRes].find((res) => !res.ok);
      if (failedResponse) {
        const body = await failedResponse.json().catch(() => ({}));
        throw new Error(body.error || `Dashboard data request failed (${failedResponse.status}).`);
      }

      const leadsData = await leadsRes.json();
      const outreachData = await outreachRes.json();
      const configData = await configRes.json();
      const settingsData = await settingsRes.json();
      const meetingsData = await meetingsRes.json();
      const clientsData = await clientsRes.json();

      if (leadsData.leads) setLeads(leadsData.leads);
      if (outreachData.records) setOutreach(outreachData.records);
      setConfig(configData);
      if (settingsData.cron) setSettings(settingsData);
      if (Array.isArray(meetingsData.meetings)) setMeetings(meetingsData.meetings);
      if (Array.isArray(clientsData.clients)) setClients(clientsData.clients);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Loading remote dashboard data on mount is an intentional effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadData();
  }, [loadData]);

  const handleToggleCronQuick = useCallback(async () => {
    setTogglingCron(true);
    try {
      const next: AppSettings = {
        ...settings,
        cron: { ...settings.cron, enabled: !settings.cron.enabled },
      };
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      const data = (await res.json()) as AppSettings;
      if (res.ok) setSettings(data);
    } finally {
      setTogglingCron(false);
    }
  }, [settings]);

  const handleSelectForPitch = useCallback((leadId: string) => {
    setSelectedPitchLeadId(leadId);
    setActiveTab("assistant");
  }, []);

  const handleMeetingsUpdated = useCallback((items: MeetingRecord[]) => setMeetings(items), []);
  const handleClientsUpdated = useCallback((items: ClientRecord[]) => setClients(items), []);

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

  const websiteLeadsCount = leads.filter(
    (l) => leadBelongsToTrack(l, "website")
  ).length;
  const marketingLeadsCount = leads.filter(
    (l) => leadBelongsToTrack(l, "digital_marketing")
  ).length;
  const websiteMeetingsCount = meetings.filter((meeting) => meeting.track === "website_software").length;
  const marketingMeetingsCount = meetings.filter((meeting) => meeting.track === "digital_marketing").length;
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
    <div className="flex min-h-screen flex-col lg:flex-row">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        websiteLeadsCount={websiteLeadsCount}
        marketingLeadsCount={marketingLeadsCount}
        websiteMeetingsCount={websiteMeetingsCount}
        marketingMeetingsCount={marketingMeetingsCount}
        pendingOutreachCount={pendingOutreachCount}
        cronEnabled={settings.cron.enabled}
        config={config}
      />

      <main className={`min-w-0 flex-1 flex flex-col lg:ml-68 ${["website_leads","marketing_leads","qualified","meeting_website","meeting_marketing"].includes(activeTab) ? "lg:h-screen lg:min-h-0 lg:overflow-hidden" : "min-h-screen overflow-auto"}`}>
        {/* Top Control Bar */}
        <header className="border-b border-zinc-800/80 bg-[#0b0f19]/70 px-4 py-3 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 text-[11px] leading-relaxed text-zinc-400 sm:text-xs">
            <span className="text-zinc-200 font-semibold">
              {leads.length} Real Leads
            </span>{" "}
            • Website: <span className="text-blue-300">{websiteLeadsCount}</span>{" "}
            • Digital Marketing:{" "}
            <span className="text-purple-300">{marketingLeadsCount}</span>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
            <a
              href="/api/leads/export"
              download
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-xs font-medium text-zinc-200"
            >
              <Download className="h-3.5 w-3.5 text-emerald-400" />
              Google Sheet (.CSV)
            </a>

            <button
              type="button"
              onClick={handleToggleCronQuick}
              disabled={togglingCron}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-all ${
                settings.cron.enabled
                  ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25"
                  : "bg-zinc-900 border-zinc-700 text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Power className="h-3.5 w-3.5" />
              Cron: {settings.cron.enabled ? "ON" : "OFF"}
            </button>
          </div>
        </header>

        <div className={`max-w-7xl w-full min-w-0 mx-auto p-4 sm:p-6 lg:p-8 flex-1 ${["website_leads","marketing_leads","qualified","meeting_website","meeting_marketing"].includes(activeTab) ? "lg:min-h-0 lg:overflow-hidden" : ""}`}>
          {loadError && (
            <div role="alert" className="mb-5 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              Dashboard data could not be loaded: {loadError}. Check your private Vercel Blob store connection and restart the dev server.
            </div>
          )}
          {config?.storage && !config.storage.persistent && (
            <div role="alert" className="mb-5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
              Persistent storage is not connected. Vercel’s temporary filesystem can lose meetings between requests. Connect a Vercel Blob store and redeploy before saving meetings.
            </div>
          )}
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

          {activeTab === "website_leads" && (
            <QualifiedLeadsSection
              leads={leads}
              trackFilter="website"
              onLeadsUpdated={setLeads}
              onSelectForPitch={handleSelectForPitch}
            />
          )}

          {activeTab === "marketing_leads" && (
            <QualifiedLeadsSection
              leads={leads}
              trackFilter="digital_marketing"
              onLeadsUpdated={setLeads}
              onSelectForPitch={handleSelectForPitch}
            />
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

          {activeTab === "settings" && (
            <SettingsSection
              settings={settings}
              onSettingsUpdated={setSettings}
              onLeadsUpdated={setLeads}
            />
          )}

          {(activeTab === "meeting_website" || activeTab === "meeting_marketing") && (
            <MeetingsSection
              key={activeTab}
              meetings={meetings}
              initialTrack={activeTab === "meeting_website" ? "website_software" : "digital_marketing"}
              onMeetingsUpdated={handleMeetingsUpdated}
              onClientsUpdated={handleClientsUpdated}
            />
          )}

          {activeTab === "clients" && (
            <ClientsSection clients={clients} onClientsUpdated={handleClientsUpdated} />
          )}
        </div>
      </main>
    </div>
  );
}
