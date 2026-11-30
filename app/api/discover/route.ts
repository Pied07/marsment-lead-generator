import { NextResponse } from "next/server";
import { discoverBusinessesOSM } from "@/lib/discovery";
import { auditWebsite, calculateLeadScore } from "@/lib/auditor";
import { generatePersonalizedPitch } from "@/lib/ai-pitch";
import { readLeads, writeLeads } from "@/lib/storage";
import { sendDailyLeadNotification } from "@/lib/mailer";
import { Lead } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      city?: string;
      category?: string;
      limit?: number;
      autoProcess?: boolean;
      notifyEmail?: boolean;
    };

    const city = body.city?.trim() || "Durgapur";
    const category = body.category?.trim() || "Coaching Institutes";
    const limit = Math.min(Math.max(Number(body.limit || 10), 1), 25);
    const autoProcess = body.autoProcess !== false;

    const { results, resolvedLocation } = await discoverBusinessesOSM({
      city,
      category,
      limit,
    });

    if (!autoProcess) {
      return NextResponse.json({
        results,
        resolvedLocation,
        savedCount: 0,
      });
    }

    const existingLeads = await readLeads();
    const newlySaved: Lead[] = [];

    for (const item of results) {
      const duplicate = existingLeads.find(
        (l) =>
          (item.osmId && l.osmId === item.osmId) ||
          (l.name.toLowerCase() === item.name.toLowerCase() &&
            l.city.toLowerCase() === item.city.toLowerCase())
      );
      if (duplicate) continue;

      const audit = item.website ? await auditWebsite(item.website) : null;
      const publicEmail =
        item.email || audit?.extractedEmails?.[0] || null;
      const publicPhone =
        item.phone || audit?.extractedPhones?.[0] || null;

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
        notes: `Discovered via OpenStreetMap (${resolvedLocation.split(",")[0]}).`,
        followUpDate: null,
        optedOut: false,
        createdAt: now,
        updatedAt: now,
      };

      newlySaved.push(newLead);
    }

    const updatedLeads = [...newlySaved, ...existingLeads];
    if (newlySaved.length > 0) {
      await writeLeads(updatedLeads);
    }

    let notificationResult: { sent: boolean; reason?: string } | null = null;
    if (body.notifyEmail && newlySaved.length > 0) {
      try {
        notificationResult = await sendDailyLeadNotification(newlySaved);
      } catch (err) {
        notificationResult = {
          sent: false,
          reason: err instanceof Error ? err.message : "Email notification failed",
        };
      }
    }

    return NextResponse.json({
      results,
      resolvedLocation,
      savedCount: newlySaved.length,
      newLeads: newlySaved,
      leads: updatedLeads,
      notificationResult,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Discovery failed. Please try another city or retry.",
      },
      { status: 500 }
    );
  }
}
