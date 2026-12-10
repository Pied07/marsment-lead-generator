import { NextResponse } from "next/server";
import { readMeetings } from "@/lib/storage";
import { buildXlsxWorkbook } from "@/lib/xlsx-export";

const meetingTypeLabels: Record<string, string> = { call: "Call meeting", face_to_face: "Face to face", video_call: "Video call" };
const trackLabels: Record<string, string> = { website_software: "Website / Software", digital_marketing: "Digital Marketing" };

function displayDate(value: string): string {
  if (!value) return "";
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  const suffix = day % 100 >= 11 && day % 100 <= 13 ? "th" : day % 10 === 1 ? "st" : day % 10 === 2 ? "nd" : day % 10 === 3 ? "rd" : "th";
  const monthName = new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, 1)));
  return `${day}${suffix} ${monthName}, ${year}`;
}

function displayTime(value: string): string {
  const match = value.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return "";
  const hour = Number(match[1]);
  const displayHour = (hour % 12) || 12;
  return `${displayHour}:${match[2]} ${hour >= 12 ? "pm" : "am"}`;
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
      { header: "Date", key: "date", width: 20 },
      { header: "Time", key: "time", width: 14 },
      { header: "Meeting type", key: "kind", width: 20 },
      { header: "Service", key: "track", width: 22 },
      { header: "Notes", key: "notes", width: 48 },
      { header: "Status", key: "status", width: 16 },
    ], filtered.map((meeting) => ({
      name: meeting.name,
      mapsLink: meeting.mapsLink,
      phone: meeting.phone || "",
      date: displayDate(meeting.date),
      time: displayTime(meeting.time),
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
