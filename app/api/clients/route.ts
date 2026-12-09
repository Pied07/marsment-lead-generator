import { NextResponse } from "next/server";
import { readClients, writeClients } from "@/lib/storage";
import type { ClientRecord } from "@/lib/types";

export async function GET() {
  try { return NextResponse.json({ clients: await readClients() }); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Could not load clients." }, { status: 503 }); }
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as { clients?: ClientRecord[] } & Partial<ClientRecord>;
    const current = await readClients();
    if (Array.isArray(body.clients)) {
      const byId = new Map(current.map((item) => [item.id, item]));
      const incoming = body.clients.filter((item) => item?.id && item.name);
      for (const item of incoming) byId.set(item.id, item);
      const clients = [...byId.values()];
      await writeClients(clients);
      return NextResponse.json({ clients, importedCount: incoming.length });
    }
    if (!body.id || !body.name?.trim()) return NextResponse.json({ error: "Client id and name are required." }, { status: 400 });
    const client = { ...body, name: body.name.trim(), phone: body.phone?.trim() || null, updatedAt: new Date().toISOString() } as ClientRecord;
    const clients = current.map((item) => item.id === client.id ? client : item);
    if (!current.some((item) => item.id === client.id)) clients.unshift(client);
    await writeClients(clients);
    return NextResponse.json({ client, clients });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Could not save client." }, { status: 500 }); }
}

export async function DELETE(request: Request) {
  try {
    const id = new URL(request.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Client id is required." }, { status: 400 });
    const clients = (await readClients()).filter((item) => item.id !== id);
    await writeClients(clients);
    return NextResponse.json({ clients });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Could not delete client." }, { status: 500 }); }
}
