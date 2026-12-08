"use client";

import { useState } from "react";
import { DISCOVERY_CATEGORIES } from "@/lib/categories";
import { googleMapsSearchUrl } from "@/lib/maps-url";
import { DiscoverySearchResult, Lead } from "@/lib/types";
import {
  CheckCircle2,
  Globe,
  Loader2,
  MapPin,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";

interface LeadFinderSectionProps {
  onLeadsUpdated: (leads: Lead[]) => void;
}

const PRESET_CITIES = ["Durgapur", "Asansol", "Kolkata", "Bengaluru", "Pune"];

export function LeadFinderSection({
  onLeadsUpdated,
}: LeadFinderSectionProps) {
  const [city, setCity] = useState("Durgapur");
  const [stateName, setStateName] = useState("West Bengal");
  const [country, setCountry] = useState("India");
  const [locationScope, setLocationScope] = useState<"city" | "state" | "country">("city");
  const [category, setCategory] = useState(DISCOVERY_CATEGORIES[0]);
  const [limit, setLimit] = useState(10);
  const [notifyEmail, setNotifyEmail] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [discovered, setDiscovered] = useState<DiscoverySearchResult[]>([]);

  // Manual business add form
  const [manualName, setManualName] = useState("");
  const [manualWebsite, setManualWebsite] = useState("");
  const [manualEmail, setManualEmail] = useState("");
  const [manualPhone, setManualPhone] = useState("");
  const [addingManual, setAddingManual] = useState(false);

  async function handleDiscover(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSummary(null);
    setDiscovered([]);

    try {
      const res = await fetch("/api/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          city,
          state: stateName,
          country,
          scope: locationScope,
          category,
          limit,
          autoProcess: true,
          notifyEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Discovery failed");
      }

      setDiscovered(data.results || []);
      if (data.leads) {
        onLeadsUpdated(data.leads);
      }

      const searchedLocation = locationScope === "city" ? city : locationScope === "state" ? stateName : country;
      let msg = `Free sources found ${data.results?.length || 0} businesses in ${searchedLocation}. Saved ${
        data.savedCount || 0
      } new audited & scored leads.`;
      if (data.notificationResult) {
        msg += data.notificationResult.sent
          ? " Daily digest email sent!"
          : ` (${data.notificationResult.reason})`;
      }
      setSummary(msg);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to discover leads");
    } finally {
      setLoading(false);
    }
  }

  async function handleManualAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!manualName.trim()) return;
    setAddingManual(true);
    setError(null);

    try {
      let audit = null;
      let score = 80;
      let priority: "hot" | "warm" | "cold" = "hot";
      let breakdown = {
        noWebsite: 25,
        outdatedWebsite: 0,
        noEnquiryForm: 15,
        poorMobile: 15,
        weakSeo: 10,
        activeBusiness: 10,
        contactAvailable: manualPhone || manualEmail ? 5 : 0,
      };
      let suggestedService = "New High-Converting Website + Lead Funnel";

      if (manualWebsite.trim()) {
        const auditRes = await fetch("/api/audit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: manualWebsite.trim() }),
        });
        const auditData = await auditRes.json();
        if (auditRes.ok && auditData.audit) {
          audit = auditData.audit;
          score = auditData.scoring.score;
          priority = auditData.scoring.priority;
          breakdown = auditData.scoring.breakdown;
          suggestedService = auditData.scoring.suggestedService;
        }
      } else {
        score =
          25 + 15 + 15 + 10 + 10 + (manualPhone || manualEmail ? 5 : 0);
      }

      const pitchRes = await fetch("/api/pitch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: manualName.trim(),
          category,
          city,
          website: manualWebsite.trim() || null,
          suggestedService,
          saveToLead: false,
        }),
      });
      const pitchData = await pitchRes.json();

      const saveRes = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: manualName.trim(),
          category,
          city,
          address: `${city}, India`,
          phone: manualPhone.trim() || null,
          email: manualEmail.trim() || null,
          website: manualWebsite.trim() || null,
          source: "manual",
          score,
          priority,
          scoreBreakdown: breakdown,
          suggestedService,
          audit,
          pitchSubject:
            pitchData.pitch?.subject || `Growth audit for ${manualName.trim()}`,
          pitchBody: pitchData.pitch?.body || "",
          pitchSource: pitchData.pitch?.source || "heuristic",
          crmStage: score >= 50 ? "qualified" : "new",
          dealValue: score >= 80 ? 22000 : 15000,
          notes: "Added manually via Lead Finder.",
          followUpDate: null,
          optedOut: false,
        }),
      });
      const saveData = await saveRes.json();
      if (saveRes.ok && saveData.leads) {
        onLeadsUpdated(saveData.leads);
        setSummary(`Added & audited "${manualName.trim()}" (${score}/100).`);
        setManualName("");
        setManualWebsite("");
        setManualEmail("");
        setManualPhone("");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add lead");
    } finally {
      setAddingManual(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white">Lead Finder</h2>
        <p className="text-sm text-zinc-400 mt-0.5">
          Search public web pages for nearby businesses, collect listed websites
          and public contact details, then audit and score each lead.
        </p>
      </div>

      {/* Public search-result discovery */}
      <form
        onSubmit={handleDiscover}
        className="rounded-xl border border-zinc-800 bg-[#0e1320] p-5 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            {locationScope === "city" && <>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              City
            </label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Durgapur"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
              required
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {PRESET_CITIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCity(c)}
                  className={`px-2 py-0.5 rounded text-[11px] cursor-pointer ${
                    city.toLowerCase() === c.toLowerCase()
                      ? "bg-orange-500/25 text-orange-300 border border-orange-500/40"
                      : "bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            </>}
            <label className="block text-[11px] text-zinc-500 mt-2 mb-1">Search scope</label>
            <select
              value={locationScope}
              onChange={(e) => setLocationScope(e.target.value as typeof locationScope)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-white focus:border-orange-500 focus:outline-none"
            >
              <option value="city">City only</option>
              <option value="state">State only</option>
              <option value="country">Country only</option>
            </select>
            {locationScope === "state" && <label className="block text-[11px] text-zinc-500 mt-2">
                State
                <input
                  type="text"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  placeholder="State"
                  className="mt-1 w-full min-w-0 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-white focus:border-orange-500 focus:outline-none"
                />
              </label>}
            {locationScope === "country" && <label className="block text-[11px] text-zinc-500 mt-2">
                Country
                <input
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="Country"
                  className="mt-1 w-full min-w-0 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-white focus:border-orange-500 focus:outline-none"
                />
              </label>}
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Business Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
            >
              {DISCOVERY_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Maximum results (up to 1000 per lead type)
            </label>
            <input
              type="number"
              min={1}
              max={1000}
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-zinc-500">
              Searches OpenStreetMap and public web results. Results depend on local map coverage and may be fewer than this maximum.
            </p>
            <p className="text-[10px] text-zinc-600">
              Map data © <a className="underline hover:text-zinc-400" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>
            </p>
            <label className="flex items-center gap-2 mt-2.5 text-xs text-zinc-400 cursor-pointer">
              <input
                type="checkbox"
                checked={notifyEmail}
                onChange={(e) => setNotifyEmail(e.target.checked)}
                className="rounded border-zinc-700 accent-orange-500"
              />
              Send email notification summary (.env)
            </label>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-zinc-500 flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-orange-400" />
            Auto-runs Website Audit, 100-pt Scoring &amp; AI Pitch Generation
          </span>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Discovering &amp; Auditing...
              </>
            ) : (
              <>
                <Search className="h-4 w-4" />
                Discover &amp; Qualify Leads
              </>
            )}
          </button>
        </div>
      </form>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {summary && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {summary}
        </div>
      )}

      {/* Discovered Results Preview */}
      {discovered.length > 0 && (
        <div className="rounded-xl border border-zinc-800 bg-[#0e1320] p-5">
          <h3 className="text-sm font-semibold text-white mb-3">
            Latest Business Discovery ({discovered.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {discovered.map((item) => (
              <div
                key={item.osmId}
                className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3.5 text-xs space-y-1"
              >
                <div className="font-semibold text-white text-sm">
                  {item.name}
                </div>
                <div className="text-zinc-400 flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-orange-400" />
                  {item.address}
                </div>
                <a
                  href={item.mapsUrl || googleMapsSearchUrl(item.name, item.city)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                >
                  <MapPin className="h-3 w-3" /> Google Maps
                </a>
                <div className="text-zinc-400 flex items-center gap-1">
                  <Globe className="h-3 w-3 text-zinc-500" />
                  {item.website ? (
                    <a href={item.website} target="_blank" rel="noreferrer" className="text-sky-400 hover:underline">
                      {item.website}
                    </a>
                  ) : "No website found in search results"}
                </div>
                <div className="text-zinc-400">Phone: {item.phone || "Not listed in search results or website"}</div>
                <div className="text-zinc-400">Email: {item.email || "Not listed in search results or website"}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Manual Add Business */}
      <form
        onSubmit={handleManualAdd}
        className="rounded-xl border border-zinc-800 bg-[#0e1320] p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Add Business Manually (with Auto-Audit)
            </h3>
            <p className="text-xs text-zinc-500">
              Add a specific local business from Google Maps or a directory to
              audit and score it immediately.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            value={manualName}
            onChange={(e) => setManualName(e.target.value)}
            placeholder="Business name *"
            required
            className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
          />
          <input
            type="text"
            value={manualWebsite}
            onChange={(e) => setManualWebsite(e.target.value)}
            placeholder="Website URL (optional)"
            className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
          />
          <input
            type="email"
            value={manualEmail}
            onChange={(e) => setManualEmail(e.target.value)}
            placeholder="Public email (optional)"
            className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
          />
          <input
            type="text"
            value={manualPhone}
            onChange={(e) => setManualPhone(e.target.value)}
            placeholder="Public phone (optional)"
            className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={addingManual}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
        >
          <Plus className="h-3.5 w-3.5" />
          {addingManual ? "Auditing & Saving..." : "Audit & Save Business"}
        </button>
      </form>
    </div>
  );
}
