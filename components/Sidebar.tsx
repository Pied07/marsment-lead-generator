"use client";

import Image from "next/image";
import {
  BarChart3,
  Bot,
  Briefcase,
  Flame,
  Globe,
  LayoutDashboard,
  Mail,
  Search,
  Sparkles,
} from "lucide-react";

export type DashboardTab =
  | "overview"
  | "finder"
  | "auditor"
  | "qualified"
  | "assistant"
  | "outreach"
  | "crm"
  | "analytics";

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
  n8n: {
    webhookConfigured: boolean;
  };
}

interface SidebarProps {
  activeTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
  hotCount: number;
  pendingOutreachCount: number;
  config: SystemConfigStatus | null;
}

const NAV_ITEMS: {
  id: DashboardTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "finder", label: "Lead Finder", icon: Search },
  { id: "auditor", label: "AI Website Auditor", icon: Globe },
  { id: "qualified", label: "Qualified Leads", icon: Flame },
  { id: "assistant", label: "AI Sales Assistant", icon: Sparkles },
  { id: "outreach", label: "Outreach Manager", icon: Mail },
  { id: "crm", label: "CRM Pipeline", icon: Briefcase },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  hotCount,
  pendingOutreachCount,
  config,
}: SidebarProps) {
  return (
    <aside className="w-full lg:w-68 shrink-0 border-b lg:border-b-0 lg:border-r border-zinc-800/80 bg-[#0b0f19] flex flex-col">
      {/* Brand Header with MarsMent Logo */}
      <div className="p-5 border-b border-zinc-800/80 flex items-center gap-3">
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

      {/* Navigation */}
      <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
                active
                  ? "bg-gradient-to-r from-orange-600/20 to-red-600/10 text-orange-300 border border-orange-500/30 shadow-sm"
                  : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/70 border border-transparent"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon
                  className={`h-4 w-4 ${
                    active ? "text-orange-400" : "text-zinc-500"
                  }`}
                />
                {item.label}
              </span>
              {item.id === "qualified" && hotCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-orange-500/20 text-orange-300 border border-orange-500/30">
                  {hotCount}
                </span>
              )}
              {item.id === "outreach" && pendingOutreachCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  {pendingOutreachCount}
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
            <span>OpenStreetMap</span>
            <span className="text-emerald-400 font-medium">Free • Live</span>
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
