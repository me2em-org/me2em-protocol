// packages/pact/src/assemble/reverse-act.ts — REVERSE_ACT (D19) (PACTS §7.5).

import { buildEvent } from './common.js';
import type { Clock, Event } from '../types.js';

export interface ReverseActInput {
  /** evHash of the ACT being reversed. */
  ref: string;
  /** Reversal kind (D19). */
  k: 'supersede' | 'reversal';
  /** Reason (optional, ≤ 256 chars). */
  rs?: string;
}

/**
 * Assembles REVERSE_ACT against the verified prefix `events` (D19):
 * supersedes or reverses a previous ACT by its evHash.
 *
 * @param events - The verified journal prefix.
 * @param input - `ref` — evHash of the target ACT; `k` — the reversal
 *   kind; optional reason.
 * @param signerKeys - Pact keys of the signing members (quorum decides).
 * @param clock - Optional clock injection (Р4); defaults to the
 *   system clock.
 * @returns The assembled, verified REVERSE_ACT event.
 * @throws {@link PactError} on any verification failure (B-7).
 *
 * @example
 * ```ts
 * const reverse = assembleReverseAct(events, { ref: actHash, k: 'reversal' }, [memberKey]);
 * ```
 */
export function assembleReverseAct(events: Event[], input: ReverseActInput, signerKeys: Uint8Array[], clock?: Clock): Event {
  return buildEvent(events, 'REVERSE_ACT', {
    ref: input.ref,
    k: input.k,
    ...(input.rs !== undefined ? { rs: input.rs } : {}),
  }, signerKeys, clock);
}
