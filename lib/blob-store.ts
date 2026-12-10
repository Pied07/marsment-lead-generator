import { get, put } from "@vercel/blob";

const BLOB_PREFIX = "marsment/app-storage";

function getBlobStoreId(): string | undefined {
  return process.env.BLOB_READ_WRITE_STORE_ID?.trim() || process.env.BLOB_STORE_ID?.trim() || undefined;
}

function getBlobAuthOptions(): { storeId: string } | Record<string, never> {
  const storeId = getBlobStoreId();
  return storeId ? { storeId } : {};
}

function blobPath(key: string) {
  return `${BLOB_PREFIX}/${encodeURIComponent(key)}.json`;
}

export function isBlobStorageConfigured(): boolean {
  // Vercel provides BLOB_STORE_ID for OIDC-authenticated deployments. Local
  // development uses the read/write token pulled from the connected project.
  return Boolean(
    process.env.BLOB_READ_WRITE_TOKEN?.trim() ||
    (process.env.VERCEL === "1" && getBlobStoreId())
  );
}

export function getStorageStatus(): { persistent: boolean; provider: string } {
  const isServerless = Boolean(
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.VERCEL === "1" ||
    process.env.NETLIFY === "true"
  );
  const blobConfigured = isBlobStorageConfigured();
  return {
    persistent: blobConfigured || !isServerless,
    provider: blobConfigured ? "Vercel Blob" : isServerless ? "Not configured" : "Local JSON",
  };
}

export async function readStoredValue<T>(key: string): Promise<T | null> {
  if (!isBlobStorageConfigured()) {
    throw new Error("Vercel Blob is not configured. Connect a private Blob store and set BLOB_READ_WRITE_TOKEN.");
  }
  const blob = await get(blobPath(key), { access: "private", useCache: false, ...getBlobAuthOptions() });
  if (!blob || blob.statusCode !== 200 || !blob.stream) return null;
  const body = await new Response(blob.stream).text();
  return body ? JSON.parse(body) as T : null;
}

export async function writeStoredValue<T>(key: string, value: T): Promise<void> {
  if (!isBlobStorageConfigured()) {
    throw new Error("Vercel Blob is not configured. Connect a private Blob store and set BLOB_READ_WRITE_TOKEN.");
  }
  await put(blobPath(key), JSON.stringify(value), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 60,
    ...getBlobAuthOptions(),
  });
}
