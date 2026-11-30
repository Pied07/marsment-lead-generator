import { NextResponse } from "next/server";
import { auditWebsite, calculateLeadScore } from "@/lib/auditor";
import { readLeads, writeLeads } from "@/lib/storage";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      url?: string;
      leadId?: string;
      city?: string;
    };

    const rawUrl = body.url?.trim() || "";
    const leads = await readLeads();
    const existing = body.leadId
      ? leads.find((l) => l.id === body.leadId)
      : undefined;

    const audit = await auditWebsite(rawUrl, existing?.city || body.city);

    if (existing) {
      const idx = leads.findIndex((l) => l.id === body.leadId);
      const publicEmail =
        existing.email || audit.extractedEmails[0] || null;
      const publicPhone =
        existing.phone || audit.extractedPhones[0] || null;
      const {
        score,
        websiteScore,
        marketingScore,
        primaryTrack,
        priority,
        breakdown,
        suggestedService,
      } = calculateLeadScore({
        website: rawUrl || existing.website,
        audit,
        phone: publicPhone,
        email: publicEmail,
        isActive: true,
      });

      leads[idx] = {
        ...existing,
        website: rawUrl || existing.website,
        email: publicEmail,
        phone: publicPhone,
        audit,
        score,
        websiteScore,
        marketingScore,
        primaryTrack,
        priority,
        scoreBreakdown: breakdown,
        suggestedService,
        updatedAt: new Date().toISOString(),
      };
      await writeLeads(leads);
      return NextResponse.json({
        audit,
        lead: leads[idx],
        leads,
      });
    }

    const scoring = calculateLeadScore({
      website: rawUrl || null,
      audit,
      phone: audit.extractedPhones[0] || null,
      email: audit.extractedEmails[0] || null,
      isActive: true,
    });

    return NextResponse.json({ audit, scoring });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Audit failed" },
      { status: 500 }
    );
  }
}
