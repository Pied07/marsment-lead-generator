import { NextResponse } from "next/server";
import { auditWebsite, calculateLeadScore } from "@/lib/auditor";
import { readLeads, writeLeads } from "@/lib/storage";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      url?: string;
      leadId?: string;
    };

    const rawUrl = body.url?.trim() || "";
    const audit = await auditWebsite(rawUrl);

    if (body.leadId) {
      const leads = await readLeads();
      const idx = leads.findIndex((l) => l.id === body.leadId);
      if (idx >= 0) {
        const current = leads[idx];
        const publicEmail =
          current.email || audit.extractedEmails[0] || null;
        const publicPhone =
          current.phone || audit.extractedPhones[0] || null;
        const { score, priority, breakdown, suggestedService } =
          calculateLeadScore({
            website: rawUrl || current.website,
            audit,
            phone: publicPhone,
            email: publicEmail,
            isActive: true,
          });

        leads[idx] = {
          ...current,
          website: rawUrl || current.website,
          email: publicEmail,
          phone: publicPhone,
          audit,
          score,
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
