import { NextResponse } from "next/server";
import { generatePersonalizedPitch } from "@/lib/ai-pitch";
import { readLeads, writeLeads } from "@/lib/storage";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      leadId?: string;
      businessName?: string;
      category?: string;
      city?: string;
      website?: string | null;
      suggestedService?: string;
      tone?: "consultative" | "direct" | "friendly";
      saveToLead?: boolean;
    };

    const leads = await readLeads();
    const existing = body.leadId
      ? leads.find((l) => l.id === body.leadId)
      : undefined;

    const pitch = await generatePersonalizedPitch({
      businessName: existing?.name || body.businessName || "Your Business",
      category: existing?.category || body.category || "Local Business",
      city: existing?.city || body.city || "Durgapur",
      website: existing?.website ?? body.website ?? null,
      suggestedService:
        existing?.suggestedService ||
        body.suggestedService ||
        "Website Redesign + Lead Generation",
      audit: existing?.audit || null,
      tone: body.tone || "consultative",
    });

    if (existing && body.saveToLead !== false) {
      const idx = leads.findIndex((l) => l.id === existing.id);
      leads[idx] = {
        ...existing,
        pitchSubject: pitch.subject,
        pitchBody: pitch.body,
        pitchSource: pitch.source,
        updatedAt: new Date().toISOString(),
      };
      await writeLeads(leads);
      return NextResponse.json({
        pitch,
        lead: leads[idx],
        leads,
      });
    }

    return NextResponse.json({ pitch });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Pitch generation failed" },
      { status: 500 }
    );
  }
}
