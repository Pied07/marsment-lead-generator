import { NextResponse } from "next/server";
import { readClients, readMeetings, writeClients, writeMeetings } from "@/lib/storage";
import type { ClientRecord, MeetingRecord } from "@/lib/types";

export async function GET() {
  try {
    return NextResponse.json({ meetings: await readMeetings() });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not load meetings." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as { meeting?: MeetingRecord; meetings?: MeetingRecord[]; convertId?: string } & Partial<MeetingRecord>;
    if (body.convertId) {
      const meetings = await readMeetings();
      const meeting = meetings.find((item) => item.id === body.convertId);
      if (!meeting) return NextResponse.json({ error: "Meeting not found." }, { status: 404 });
      const clients = await readClients();
      const current = clients.find((client) => client.meetingId === meeting.id);
      const now = new Date().toISOString();
      const client: ClientRecord = current
        ? { ...current, name: meeting.name, mapsLink: meeting.mapsLink, phone: meeting.phone, track: meeting.track, notes: meeting.notes, updatedAt: now }
        : { id: `client-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name: meeting.name, mapsLink: meeting.mapsLink, phone: meeting.phone, track: meeting.track, notes: meeting.notes, meetingId: meeting.id, convertedAt: now, updatedAt: now };
      const nextClients = current ? clients.map((item) => item.id === current.id ? client : item) : [client, ...clients];
      const nextMeetings = meetings.map((item) => item.id === meeting.id ? { ...item, status: "converted" as const, clientId: client.id, updatedAt: now } : item);
      await writeClients(nextClients);
      await writeMeetings(nextMeetings);
      return NextResponse.json({ client, clients: nextClients, meetings: nextMeetings });
    }
    if (Array.isArray(body.meetings)) {
      const incoming = body.meetings.filter((item) => item?.id && item.name && item.date && item.mapsLink);
      const meetings = await readMeetings();
      const byId = new Map(meetings.map((item) => [item.id, item]));
      for (const item of incoming) byId.set(item.id, item);
      const merged = [...byId.values()];
      await writeMeetings(merged);
      return NextResponse.json({ meetings: merged, importedCount: incoming.length });
    }
    const input = body.meeting || body as MeetingRecord;
    if (!input.name?.trim() || !input.date || !input.mapsLink?.trim()) {
      return NextResponse.json({ error: "Name, Google Maps link, and date are required. Time is optional." }, { status: 400 });
    }
    const now = new Date().toISOString();
    const meeting: MeetingRecord = { ...input, id: input.id || `meeting-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name: input.name.trim(), mapsLink: input.mapsLink.trim(), address: input.address?.trim() || "", phone: input.phone?.trim() || null, time: input.time || "", notes: input.notes || "", status: input.status || "scheduled", createdAt: input.createdAt || now, updatedAt: now };
    const current = await readMeetings();
    const merged = current.some((item) => item.id === meeting.id) ? current.map((item) => item.id === meeting.id ? meeting : item) : [meeting, ...current];
    await writeMeetings(merged);
    return NextResponse.json({ meeting, meetings: merged });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not save meeting." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const id = new URL(request.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Meeting id is required." }, { status: 400 });
    const meetings = (await readMeetings()).filter((item) => item.id !== id);
    await writeMeetings(meetings);
    return NextResponse.json({ meetings });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not delete meeting." }, { status: 500 });
  }
}
