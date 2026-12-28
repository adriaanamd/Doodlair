import path from 'node:path';
import {
  MAX_PNG_EXPORT_BYTES,
  ipcErr,
  ipcOk,
  type ExportSaveResult,
  type IpcResult,
} from '@doodlair/shared/index.js';
import { writeFileAtomically } from '../storage/atomicWrite.js';
import { mapNodeFsError } from '../storage/projectStorage.js';

const PNG_MAGIC = [137, 80, 78, 71, 13, 10, 26, 10] as const;

export function isValidPngBytes(bytes: Uint8Array): boolean {
  if (!(bytes instanceof Uint8Array)) return false;
  if (bytes.byteLength <= PNG_MAGIC.length || bytes.byteLength > MAX_PNG_EXPORT_BYTES) {
    return false;
  }
  for (let i = 0; i < PNG_MAGIC.length; i++) {
    if (bytes[i] !== PNG_MAGIC[i]) return false;
  }
  return true;
}

export async function writePngExportFile(
  targetPath: string,
  pngBytes: Uint8Array,
): Promise<IpcResult<ExportSaveResult>> {
  if (!isValidPngBytes(pngBytes)) {
    return ipcErr('INVALID_PAYLOAD', 'Export payload is not a valid bounded PNG image.');
  }
  try {
    await writeFileAtomically(targetPath, pngBytes);
    return ipcOk({
      displayName: path.basename(targetPath),
      bytesWritten: pngBytes.byteLength,
    });
  } catch (error) {
    return mapNodeFsError(error, 'Failed to write exported PNG file.');
  }
}
