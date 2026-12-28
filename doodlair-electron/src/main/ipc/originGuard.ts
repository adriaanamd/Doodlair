import type { IpcMainInvokeEvent } from 'electron';
import { isAllowedAppOrigin } from '../permissions/permissionPolicy.js';

export function isTrustedIpcSender(
  event: Pick<IpcMainInvokeEvent, 'senderFrame'>,
  allowedOrigins: readonly string[],
): boolean {
  const frameUrl = event.senderFrame?.url;
  if (!frameUrl) return false;
  return isAllowedAppOrigin(frameUrl, allowedOrigins);
}
