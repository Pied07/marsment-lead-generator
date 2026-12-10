import { NextResponse } from "next/server";
import { readMeetings } from "@/lib/storage";
import { buildXlsxWorkbook } from "@/lib/xlsx-export";

const meetingTypeLabels: Record<string, string> = { call: "Call meeting", face_to_face: "Face to face", video_call: "Video call" };
const trackLabels: Record<string, string> = { website_software: "Website / Software", digital_marketing: "Digital Marketing" };

function excelDate(value: string): Date | null {
  if (!value) return null;
  const date = new Date(`${value}T12:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function excelTime(value: string): number | null {
  const match = value.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  return (Number(match[1]) * 60 + Number(match[2])) / 1440;
}

export async function GET(request: Request) {
  try {
    const track = new URL(request.url).searchParams.get("track");
    const meetings = await readMeetings();
    const filtered = track === "website_software" || track === "digital_marketing"
      ? meetings.filter((meeting) => meeting.track === track)
      : meetings;
    const workbook = buildXlsxWorkbook("Meetings", [
      { header: "Business", key: "name", width: 30 },
      { header: "Google Maps link", key: "mapsLink", width: 44 },
      { header: "Phone", key: "phone", width: 18 },
      { header: "Date", key: "date", width: 18, numFmt: "dd mmm yyyy" },
      { header: "Time", key: "time", width: 14, numFmt: "h:mm AM/PM" },
      { header: "Meeting type", key: "kind", width: 20 },
      { header: "Service", key: "track", width: 22 },
      { header: "Notes", key: "notes", width: 48 },
      { header: "Status", key: "status", width: 16 },
    ], filtered.map((meeting) => ({
      name: meeting.name,
      mapsLink: meeting.mapsLink,
      phone: meeting.phone || "",
      date: excelDate(meeting.date),
      time: excelTime(meeting.time),
      kind: meetingTypeLabels[meeting.kind] || meeting.kind,
      track: trackLabels[meeting.track] || meeting.track,
      notes: meeting.notes || "",
      status: meeting.status,
    })));
    const bytes = new Uint8Array(await workbook.xlsx.writeBuffer());
    const filename = track === "digital_marketing" ? "marsment-meetings-digital-marketing.xlsx" : track === "website_software" ? "marsment-meetings-website-software.xlsx" : "marsment-meetings.xlsx";
    return new Response(bytes, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not export meetings." }, { status: 500 });
  }
}
