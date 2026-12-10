import { NextResponse } from "next/server";
import { readClients } from "@/lib/storage";
import { buildXlsxWorkbook } from "@/lib/xlsx-export";

const trackLabels: Record<string, string> = { website_software: "Website / Software", digital_marketing: "Digital Marketing" };

export async function GET() {
  try {
    const clients = await readClients();
    const workbook = buildXlsxWorkbook("Clients", [
      { header: "Client", key: "name", width: 30 },
      { header: "Google Maps link", key: "mapsLink", width: 44 },
      { header: "Phone", key: "phone", width: 18 },
      { header: "Service", key: "track", width: 22 },
      { header: "Notes", key: "notes", width: 48 },
      { header: "Converted on", key: "convertedAt", width: 22, numFmt: "dd mmm yyyy hh:mm" },
    ], clients.map((client) => ({
      name: client.name,
      mapsLink: client.mapsLink,
      phone: client.phone || "",
      track: trackLabels[client.track] || client.track,
      notes: client.notes || "",
      convertedAt: client.convertedAt ? new Date(client.convertedAt) : null,
    })));
    const bytes = new Uint8Array(await workbook.xlsx.writeBuffer());
    return new Response(bytes, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="marsment-clients.xlsx"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not export clients." }, { status: 500 });
  }
}
