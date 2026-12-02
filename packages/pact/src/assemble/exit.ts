// packages/pact/src/assemble/exit.ts — EXIT — self-event, the exiting member signs (D18a) (PACTS §7.5).

import { buildEvent } from './common.js';
import { PactError } from '../errors.js';
import type { Clock, Event } from '../types.js';

export interface ExitInput {
  /** Reason (optional, ≤ 256 chars). */
  rs?: string;
}

/**
 * Assembles EXIT — self-event, signed by the exiting member's current
 * key (D18a); the member leaves the ACTIVE roster.
 *
 * @param events - The verified journal prefix.
 * @param input - Optional reason (≤ 256 chars).
 * @param signerKeys - Exactly one key — the exiting member's pact key.
 * @param clock - Optional clock injection (Р4); defaults to the
 *   system clock.
 * @returns The assembled, verified EXIT event.
 * @throws {@link PactError} `MALFORMED @ assemble` when `signerKeys`
 *   is not exactly one key; verification failures propagate from
 *   {@link finalize}.
 *
 * @example
 * ```ts
 * const exit = assembleExit(events, { rs: 'leaving' }, [memberKey]);
 * ```
 */
export function assembleExit(events: Event[], input: ExitInput, signerKeys: Uint8Array[], clock?: Clock): Event {
  // D18a: exactly the exiting member's current key signs.
  if (signerKeys.length !== 1) {
    throw new PactError('MALFORMED', 'assemble', 'EXIT: exactly the exiting member signs (D18a)');
  }
  return buildEvent(events, 'EXIT', {
    ...(input.rs !== undefined ? { rs: input.rs } : {}),
  }, signerKeys, clock);
}
