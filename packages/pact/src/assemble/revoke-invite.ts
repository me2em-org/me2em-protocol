// packages/pact/src/assemble/revoke-invite.ts — REVOKE_INVITE (D14) (PACTS §7.5).

import { buildEvent } from './common.js';
import type { Clock, Event } from '../types.js';

export interface RevokeInviteInput {
  /** evHash of the INVITE being cancelled. */
  ref: string;
  /** Reason (optional, ≤ 256 chars). */
  rs?: string;
}

/**
 * Assembles REVOKE_INVITE against the verified prefix `events` (D14):
 * cancels an unused invite by its evHash.
 *
 * @param events - The verified journal prefix.
 * @param input - `ref` — evHash of the INVITE to cancel; optional reason.
 * @param signerKeys - Pact keys of the signing members (quorum decides).
 * @param clock - Optional clock injection (Р4); defaults to the
 *   system clock.
 * @returns The assembled, verified REVOKE_INVITE event.
 * @throws {@link PactError} on any verification failure (B-7).
 *
 * @example
 * ```ts
 * const cancel = assembleRevokeInvite(events, { ref: inviteHash }, [founderKey]);
 * ```
 */
export function assembleRevokeInvite(events: Event[], input: RevokeInviteInput, signerKeys: Uint8Array[], clock?: Clock): Event {
  return buildEvent(events, 'REVOKE_INVITE', {
    ref: input.ref,
    ...(input.rs !== undefined ? { rs: input.rs } : {}),
  }, signerKeys, clock);
}
