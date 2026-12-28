import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Writes binary or UTF-8 bytes atomically via a temporary sibling file, fsync,
 * and Windows-safe rename replacement so interrupted writes preserve the previous file.
 */
export async function writeFileAtomically(
  targetPath: string,
  data: Uint8Array | string,
): Promise<void> {
  const dir = path.dirname(targetPath);
  const base = path.basename(targetPath);
  await fs.mkdir(dir, { recursive: true });

  const tempPath = path.join(dir, `.tmp-${base}-${randomUUID()}`);
  let handle: fs.FileHandle | null = null;

  try {
    handle = await fs.open(tempPath, 'w', 0o600);
    if (typeof data === 'string') {
      await handle.writeFile(data, 'utf8');
    } else {
      await handle.writeFile(data);
    }
    await handle.sync();
    await handle.close();
    handle = null;

    await renameWithWindowsRetry(tempPath, targetPath);
  } catch (error) {
    if (handle) {
      await handle.close().catch(() => undefined);
    }
    await fs.rm(tempPath, { force: true }).catch(() => undefined);
    throw error;
  }
}

async function renameWithWindowsRetry(src: string, dest: string): Promise<void> {
  const maxAttempts = 4;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await fs.rename(src, dest);
      return;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if ((code === 'EPERM' || code === 'EBUSY' || code === 'EACCES') && attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 25 * attempt));
        continue;
      }
      throw err;
    }
  }
}

export async function readFileBounded(filePath: string, maxBytes: number): Promise<Buffer> {
  const stat = await fs.stat(filePath);
  if (!stat.isFile()) {
    throw new Error('Target path is not a regular file.');
  }
  if (stat.size > maxBytes) {
    const err = new Error(`File exceeds maximum allowed size of ${maxBytes} bytes.`);
    (err as NodeJS.ErrnoException).code = 'EFBIG';
    throw err;
  }
  return fs.readFile(filePath);
}
