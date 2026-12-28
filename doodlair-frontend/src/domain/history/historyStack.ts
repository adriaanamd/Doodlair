import {
  MAX_HISTORY_ENTRIES,
  type ClearOperation,
  type DoodlairDocumentV1,
  type StrokeOperation,
} from '../../shared/index.js';
import { appendOperation, removeOperationById } from '../documents/documentModel.js';

export interface DocumentCommand {
  readonly id: string;
  readonly label: string;
  execute(document: DoodlairDocumentV1): DoodlairDocumentV1;
  undo(document: DoodlairDocumentV1): DoodlairDocumentV1;
}

export class AddStrokeCommand implements DocumentCommand {
  readonly id: string;
  readonly label: string;
  readonly operation: StrokeOperation;

  constructor(operation: StrokeOperation) {
    this.id = operation.id;
    this.label = operation.tool === 'eraser' ? 'Erase Stroke' : 'Brush Stroke';
    this.operation = operation;
  }

  execute(document: DoodlairDocumentV1): DoodlairDocumentV1 {
    return appendOperation(document, this.operation);
  }

  undo(document: DoodlairDocumentV1): DoodlairDocumentV1 {
    return removeOperationById(document, this.operation.id);
  }
}

export class ClearCanvasCommand implements DocumentCommand {
  readonly id: string;
  readonly label = 'Clear Canvas';
  readonly operation: ClearOperation;

  constructor(operationId: string) {
    this.id = operationId;
    this.operation = { id: operationId, kind: 'clear' };
  }

  execute(document: DoodlairDocumentV1): DoodlairDocumentV1 {
    return appendOperation(document, this.operation);
  }

  undo(document: DoodlairDocumentV1): DoodlairDocumentV1 {
    return removeOperationById(document, this.operation.id);
  }
}

export class HistoryStack {
  private readonly maxEntries: number;
  private undoStack: DocumentCommand[] = [];
  private redoStack: DocumentCommand[] = [];

  constructor(maxEntries = MAX_HISTORY_ENTRIES) {
    this.maxEntries = Math.max(1, maxEntries);
  }

  execute(document: DoodlairDocumentV1, command: DocumentCommand): DoodlairDocumentV1 {
    const nextDoc = command.execute(document);
    this.undoStack.push(command);
    if (this.undoStack.length > this.maxEntries) {
      this.undoStack.shift();
    }
    // Divergent edit clears redo branch per FR-016
    this.redoStack = [];
    return nextDoc;
  }

  undo(document: DoodlairDocumentV1): { document: DoodlairDocumentV1; undone: DocumentCommand | null } {
    const cmd = this.undoStack.pop();
    if (!cmd) {
      return { document, undone: null };
    }
    const nextDoc = cmd.undo(document);
    this.redoStack.push(cmd);
    return { document: nextDoc, undone: cmd };
  }

  redo(document: DoodlairDocumentV1): { document: DoodlairDocumentV1; redone: DocumentCommand | null } {
    const cmd = this.redoStack.pop();
    if (!cmd) {
      return { document, redone: null };
    }
    const nextDoc = cmd.execute(document);
    this.undoStack.push(cmd);
    return { document: nextDoc, redone: cmd };
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  getCounts(): { undoCount: number; redoCount: number } {
    return {
      undoCount: this.undoStack.length,
      redoCount: this.redoStack.length,
    };
  }

  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
  }
}
