import { NextResponse } from "next/server";
import {
  getMarsmentLinks,
  getN8nConfig,
  getOllamaConfig,
  getSmtpConfig,
} from "@/lib/env";
import { getStorageStatus } from "@/lib/blob-store";

export async function GET() {
  const links = getMarsmentLinks();
  const smtp = getSmtpConfig();
  const ollama = getOllamaConfig();
  const n8n = getN8nConfig();
  const storage = getStorageStatus();

  let ollamaOnline = false;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${ollama.baseUrl}/api/tags`, {
      signal: controller.signal,
    });
    clearTimeout(timeout);
    ollamaOnline = res.ok;
  } catch {
    ollamaOnline = false;
  }

  return NextResponse.json({
    links,
    smtp: {
      configured: smtp.configured,
      host: smtp.host,
      port: smtp.port,
      userSet: Boolean(smtp.user),
      notificationEmailSet: Boolean(smtp.notificationEmail),
    },
    ollama: {
      baseUrl: ollama.baseUrl,
      model: ollama.model,
      online: ollamaOnline,
    },
    n8n: {
      webhookConfigured: Boolean(n8n.webhookUrl),
    },
    storage,
  });
}
