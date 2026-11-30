import { NextResponse } from "next/server";
import { readLeads } from "@/lib/storage";
import { hideSearchPageLeads } from "@/lib/search-result-filter";
import { leadBelongsToTrack } from "@/lib/lead-tracks";

function escapeCsv(val: unknown): string {
  const str = String(val ?? "");
  if (str.includes('"') || str.includes(",") || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const track = searchParams.get("track"); // optional: "website" | "digital_marketing"
  const leads = hideSearchPageLeads(await readLeads());

  const filtered = track
    ? leads.filter((l) => leadBelongsToTrack(l, track as "website" | "digital_marketing"))
    : leads;

  const headers = [
    "Business Name",
    "Status",
    "Primary Track",
    "Priority",
    "Overall Score (/100)",
    "Website Need Score",
    "Digital Marketing Need Score",
    "SEO Health (/100)",
    "GEO Health (/100)",
    "GMB Health (/100)",
    "Category",
    "City",
    "Address",
    "Phone",
    "Email",
    "Website",
    "Suggested Service",
    "Website Issues",
    "Marketing Issues (SEO/GEO/GMB)",
    "CRM Stage",
    "Deal Value (INR)",
    "Follow-up Date",
    "Notes",
    "Discovered Date",
  ];

  const rows = filtered.map((l) => [
    l.name,
    l.leadStatus || "New",
    (track || l.primaryTrack) === "digital_marketing" ? "Digital Marketing" : "Website",
    l.priority.toUpperCase(),
    l.score,
    l.websiteScore,
    l.marketingScore,
    l.audit?.marketing?.seoScore ?? "",
    l.audit?.marketing?.geoScore ?? "",
    l.audit?.marketing?.gmbScore ?? "",
    l.category,
    l.city,
    l.address,
    l.phone || "",
    l.email || "",
    l.website || "",
    l.suggestedService,
    (l.audit?.issues || []).join(" | "),
    (l.audit?.marketing?.marketingIssues || []).join(" | "),
    l.crmStage,
    l.dealValue,
    l.followUpDate || "",
    l.notes,
    l.createdAt.slice(0, 10),
  ]);

  // UTF-8 BOM so Google Sheets and Excel open cleanly without encoding issues
  const csv =
    "\uFEFF" +
    [headers, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\n");

  const fileSuffix = track ? `-${track}` : "";
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="marsment-leads${fileSuffix}-${new Date()
        .toISOString()
        .slice(0, 10)}.csv"`,
    },
  });
}
