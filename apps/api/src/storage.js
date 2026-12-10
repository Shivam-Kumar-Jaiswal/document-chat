import fs from 'node:fs/promises';
import path from 'node:path';

export const UPLOAD_ROOT = path.resolve('uploads');

export function absolutePath(storageKey) {
  const full = path.resolve(UPLOAD_ROOT, storageKey);
  if (!full.startsWith(UPLOAD_ROOT + path.sep)) {
    throw new Error('Invalid storage key');
  }
  return full;
}

export async function removeFile(storageKey) {
  await fs.rm(absolutePath(storageKey), { force: true });
}

export async function looksLikePdf(fullPath) {
  const handle = await fs.open(fullPath, 'r');
  try {
    const buf = Buffer.alloc(5);
    await handle.read(buf, 0, 5, 0);
    return buf.toString('latin1') === '%PDF-';
  } finally {
    await handle.close();
  }
}