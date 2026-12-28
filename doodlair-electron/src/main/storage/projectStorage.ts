import path from 'node:path';
import {
  MAX_PROJECT_FILE_BYTES,
  ipcErr,
  ipcOk,
  validateDocumentPayload,
  type DoodlairDocumentV1,
  type IpcResult,
} from '@doodlair/shared/index.js';
import { readFileBounded, writeFileAtomically } from './atomicWrite.js';

export function mapNodeFsError<T>(error: unknown, fallbackMessage: string): IpcResult<T> {
  const err = error as NodeJS.ErrnoException;
  if (err?.code === 'ENOENT') {
    return ipcErr('NOT_FOUND', 'File could not be found.');
  }
  if (err?.code === 'EFBIG') {
    return ipcErr('FILE_TOO_LARGE', err.message || 'File exceeds maximum allowed size.');
  }
  if (err?.code === 'ENOSPC') {
    return ipcErr('DISK_FULL', 'Insufficient disk space to complete write.');
  }
  if (err?.code === 'EACCES' || err?.code === 'EPERM') {
    return ipcErr('PERMISSION_DENIED', 'Permission denied while accessing file.');
  }
  return ipcErr('IO_ERROR', err?.message || fallbackMessage);
}

export async function loadProjectFromFile(
  filePath: string,
): Promise<IpcResult<{ document: DoodlairDocumentV1; displayName: string }>> {
  try {
    const buffer = await readFileBounded(filePath, MAX_PROJECT_FILE_BYTES);
    let parsed: unknown;
    try {
      parsed = JSON.parse(buffer.toString('utf8'));
    } catch {
      return ipcErr('INVALID_PAYLOAD', 'Project file contains invalid JSON.');
    }

    const validated = validateDocumentPayload(parsed);
    if (!validated.ok) {
      return ipcErr(
        validated.reason === 'unsupported-version' ? 'UNSUPPORTED_VERSION' : 'INVALID_PAYLOAD',
        validated.message,
      );
    }

    return ipcOk({
      document: validated.document,
      displayName: path.basename(filePath),
    });
  } catch (error) {
    return mapNodeFsError(error, 'Failed to read project file.');
  }
}

export async function saveProjectToFile(
  filePath: string,
  rawDocument: unknown,
): Promise<IpcResult<{ displayName: string; savedAt: string }>> {
  const validated = validateDocumentPayload(rawDocument);
  if (!validated.ok) {
    return ipcErr(
      validated.reason === 'unsupported-version' ? 'UNSUPPORTED_VERSION' : 'INVALID_PAYLOAD',
      validated.message,
    );
  }

  const serialized = JSON.stringify(validated.document, null, 2);
  const byteSize = Buffer.byteLength(serialized, 'utf8');
  if (byteSize > MAX_PROJECT_FILE_BYTES) {
    return ipcErr(
      'FILE_TOO_LARGE',
      `Project size (${byteSize} bytes) exceeds ${MAX_PROJECT_FILE_BYTES} byte limit.`,
    );
  }

  try {
    await writeFileAtomically(filePath, serialized);
    return ipcOk({
      displayName: path.basename(filePath),
      savedAt: new Date().toISOString(),
    });
  } catch (error) {
    return mapNodeFsError(error, 'Failed to save project file.');
  }
}
