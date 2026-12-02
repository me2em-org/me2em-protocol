// packages/pact/src/assemble/evict.ts — EVICT — the target does not sign (D26′) (PACTS §7.5).

import { buildEvent } from './common.js';
import type { Clock, Event } from '../types.js';

export interface EvictInput {
  /** pactPub of the removed ACTIVE member. */
  tp: string;
  /** Reason (optional, ≤ 256 chars). */
  rs?: string;
}

/**
 * Assembles EVICT — the target does not sign (D26′): the quorum
 * removes an ACTIVE member from the roster.
 *
 * @param events - The verified journal prefix.
 * @param input - `tp` — pactPub of the removed member; optional reason.
 * @param signerKeys - Pact keys of the signing members (quorum decides).
 * @param clock - Optional clock injection (Р4); defaults to the
 *   system clock.
 * @returns The assembled, verified EVICT event.
 * @throws {@link PactError} on any verification failure (B-7).
 *
 * @example
 * ```ts
 * const evict = assembleEvict(events, { tp: memberPub }, [founderKey]);
 * ```
 */
export function assembleEvict(events: Event[], input: EvictInput, signerKeys: Uint8Array[], clock?: Clock): Event {
  return buildEvent(events, 'EVICT', {
    tp: input.tp,
    ...(input.rs !== undefined ? { rs: input.rs } : {}),
  }, signerKeys, clock);
}
