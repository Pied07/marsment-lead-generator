import { NextResponse } from "next/server";
import { discoverBusinesses } from "@/lib/discovery";
import { auditWebsite, calculateLeadScore } from "@/lib/auditor";
import { generatePersonalizedPitch } from "@/lib/ai-pitch";
import { readLeads, writeLeads } from "@/lib/storage";
import { sendDailyLeadNotification } from "@/lib/mailer";
import type { DiscoverySearchResult, Lead } from "@/lib/types";
import { hideSearchPageLeads } from "@/lib/search-result-filter";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      city?: string;
      state?: string;
      country?: string;
      scope?: "city" | "state" | "country" | "cascade";
      category?: string;
      limit?: number;
      autoProcess?: boolean;
      notifyEmail?: boolean;
    };

    const city = body.city?.trim() || "Durgapur";
    const state = body.state?.trim() || "West Bengal";
    const country = body.country?.trim() || "India";
    const category = body.category?.trim() || "Coaching Institutes";
    const limit = Math.min(Math.max(Number(body.limit || 10), 1), 1000);
    const autoProcess = body.autoProcess !== false;

    const existingLeads = hideSearchPageLeads(await readLeads());
    let results: DiscoverySearchResult[];
    let resolvedLocation = `${city}, ${state}, ${country}`;
    const discovered = await discoverBusinesses({
      city,
      state,
      country,
      scope: body.scope,
      category,
      limit,
      excludeNames: existingLeads
        .filter((lead) => {
          if (lead.category.toLowerCase() !== category.toLowerCase()) return false;
          if (body.scope === "state") {
            return lead.city.toLowerCase() === state.toLowerCase() || lead.address.toLowerCase().includes(state.toLowerCase());
          }
          if (body.scope === "country") return lead.city.toLowerCase() === country.toLowerCase();
          if (body.scope === "city") return lead.city.toLowerCase() === city.toLowerCase();
          return true;
        })
        .map((lead) => lead.name),
    });
    results = discovered.results;
    resolvedLocation = discovered.resolvedLocation;

    if (!autoProcess) {
      return NextResponse.json({
        results,
        resolvedLocation,
        savedCount: 0,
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
          selectedResults.push({
            ...item,
            address: duplicate.address,
            website: duplicate.website,
            email: duplicate.email,
            phone: duplicate.phone,
          });
        }
        continue;
      }
      const websiteCandidate = item.website || duplicate?.website || null;
      const audit = websiteCandidate
        ? await auditWebsite(websiteCandidate, item.city)
        : null;
      const website = audit?.reachable
        ? audit.url
        : websiteCandidate;
      const usefulOsmAddress = !item.address.startsWith("Address not listed");
      const enrichedItem = {
        ...item,
        website,
        address: usefulOsmAddress ? item.address : audit?.extractedAddress || item.address,
      };
      const publicEmail =
        item.email || duplicate?.email || audit?.extractedEmails?.[0] || null;
      const publicPhone =
        item.phone || duplicate?.phone || audit?.extractedPhones?.[0] || null;
      const resultItem = {
        ...enrichedItem,
        phone: publicPhone,
        email: publicEmail,
      };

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
          sourceSnippet: item.sourceSnippet,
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
          selectedResults.push(resultItem);
        }
        continue;
      }

      if (trackCounts[primaryTrack] >= limit) continue;
      trackCounts[primaryTrack]++;
      selectedResults.push(resultItem);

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
        sourceSnippet: item.sourceSnippet,
        source: "web_search",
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
        notes: `Discovered from public search pages for ${resolvedLocation.split(",")[0]}.`,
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
      savedCount: newlySaved.length,
      newLeads: newlySaved,
      leads: updatedLeads,
      notificationResult,
    });
  } catch (err) {
    const statusCode =
      err && typeof err === "object" && "statusCode" in err &&
      typeof err.statusCode === "number"
        ? err.statusCode
        : 500;
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Discovery failed. Please try another city or retry.",
      },
      { status: statusCode }
    );
  }
}
