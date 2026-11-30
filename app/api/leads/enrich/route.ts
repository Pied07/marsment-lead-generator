import { NextResponse } from "next/server";
import { auditWebsite, calculateLeadScore } from "@/lib/auditor";
import { findBusinessWebsiteDetails } from "@/lib/business-enrichment";
import { readLeads, writeLeads } from "@/lib/storage";

export async function POST() {
  try {
    const leads = await readLeads();
    const missingWebsite = leads.filter((lead) => !lead.website?.trim());
    let enrichedCount = 0;
    let websiteCount = 0;

    // Keep outbound traffic bounded while updating already-saved leads.
    for (let offset = 0; offset < missingWebsite.length; offset += 3) {
      const batch = missingWebsite.slice(offset, offset + 3);
      await Promise.all(
        batch.map(async (lead) => {
          const websiteCandidate = await findBusinessWebsiteDetails(lead.name, lead.city);
          if (!websiteCandidate) return;

          const audit = await auditWebsite(websiteCandidate, lead.city);
          const website = audit.reachable ? audit.url : websiteCandidate;
          const email = lead.email || audit.extractedEmails[0] || null;
          const phone = lead.phone || audit.extractedPhones[0] || null;
          const scoring = calculateLeadScore({
            website,
            audit,
            email,
            phone,
            isActive: true,
          });

          Object.assign(lead, {
            website,
            address: audit.extractedAddress || lead.address,
            email,
            phone,
            audit,
            score: scoring.score,
            websiteScore: scoring.websiteScore,
            marketingScore: scoring.marketingScore,
            primaryTrack: scoring.primaryTrack,
            priority: scoring.priority,
            scoreBreakdown: scoring.breakdown,
            suggestedService: scoring.suggestedService,
            updatedAt: new Date().toISOString(),
          });
          enrichedCount++;
          if (website) websiteCount++;
        })
      );
    }

    if (enrichedCount) await writeLeads(leads);
    return NextResponse.json({ leads, enrichedCount, websiteCount, checkedCount: missingWebsite.length });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not enrich lead details." },
      { status: 500 }
    );
  }
}
