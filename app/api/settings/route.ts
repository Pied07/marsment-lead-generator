import { NextResponse } from "next/server";
import { readSettings, writeSettings, AppSettings } from "@/lib/settings";

export async function GET() {
  try {
    const settings = await readSettings();
    return NextResponse.json(settings);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load settings." },
      { status: 503 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<AppSettings>;
    const current = await readSettings();

    const updated: AppSettings = {
      ...current,
      ...body,
      cron: {
        ...current.cron,
        ...(body.cron || {}),
      },
      updatedAt: new Date().toISOString(),
    };

    await writeSettings(updated);
    return NextResponse.json(updated);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save settings" },
      { status: 500 }
    );
  }
}
