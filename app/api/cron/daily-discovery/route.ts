import { NextResponse } from "next/server";
import { discoverBusinessesOSM } from "@/lib/discovery";
import { auditWebsite, calculateLeadScore } from "@/lib/auditor";
import { generatePersonalizedPitch } from "@/lib/ai-pitch";
import { readLeads, writeLeads } from "@/lib/storage";
import { sendDailyLeadNotification } from "@/lib/mailer";
import { Lead } from "@/lib/types";

// Accepts GET (cron ping) or POST (manual trigger)
// Secured with CRON_SECRET header or query param
export async function GET(request: Request) {
  return runDailyDiscovery(request);
}

export async function POST(request: Request) {
  return runDailyDiscovery(request);
}

async function runDailyDiscovery(request: Request) {
  // ── Security: verify CRON_SECRET ───────────────────────────────────────────
  const cronSecret = process.env.CRON_SECRET || "";
  if (cronSecret) {
    const { searchParams } = new URL(request.url);
    const headerSecret = request.headers.get("x-cron-secret") || "";
    const querySecret = searchParams.get("secret") || "";

    if (headerSecret !== cronSecret && querySecret !== cronSecret) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  // ── Read discovery targets from env or fall back to defaults ───────────────
  const rawCities = process.env.CRON_CITIES || "Durgapur";
  const rawCategories =
    process.env.CRON_CATEGORIES || "Coaching Institutes";
  const limitPerRun = Math.min(
    Number(process.env.CRON_LIMIT_PER_RUN || 15),
    25
  );
  const notifyEmail = process.env.CRON_NOTIFY_EMAIL !== "false";

  const cities = rawCities.split(",").map((c) => c.trim()).filter(Boolean);
  const categories = rawCategories.split(",").map((c) => c.trim()).filter(Boolean);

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
        const { results } = await discoverBusinessesOSM({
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

          const audit = item.website ? await auditWebsite(item.website) : null;
          const publicEmail = item.email || audit?.extractedEmails?.[0] || null;
          const publicPhone = item.phone || audit?.extractedPhones?.[0] || null;

          const { score, priority, breakdown, suggestedService } =
            calculateLeadScore({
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
            source: "openstreetmap",
            osmId: item.osmId,
            score,
            priority,
            scoreBreakdown: breakdown,
            suggestedService,
            audit,
            pitchSubject: pitch.subject,
            pitchBody: pitch.body,
            pitchSource: pitch.source,
            crmStage: score >= 50 ? "qualified" : "new",
            dealValue: score >= 80 ? 22000 : score >= 50 ? 15000 : 10000,
            notes: `Auto-discovered via daily cron job on ${startedAt.slice(0, 10)}.`,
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

  // ── Persist all new leads ──────────────────────────────────────────────────
  if (allNewLeads.length > 0) {
    await writeLeads(existingLeads);
  }

  // ── Send email notification ────────────────────────────────────────────────
  let notificationResult: { sent: boolean; reason?: string } | null = null;
  if (notifyEmail && allNewLeads.length > 0) {
    try {
      notificationResult = await sendDailyLeadNotification(existingLeads);
    } catch (err) {
      notificationResult = {
        sent: false,
        reason: err instanceof Error ? err.message : "Email failed",
      };
    }
  }

  const totalSaved = summary.reduce((s, r) => s + r.saved, 0);
  const totalFound = summary.reduce((s, r) => s + r.found, 0);

  return NextResponse.json({
    success: true,
    startedAt,
    completedAt: new Date().toISOString(),
    totalFound,
    totalSaved,
    summary,
    notificationResult,
  });
}
