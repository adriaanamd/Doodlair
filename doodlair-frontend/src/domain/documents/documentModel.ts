import {
  MAX_OPERATIONS,
  MAX_STROKE_POINTS_TOTAL,
  PROJECT_FORMAT_VERSION,
  validateCanvasDimensions,
  validateDocumentPayload,
  type CanvasBackground,
  type DocumentOperation,
  type DoodlairDocumentV1,
} from '../../shared/index.js';
import { countStrokePointsInOperations } from '../strokes/strokeModel.js';

export interface CreateDocumentOptions {
  readonly documentId?: string;
  readonly title?: string;
  readonly width: number;
  readonly height: number;
  readonly background?: CanvasBackground;
  readonly nowIso?: string;
}

export interface DocumentSession {
  readonly document: DoodlairDocumentV1;
  readonly fileToken: string | null;
  readonly displayName: string;
  readonly dirty: boolean;
  readonly lastSavedAt: string | null;
}

export function createDocumentId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `doc-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createNewDocument(options: CreateDocumentOptions): DoodlairDocumentV1 {
  const background = options.background ?? '#ffffff';
  const dimResult = validateCanvasDimensions(options.width, options.height, background);
  if (!dimResult.ok) {
    throw new Error(dimResult.message);
  }
  const timestamp = options.nowIso ?? new Date().toISOString();
  const title = (options.title ?? 'Untitled Sketch').trim() || 'Untitled Sketch';
  return {
    formatVersion: PROJECT_FORMAT_VERSION,
    documentId: options.documentId ?? createDocumentId(),
    title,
    canvas: dimResult.canvas,
    operations: [],
    metadata: {
      createdAt: timestamp,
      modifiedAt: timestamp,
    },
  };
}

export function createDocumentSession(
  document: DoodlairDocumentV1,
  overrides?: Partial<Omit<DocumentSession, 'document'>>,
): DocumentSession {
  return {
    document,
    fileToken: overrides?.fileToken ?? null,
    displayName: overrides?.displayName ?? `${document.title}.doodlair`,
    dirty: overrides?.dirty ?? false,
    lastSavedAt: overrides?.lastSavedAt ?? null,
  };
}

export function appendOperation(
  document: DoodlairDocumentV1,
  operation: DocumentOperation,
  nowIso?: string,
): DoodlairDocumentV1 {
  if (document.operations.length >= MAX_OPERATIONS) {
    throw new Error(`Document operation limit (${MAX_OPERATIONS}) reached.`);
  }
  const nextOps = [...document.operations, operation];
  if (countStrokePointsInOperations(nextOps) > MAX_STROKE_POINTS_TOTAL) {
    throw new Error(`Document total stroke point limit (${MAX_STROKE_POINTS_TOTAL}) exceeded.`);
  }
  return {
    ...document,
    operations: nextOps,
    metadata: {
      ...document.metadata,
      modifiedAt: nowIso ?? new Date().toISOString(),
    },
  };
}

export function removeOperationById(
  document: DoodlairDocumentV1,
  operationId: string,
  nowIso?: string,
): DoodlairDocumentV1 {
  const nextOps = document.operations.filter((op) => op.id !== operationId);
  if (nextOps.length === document.operations.length) {
    return document;
  }
  return {
    ...document,
    operations: nextOps,
    metadata: {
      ...document.metadata,
      modifiedAt: nowIso ?? new Date().toISOString(),
    },
  };
}

export function renameDocument(
  document: DoodlairDocumentV1,
  nextTitle: string,
  nowIso?: string,
): DoodlairDocumentV1 {
  const trimmed = nextTitle.trim();
  if (!trimmed) {
    throw new Error('Document title cannot be empty.');
  }
  return {
    ...document,
    title: trimmed.slice(0, 160),
    metadata: {
      ...document.metadata,
      modifiedAt: nowIso ?? new Date().toISOString(),
    },
  };
}

export function serializeDocument(document: DoodlairDocumentV1): string {
  const validated = validateDocumentPayload(document);
  if (!validated.ok) {
    throw new Error(validated.message);
  }
  return JSON.stringify(validated.document, null, 2);
}

export function deserializeDocument(jsonText: string): DoodlairDocumentV1 {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('Project file is not valid JSON.');
  }
  const validated = validateDocumentPayload(parsed);
  if (!validated.ok) {
    throw new Error(validated.message);
  }
  return validated.document;
}
