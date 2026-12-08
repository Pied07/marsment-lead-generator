import { NextResponse } from "next/server";
import { readLeads, upsertLead, writeLeads } from "@/lib/storage";
import { Lead } from "@/lib/types";
import { hideSearchPageLeads } from "@/lib/search-result-filter";

export async function GET() {
  try {
    const leads = hideSearchPageLeads(await readLeads());
    return NextResponse.json({ leads });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load leads." },
      { status: 503 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Lead;
    if (!body.name || !body.city) {
      return NextResponse.json(
        { error: "Business name and city are required." },
        { status: 400 }
      );
    }
    const now = new Date().toISOString();
    const lead: Lead = {
      ...body,
      id: body.id || `lead-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: body.createdAt || now,
      updatedAt: now,
    };
    const leads = await upsertLead(lead);
    return NextResponse.json({ lead, leads });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save lead" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const patch = (await request.json()) as Partial<Lead> & { id: string };
    if (!patch.id) {
      return NextResponse.json({ error: "Lead id is required." }, { status: 400 });
    }
    const leads = await readLeads();
    const idx = leads.findIndex((l) => l.id === patch.id);
    if (idx < 0) {
      return NextResponse.json({ error: "Lead not found." }, { status: 404 });
    }
    leads[idx] = {
      ...leads[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    await writeLeads(leads);
    return NextResponse.json({ lead: leads[idx], leads });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update lead" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    if (searchParams.get("all") === "true") {
      const leads = await readLeads();
      await writeLeads([]);
      return NextResponse.json({ leads: [], deletedCount: leads.length });
    }

    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Lead id or all=true is required." }, { status: 400 });
    }
    const leads = await readLeads();
    const filtered = leads.filter((l) => l.id !== id);
    await writeLeads(filtered);
    return NextResponse.json({ leads: hideSearchPageLeads(filtered) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete leads." },
      { status: 503 }
    );
  }
}
