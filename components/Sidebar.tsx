"use client";

import Image from "next/image";
import { useState } from "react";
import {
  BarChart3,
  Bot,
  Briefcase,
  CalendarDays,
  ChevronDown,
  Clock,
  Flame,
  Globe,
  LayoutDashboard,
  Mail,
  Megaphone,
  MonitorSmartphone,
  Search,
  Sparkles,
  Users,
} from "lucide-react";

export type DashboardTab =
  | "overview"
  | "finder"
  | "auditor"
  | "website_leads"
  | "marketing_leads"
  | "qualified"
  | "assistant"
  | "outreach"
  | "crm"
  | "analytics"
  | "settings"
  | "meeting_website"
  | "meeting_marketing"
  | "clients";

export interface SystemConfigStatus {
  links: {
    website: string;
    portfolio: string;
    booking: string;
    linkedin: string;
    whatsapp: string;
    unsubscribe: string;
  };
  smtp: {
    configured: boolean;
    host: string;
    port: number;
    userSet: boolean;
    notificationEmailSet: boolean;
  };
  ollama: {
    baseUrl: string;
    model: string;
    online: boolean;
  };
  storage: { persistent: boolean; provider: string };
}

interface SidebarProps {
  activeTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
  websiteLeadsCount: number;
  marketingLeadsCount: number;
  websiteMeetingsCount: number;
  marketingMeetingsCount: number;
  pendingOutreachCount: number;
  cronEnabled: boolean;
  config: SystemConfigStatus | null;
}

type NavItem = { id: DashboardTab; label: string; icon: React.ComponentType<{ className?: string }> };
const NAV_GROUPS: { id: string; label: string; icon: React.ComponentType<{ className?: string }>; children: NavItem[] }[] = [
  { id: "leads", label: "Leads", icon: Flame, children: [
    { id: "finder", label: "Lead Finder", icon: Search },
    { id: "website_leads", label: "Website Leads", icon: MonitorSmartphone },
    { id: "marketing_leads", label: "Digital Marketing Leads", icon: Megaphone },
    { id: "qualified", label: "All Leads & Export", icon: Flame },
  ] },
  { id: "ai", label: "AI Tools", icon: Bot, children: [
    { id: "assistant", label: "AI Sales Assistant", icon: Sparkles },
    { id: "auditor", label: "AI Website Auditor", icon: Globe },
  ] },
  { id: "meetings", label: "Meeting Organizer", icon: CalendarDays, children: [
    { id: "meeting_website", label: "Website / Software", icon: MonitorSmartphone },
    { id: "meeting_marketing", label: "Digital Marketing", icon: Megaphone },
  ] },
];
const NAV_ITEMS: NavItem[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "clients", label: "Converted Clients", icon: Users },
  { id: "outreach", label: "Outreach Manager", icon: Mail },
  { id: "crm", label: "CRM Pipeline", icon: Briefcase },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "settings", label: "Cron & Settings", icon: Clock },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  websiteLeadsCount,
  marketingLeadsCount,
  websiteMeetingsCount,
  marketingMeetingsCount,
  pendingOutreachCount,
  cronEnabled,
  config,
}: SidebarProps) {
  const activeGroup = NAV_GROUPS.find((group) => group.children.some((item) => item.id === activeTab))?.id || null;
  const [expandedGroup, setExpandedGroup] = useState<string | null>(activeGroup);
  const [mobileExpandedGroup, setMobileExpandedGroup] = useState<string | null>(null);
  return (
    <aside className="sticky top-0 z-50 w-full shrink-0 border-b border-zinc-800/80 bg-[#0b0f19] lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:w-68 lg:overflow-y-auto lg:border-b-0 lg:border-r lg:flex lg:flex-col">
      {/* Brand Header with MarsMent Logo */}
      <div className="flex items-center gap-3 border-b border-zinc-800/80 p-3 sm:p-5">
        <div className="relative h-12 w-12 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-center overflow-hidden shrink-0">
          <Image
            src="/marsment-logo.png"
            alt="MARSMENT LEAD GENERATOR"
            width={46}
            height={46}
            className="object-contain"
            priority
          />
        </div>
        <div className="min-w-0">
          <h1 className="text-sm font-bold tracking-wider text-white leading-tight">
            MARSMENT
          </h1>
          <p className="text-[11px] font-semibold tracking-widest text-orange-400 uppercase">
            Lead Generator
          </p>
          <p className="text-[10px] text-zinc-500 mt-0.5">
            100% Free AI Stack
          </p>
        </div>
      </div>

      {/* Compact horizontal tab bar and subtab dropdowns on mobile */}
      <div className="relative lg:hidden">
        <nav aria-label="Main navigation" className="flex gap-1 overflow-x-auto overscroll-x-contain px-3 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {NAV_ITEMS.slice(0, 1).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return <button key={item.id} type="button" onClick={() => { onSelectTab(item.id); setMobileExpandedGroup(null); }} aria-current={active ? "page" : undefined} className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg border px-3 text-xs font-medium ${active ? "border-orange-500/40 bg-orange-500/10 text-orange-300" : "border-transparent text-zinc-400 hover:bg-zinc-900 hover:text-white"}`}><Icon className="h-4 w-4"/><span>{item.label}</span></button>;
          })}
          {NAV_GROUPS.map((group) => {
            const Icon = group.icon;
            const active = group.children.some((item) => item.id === activeTab);
            const open = mobileExpandedGroup === group.id;
            return <button key={group.id} type="button" aria-expanded={open} onClick={() => setMobileExpandedGroup(open ? null : group.id)} className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg border px-3 text-xs font-medium ${active || open ? "border-orange-500/40 bg-orange-500/10 text-orange-300" : "border-transparent text-zinc-400 hover:bg-zinc-900 hover:text-white"}`}><Icon className="h-4 w-4"/><span>{group.label}</span><ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`}/></button>;
          })}
          {NAV_ITEMS.slice(1).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return <button key={item.id} type="button" onClick={() => { onSelectTab(item.id); setMobileExpandedGroup(null); }} aria-current={active ? "page" : undefined} className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg border px-3 text-xs font-medium ${active ? "border-orange-500/40 bg-orange-500/10 text-orange-300" : "border-transparent text-zinc-400 hover:bg-zinc-900 hover:text-white"}`}><Icon className="h-4 w-4"/><span>{item.label}</span>{item.id === "outreach" && pendingOutreachCount > 0 && <span className="text-amber-300">{pendingOutreachCount}</span>}</button>;
          })}
        </nav>
        {mobileExpandedGroup && <div className="absolute left-3 top-full z-50 mt-1 w-64 max-w-[calc(100vw-1.5rem)] rounded-xl border border-zinc-700 bg-[#0e1320] p-2 shadow-xl shadow-black/50">
          {NAV_GROUPS.find((group) => group.id === mobileExpandedGroup)?.children.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const count = item.id === "website_leads" ? websiteLeadsCount : item.id === "marketing_leads" ? marketingLeadsCount : item.id === "meeting_website" ? websiteMeetingsCount : item.id === "meeting_marketing" ? marketingMeetingsCount : 0;
            return <button key={item.id} type="button" onClick={() => { onSelectTab(item.id); setMobileExpandedGroup(null); }} className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm ${active ? "bg-orange-500/10 text-orange-300" : "text-zinc-300 hover:bg-zinc-900"}`}><span className="flex min-w-0 items-center gap-2"><Icon className="h-4 w-4 shrink-0"/><span>{item.label}</span></span>{count > 0 && <span className="text-xs text-zinc-400">{count}</span>}</button>;
          })}
        </div>}
      </div>

      {/* Grouped vertical navigation on desktop */}
      <nav aria-label="Main navigation" className="hidden gap-1 p-3 lg:flex lg:flex-col">
        {NAV_ITEMS.slice(0, 1).map((item) => {
          const Icon = item.icon;
          return <button key={item.id} onClick={() => { onSelectTab(item.id); setExpandedGroup(null); }} className={`flex w-full items-center gap-2.5 px-3 py-2.5 rounded-lg text-left text-sm font-medium cursor-pointer ${activeTab === item.id ? "bg-orange-500/10 text-orange-300" : "text-zinc-400 hover:bg-zinc-900 hover:text-white"}`}><Icon className="h-4 w-4 shrink-0"/>{item.label}</button>;
        })}
        {NAV_GROUPS.map((group) => {
          const GroupIcon = group.icon;
          const open = expandedGroup === group.id;
          const groupActive = group.children.some((item) => item.id === activeTab);
          return <div key={group.id} className="min-w-0">
            <button aria-expanded={open} onClick={() => {
              const next = open ? null : group.id;
              setExpandedGroup(next);
            }} className={`flex w-full items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap cursor-pointer ${groupActive ? "bg-gradient-to-r from-orange-600/15 to-red-600/10 text-orange-300" : "text-zinc-400 hover:bg-zinc-900/70 hover:text-zinc-100"}`}><span className="flex items-center gap-2.5"><GroupIcon className={`h-4 w-4 ${groupActive ? "text-orange-400" : "text-zinc-500"}`}/>{group.label}</span><ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`}/></button>
            {open && <div className="ml-3 mt-1 space-y-1 border-l border-zinc-800 pl-2">{group.children.map((item) => {
              const Icon = item.icon; const active = activeTab === item.id;
              return <button key={item.id} onClick={() => onSelectTab(item.id)} className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium cursor-pointer ${active ? "bg-orange-500/10 text-orange-300" : "text-zinc-400 hover:bg-zinc-900/70 hover:text-white"}`}><span className="flex min-w-0 items-center gap-2"><Icon className="h-3.5 w-3.5 shrink-0"/><span>{item.label}</span></span>{item.id === "website_leads" && websiteLeadsCount > 0 && <span className="text-[10px] text-orange-300">{websiteLeadsCount}</span>}{item.id === "marketing_leads" && marketingLeadsCount > 0 && <span className="text-[10px] text-purple-300">{marketingLeadsCount}</span>}{item.id === "meeting_website" && websiteMeetingsCount > 0 && <span className="text-[10px] text-blue-300">{websiteMeetingsCount}</span>}{item.id === "meeting_marketing" && marketingMeetingsCount > 0 && <span className="text-[10px] text-purple-300">{marketingMeetingsCount}</span>}</button>;
            })}</div>}
          </div>;
        })}
        {NAV_ITEMS.map((item) => {
          if (item.id === "overview") return null;
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => { onSelectTab(item.id); setExpandedGroup(null); }}
              className={`flex w-full items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-left text-sm font-medium transition-all cursor-pointer ${
                active
                  ? "bg-gradient-to-r from-orange-600/20 to-red-600/10 text-orange-300 border border-orange-500/30 shadow-sm"
                  : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/70 border border-transparent"
              }`}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <Icon
                  className={`h-4 w-4 ${
                    active ? "text-orange-400" : "text-zinc-500"
                  }`}
                />
                <span>{item.label}</span>
              </span>
              {item.id === "website_leads" && websiteLeadsCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-orange-500/20 text-orange-300 border border-orange-500/30">
                  {websiteLeadsCount}
                </span>
              )}
              {item.id === "marketing_leads" && marketingLeadsCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
                  {marketingLeadsCount}
                </span>
              )}
              {item.id === "outreach" && pendingOutreachCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  {pendingOutreachCount}
                </span>
              )}
              {item.id === "settings" && (
                <span
                  className={`px-1.5 py-0.5 text-[10px] font-semibold rounded-full ${
                    cronEnabled
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                      : "bg-zinc-800 text-zinc-400"
                  }`}
                >
                  {cronEnabled ? "ON" : "OFF"}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Free Stack Status */}
      <div className="mt-auto p-4 border-t border-zinc-800/80 hidden lg:block space-y-2.5">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
          <Bot className="h-3.5 w-3.5 text-orange-400" />
          System Stack (.env)
        </div>
        <div className="space-y-1.5 text-xs">
          <div className="flex items-center justify-between text-zinc-400">
            <span>Public Web Scraping</span>
            <span className="text-emerald-400 font-medium">Free • Live</span>
          </div>
          <div className="flex items-center justify-between text-zinc-400">
            <span>Meeting Storage</span>
            <span className={config?.storage?.persistent ? "text-emerald-400 font-medium" : "text-red-300 font-medium"}>
              {config?.storage?.provider || "Checking..."}
            </span>
          </div>
          <div className="flex items-center justify-between text-zinc-400">
            <span>Daily Cron</span>
            <span
              className={
                cronEnabled
                  ? "text-emerald-400 font-medium"
                  : "text-zinc-500 font-medium"
              }
            >
              {cronEnabled ? "Active" : "Paused"}
            </span>
          </div>
          <div className="flex items-center justify-between text-zinc-400">
            <span>Ollama AI</span>
            <span
              className={
                config?.ollama.online
                  ? "text-emerald-400 font-medium"
                  : "text-amber-400 font-medium"
              }
            >
              {config?.ollama.online ? "Online" : "Heuristic Mode"}
            </span>
          </div>
          <div className="flex items-center justify-between text-zinc-400">
            <span>SMTP Email</span>
            <span
              className={
                config?.smtp.configured
                  ? "text-emerald-400 font-medium"
                  : "text-zinc-500"
              }
            >
              {config?.smtp.configured ? "Configured" : "Set in .env.local"}
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
}
