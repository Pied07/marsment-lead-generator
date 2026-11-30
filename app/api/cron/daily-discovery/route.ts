import { NextResponse } from "next/server";
import { discoverBusinesses } from "@/lib/discovery";
import { auditWebsite, calculateLeadScore } from "@/lib/auditor";
import { generatePersonalizedPitch } from "@/lib/ai-pitch";
import { readLeads, writeLeads } from "@/lib/storage";
import { sendDailyLeadNotification } from "@/lib/mailer";
import { readSettings } from "@/lib/settings";
import { Lead } from "@/lib/types";

export async function GET(request: Request) {
  return runDailyDiscovery(request);
}

export async function POST(request: Request) {
  return runDailyDiscovery(request);
}

async function runDailyDiscovery(request: Request) {
  // 1. Verify CRON_SECRET if set
  const cronSecret = process.env.CRON_SECRET || "";
  if (cronSecret) {
    const { searchParams } = new URL(request.url);
    const headerSecret = request.headers.get("x-cron-secret") || "";
    const querySecret = searchParams.get("secret") || "";
    const force = searchParams.get("force") === "true";

    if (!force && headerSecret !== cronSecret && querySecret !== cronSecret) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  // 2. Read dashboard settings (allows turning cron ON/OFF & changing cities/timing from site)
  const settings = await readSettings();
  const { searchParams } = new URL(request.url);
  const isManualRun = searchParams.get("manual") === "true";

  if (!settings.cron.enabled && !isManualRun) {
    return NextResponse.json({
      success: true,
      skipped: true,
      reason: "Cron automation is currently turned OFF in MarsMent Settings.",
    });
  }

  const cities = settings.cron.cities.length
    ? settings.cron.cities
    : (process.env.CRON_CITIES || "Durgapur")
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);

  const categories = settings.cron.categories.length
    ? settings.cron.categories
    : (process.env.CRON_CATEGORIES || "Coaching Institutes")
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);

  const limitPerRun = Math.min(Math.max(settings.cron.limitPerRun || 10, 1), 25);
  const notifyEmail = settings.cron.notifyEmail;

  const startedAt = new Date().toISOString();
  const summary: {
    city: string;
    category: string;
    found: number;
    saved: number;
    error?: string;
  }[] = [];

  const existingLeads = await readLeads();
  const allNewLeads: Lead[] = [];

  for (const city of cities) {
    for (const category of categories) {
      try {
        const { results } = await discoverBusinesses({
          city,
          category,
          limit: limitPerRun,
        });

        let savedCount = 0;

        for (const item of results) {
          const duplicate = existingLeads.find(
            (l) =>
              (item.osmId && l.osmId === item.osmId) ||
              (l.name.toLowerCase() === item.name.toLowerCase() &&
                l.city.toLowerCase() === item.city.toLowerCase())
          );
          if (duplicate) continue;

          const audit = item.website
            ? await auditWebsite(item.website, item.city)
            : null;
          const publicEmail = item.email || audit?.extractedEmails?.[0] || null;
          const publicPhone = item.phone || audit?.extractedPhones?.[0] || null;

          const {
            score,
            websiteScore,
            marketingScore,
            primaryTrack,
            priority,
            breakdown,
            suggestedService,
          } = calculateLeadScore({
            website: item.website,
            audit,
            phone: publicPhone,
            email: publicEmail,
            isActive: true,
          });

          const pitch = await generatePersonalizedPitch({
            businessName: item.name,
            category: item.category,
            city: item.city,
            website: item.website,
            suggestedService,
            audit,
          });

          const now = new Date().toISOString();
          const newLead: Lead = {
            id: `lead-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            name: item.name,
            category: item.category,
            city: item.city,
            address: item.address,
            phone: publicPhone,
            email: publicEmail,
            website: item.website,
            source: "google_search",
            osmId: item.osmId,
            score,
            websiteScore,
            marketingScore,
            primaryTrack,
            priority,
            leadStatus: "New",
            scoreBreakdown: breakdown,
            suggestedService,
            audit,
            pitchSubject: pitch.subject,
            pitchBody: pitch.body,
            pitchSource: pitch.source,
            crmStage: score >= 50 ? "qualified" : "new",
            dealValue: score >= 80 ? 22000 : score >= 50 ? 15000 : 10000,
            notes: `Discovered from public web results on ${startedAt.slice(0, 10)}.`,
            followUpDate: null,
            optedOut: false,
            createdAt: now,
            updatedAt: now,
          };

          allNewLeads.push(newLead);
          existingLeads.unshift(newLead);
          savedCount++;
        }

        summary.push({ city, category, found: results.length, saved: savedCount });
      } catch (err) {
        summary.push({
          city,
          category,
          found: 0,
          saved: 0,
          error: err instanceof Error ? err.message : "Unknown error",
        });
      }
    }
  }

  if (allNewLeads.length > 0) {
    await writeLeads(existingLeads);
  }

  let notificationResult: { sent: boolean; reason?: string } | null = null;
  if (notifyEmail && allNewLeads.length > 0) {
    try {
      notificationResult = await sendDailyLeadNotification(allNewLeads);
    } catch (err) {
      notificationResult = {
        sent: false,
        reason: err instanceof Error ? err.message : "Email failed",
      };
    }
  }

  return NextResponse.json({
    success: true,
    skipped: false,
    startedAt,
    completedAt: new Date().toISOString(),
    totalFound: summary.reduce((s, r) => s + r.found, 0),
    totalSaved: summary.reduce((s, r) => s + r.saved, 0),
    summary,
    leads: existingLeads,
    notificationResult,
  });
}
