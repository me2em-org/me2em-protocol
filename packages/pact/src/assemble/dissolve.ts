// packages/pact/src/assemble/dissolve.ts — DISSOLVE — default threshold any (A2) (PACTS §7.5).

import { buildEvent } from './common.js';
import { PactError } from '../errors.js';
import type { Clock, Event } from '../types.js';

export interface DissolveInput {
  /** Reason (optional, ≤ 256 chars). */
  rs?: string;
}

/**
 * Assembles DISSOLVE against the verified prefix `events` — default
 * threshold `any` (A2, deadlock-free exit).
 *
 * @param events - The verified journal prefix.
 * @param input - Optional reason (≤ 256 chars).
 * @param signerKeys - Pact keys of the signing members (≥ 1; the
 *   quorum defaults to `any` unless the constitution overrides
 *   DISSOLVE).
 * @param clock - Optional clock injection (Р4); defaults to the
 *   system clock.
 * @returns The assembled, verified DISSOLVE event.
 * @throws {@link PactError} `MALFORMED @ assemble` when no signer key
 *   is given; verification failures propagate from {@link finalize}.
 *
 * @example
 * ```ts
 * const dissolve = assembleDissolve(events, { rs: 'unrecoverable deadlock' }, [memberKey]);
 * ```
 */
export function assembleDissolve(events: Event[], input: DissolveInput, signerKeys: Uint8Array[], clock?: Clock): Event {
  // §7.5: ACTIVE members sign — at least one key is required.
  if (signerKeys.length < 1) {
    throw new PactError('MALFORMED', 'assemble', 'DISSOLVE: at least one signer is required');
  }
  return buildEvent(events, 'DISSOLVE', {
    ...(input.rs !== undefined ? { rs: input.rs } : {}),
  }, signerKeys, clock);
}
