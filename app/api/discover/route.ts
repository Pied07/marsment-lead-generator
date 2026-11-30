import { NextResponse } from "next/server";
import { discoverBusinesses } from "@/lib/discovery";
import { auditWebsite, calculateLeadScore } from "@/lib/auditor";
import { generatePersonalizedPitch } from "@/lib/ai-pitch";
import { readLeads, writeLeads } from "@/lib/storage";
import { sendDailyLeadNotification } from "@/lib/mailer";
import { findBusinessWebsite } from "@/lib/business-enrichment";
import type { DiscoverySearchResult, Lead } from "@/lib/types";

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

    const existingLeads = await readLeads();
    let results: DiscoverySearchResult[];
    let resolvedLocation = `${city}, India`;
    let usedSavedResults = false;

    try {
      const discovered = await discoverBusinesses({ city, category, limit });
      results = discovered.results;
      resolvedLocation = discovered.resolvedLocation;
    } catch (error) {
      const savedMatches = existingLeads.filter(
        (lead) =>
          lead.city.toLowerCase() === city.toLowerCase() &&
          lead.category.toLowerCase() === category.toLowerCase()
      );
      if (!savedMatches.length) throw error;
      // Keep previously scraped records available during search-engine
      // outages; these are saved records, not generated fallback businesses.
      results = savedMatches.slice(0, limit * 2).map((lead) => ({
        osmId: lead.osmId || lead.id,
        name: lead.name,
        category: lead.category,
        city: lead.city,
        address: lead.address,
        phone: lead.phone,
        email: lead.email,
        website: lead.website,
      }));
      usedSavedResults = true;
    }

    if (!autoProcess) {
      return NextResponse.json({
        results,
        resolvedLocation,
        savedCount: 0,
        usedSavedResults,
      });
    }

    const newlySaved: Lead[] = [];
    const selectedResults: typeof results = [];
    const trackCounts = { website: 0, digital_marketing: 0 };
    let existingDetailsUpdated = false;

    for (const item of results) {
      if (trackCounts.website >= limit && trackCounts.digital_marketing >= limit) break;
      const duplicate = existingLeads.find(
        (l) =>
          (item.osmId && l.osmId === item.osmId) ||
          (l.name.toLowerCase() === item.name.toLowerCase() &&
            l.city.toLowerCase() === item.city.toLowerCase())
      );
      if (duplicate?.website && duplicate.email && duplicate.phone) {
        const track = duplicate.primaryTrack || "website";
        if (trackCounts[track] < limit) {
          trackCounts[track]++;
          selectedResults.push({ ...item, website: duplicate.website });
        }
        continue;
      }
      const fallbackWebsite = !item.website && !duplicate?.website
        ? await findBusinessWebsite(item.name, item.city)
        : null;
      const websiteCandidate = item.website || fallbackWebsite || duplicate?.website || null;
      const audit = websiteCandidate
        ? await auditWebsite(websiteCandidate, item.city)
        : null;
      const website = audit?.reachable
        ? audit.url
        : websiteCandidate;
      const usefulOsmAddress = item.address !== `${item.city}, India`;
      const enrichedItem = {
        ...item,
        website,
        address: usefulOsmAddress ? item.address : audit?.extractedAddress || item.address,
      };
      const publicEmail =
        item.email || duplicate?.email || audit?.extractedEmails?.[0] || null;
      const publicPhone =
        item.phone || duplicate?.phone || audit?.extractedPhones?.[0] || null;

      const {
        score,
        websiteScore,
        marketingScore,
        primaryTrack,
        priority,
        breakdown,
        suggestedService,
      } = calculateLeadScore({
        website: enrichedItem.website,
        audit,
        phone: publicPhone,
        email: publicEmail,
        isActive: true,
      });

      if (duplicate) {
        Object.assign(duplicate, {
          website: enrichedItem.website,
          phone: publicPhone,
          email: publicEmail,
          address: enrichedItem.address !== `${item.city}, India` ? enrichedItem.address : duplicate.address,
          audit: enrichedItem.website ? audit : duplicate.audit,
          score,
          websiteScore,
          marketingScore,
          primaryTrack,
          priority,
          scoreBreakdown: breakdown,
          suggestedService,
          updatedAt: new Date().toISOString(),
        });
        existingDetailsUpdated = true;
        if (trackCounts[primaryTrack] < limit) {
          trackCounts[primaryTrack]++;
          selectedResults.push(enrichedItem);
        }
        continue;
      }

      if (trackCounts[primaryTrack] >= limit) continue;
      trackCounts[primaryTrack]++;
      selectedResults.push(enrichedItem);

      const pitch = await generatePersonalizedPitch({
        businessName: item.name,
        category: item.category,
        city: item.city,
        website: enrichedItem.website,
        suggestedService,
        audit,
      });

      const now = new Date().toISOString();
      const newLead: Lead = {
        id: `lead-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: item.name,
        category: item.category,
        city: item.city,
        address: enrichedItem.address,
        phone: publicPhone,
        email: publicEmail,
        website: enrichedItem.website,
        source: "directory",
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
        notes: `Discovered from public web results for ${resolvedLocation.split(",")[0]}.`,
        followUpDate: null,
        optedOut: false,
        createdAt: now,
        updatedAt: now,
      };

      newlySaved.push(newLead);
    }

    const updatedLeads = [...newlySaved, ...existingLeads];
    if (newlySaved.length > 0 || existingDetailsUpdated) {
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
      results: selectedResults,
      resolvedLocation,
      usedSavedResults,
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
