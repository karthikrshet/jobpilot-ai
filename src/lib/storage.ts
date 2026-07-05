import fs from "fs/promises";
import path from "path";

const STORAGE_DIR = process.env.LOCAL_STORAGE_DIR ?? path.join(process.cwd(), "uploads_storage");

// Phase 1 ships with local-disk storage (mounted as a Docker volume) since this is a
// single-user self-hosted app. Swap saveFile/loadFile bodies for S3 SDK calls (using
// S3_ENDPOINT/S3_BUCKET/S3_ACCESS_KEY/S3_SECRET_KEY env vars) when moving to a
// multi-instance or cloud-object-storage deployment — the call sites don't need to change.

export async function saveFile(key: string, buffer: Buffer): Promise<string> {
  const filePath = path.join(STORAGE_DIR, key);

  await fs.mkdir(path.dirname(filePath), {
    recursive: true,
  });

  await fs.writeFile(filePath, buffer);

  return key;
}
export async function loadFile(key: string): Promise<Buffer> {
  const filePath = path.join(STORAGE_DIR, key);
  return fs.readFile(filePath);
}

export async function deleteFile(key: string): Promise<void> {
  const filePath = path.join(STORAGE_DIR, key);
  await fs.unlink(filePath).catch(() => undefined);
}
