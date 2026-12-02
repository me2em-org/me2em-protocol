// packages/pact/src/assemble/amend.ts — AMEND — quorum from the constitution BEFORE the event (B-4/D23) (PACTS §7.5).

import { buildEvent } from './common.js';
import type { Clock, Event, Constitution } from '../types.js';

export interface AmendInput {
  /** The FULL new constitution (B-5 validated). */
  cn: Constitution;
  /** Note (optional, ≤ 32 chars). */
  no?: string;
}

/**
 * Assembles AMEND against the verified prefix `events` (B-4/D23):
 * the quorum is taken from the constitution BEFORE the event; keys
 * are never touched by AMEND.
 *
 * @param events - The verified journal prefix.
 * @param input - The FULL new constitution; optional note (≤ 32 chars).
 * @param signerKeys - Pact keys of the signing members (quorum decides).
 * @param clock - Optional clock injection (Р4); defaults to the
 *   system clock.
 * @returns The assembled, verified AMEND event.
 * @throws {@link PactError} on any verification failure (B-7).
 *
 * @example
 * ```ts
 * const amend = assembleAmend(events, { cn: stricter }, [founderKey]);
 * ```
 */
export function assembleAmend(events: Event[], input: AmendInput, signerKeys: Uint8Array[], clock?: Clock): Event {
  return buildEvent(events, 'AMEND', {
    cn: input.cn,
    ...(input.no !== undefined ? { no: input.no } : {}),
  }, signerKeys, clock);
}
