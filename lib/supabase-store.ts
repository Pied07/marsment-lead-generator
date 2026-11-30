const SUPABASE_URL =
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SECRET_KEY =
  process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const TABLE_URL = SUPABASE_URL
  ? `${SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/app_storage`
  : "";

export function isSupabaseStorageConfigured(): boolean {
  return Boolean(TABLE_URL && SUPABASE_SECRET_KEY);
}

function requireConfigured() {
  if (!isSupabaseStorageConfigured()) {
    throw new Error(
      "Supabase storage is not configured. Set SUPABASE_URL and SUPABASE_SECRET_KEY."
    );
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  requireConfigured();
  const headers = new Headers(init?.headers);
  headers.set("apikey", SUPABASE_SECRET_KEY!);
  headers.set("Accept", "application/json");
  // Legacy service_role keys are JWTs and also supply PostgREST's DB role.
  if (SUPABASE_SECRET_KEY!.startsWith("eyJ")) {
    headers.set("Authorization", `Bearer ${SUPABASE_SECRET_KEY}`);
  }
  const response = await fetch(url, { ...init, headers, cache: "no-store" });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Supabase storage failed (${response.status}): ${detail}`);
  }
  if (response.status === 204) return undefined as T;
  const body = await response.text();
  return (body ? JSON.parse(body) : undefined) as T;
}

export async function readStoredValue<T>(key: string): Promise<T | null> {
  const url = new URL(TABLE_URL);
  url.searchParams.set("key", `eq.${key}`);
  url.searchParams.set("select", "value");
  url.searchParams.set("limit", "1");
  const rows = await request<Array<{ value: T }>>(url.toString());
  return rows[0]?.value ?? null;
}

export async function writeStoredValue<T>(key: string, value: T): Promise<void> {
  await request(`${TABLE_URL}?on_conflict=key`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify({ key, value, updated_at: new Date().toISOString() }),
  });
}
