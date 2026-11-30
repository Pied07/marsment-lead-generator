import os from "os";
import path from "path";

/**
 * Serverless deployment bundles are read-only. DATA_DIR can point to a mounted
 * persistent volume; otherwise use the platform's writable temporary directory.
 */
export function getDataDir(): string {
  if (process.env.DATA_DIR) return path.resolve(process.env.DATA_DIR);

  const isServerless =
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.VERCEL === "1" ||
    process.env.NETLIFY === "true";

  return isServerless
    ? path.join(os.tmpdir(), "marsment-lead-generator", "data")
    : path.join(process.cwd(), "data");
}
