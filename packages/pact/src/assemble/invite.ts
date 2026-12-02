// packages/pact/src/assemble/invite.ts — INVITE (PACTS §7.5, D13).

import { buildEvent } from './common.js';
import type { Clock, Event, Anchor } from '../types.js';

export interface InviteInput {
  /** Display name of the invitee (optional, ≤ 64 chars). */
  dn?: string;
  /** Weight assigned to the invitee (required when the constitution enables weights, B-6). */
  w?: number;
  /** Anchor type of the invitee (D12). */
  an: Anchor;
  /**
   * The invited member's pactPub — the invitee commitment (D13).
   * Required under `im: 'pinned'`; optional per-invite pinning under
   * `bearer` (the ENROLL signer must then match).
   */
  ep?: string;
}

/**
 * Assembles INVITE against the verified prefix `events` (PACTS §7.5,
 * D13): the quorum comes from the constitution active before the event.
 *
 * @param events - The verified journal prefix.
 * @param input - Invite parameters; `ep` is required under
 *   `im: 'pinned'` (D13).
 * @param signerKeys - Pact keys of the signing members (quorum decides).
 * @param clock - Optional clock injection (Р4); defaults to the
 *   system clock.
 * @returns The assembled, verified INVITE event.
 * @throws {@link PactError} on any verification failure (B-7 —
 *   fail-closed).
 *
 * @example
 * ```ts
 * const invite = assembleInvite(events, { an: 'identity' }, [founderKey]);
 * ```
 */
export function assembleInvite(events: Event[], input: InviteInput, signerKeys: Uint8Array[], clock?: Clock): Event {
  return buildEvent(events, 'INVITE', {
    ...(input.dn !== undefined ? { dn: input.dn } : {}),
    ...(input.w !== undefined ? { w: input.w } : {}),
    ...(input.ep !== undefined ? { ep: input.ep } : {}),
    an: input.an,
  }, signerKeys, clock);
}
