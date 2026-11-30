import { NextResponse } from "next/server";
import { readLeads, writeLeads } from "@/lib/storage";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const email = searchParams.get("email")?.trim().toLowerCase();

  if (email) {
    const leads = await readLeads();
    let updated = false;
    for (const lead of leads) {
      if (lead.email?.toLowerCase() === email) {
        lead.optedOut = true;
        lead.crmStage = "opted_out";
        lead.updatedAt = new Date().toISOString();
        updated = true;
      }
    }
    if (updated) await writeLeads(leads);
  }

  return new NextResponse(
    `<html><body style="font-family:sans-serif;background:#09090b;color:#f4f4f5;padding:48px;text-align:center;">
      <h1>MarsMent Lead Intelligence</h1>
      <p>You have been unsubscribed and will not receive further outreach messages.</p>
    </body></html>`,
    { headers: { "Content-Type": "text/html" } }
  );
}
