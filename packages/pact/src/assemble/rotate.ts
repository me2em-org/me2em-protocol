// packages/pact/src/assemble/rotate.ts — ROTATE_KEY — parent + new key sign (D39) (PACTS §7.5).

import { buildEvent } from './common.js';
import { PactError } from '../errors.js';
import type { Clock, Event } from '../types.js';

export interface RotateInput {
  /** New pactPub of the member (≠ current). */
  np: string;
  /** CompromisedAt window (optional, D20): acts by the old key after `ca` reject. */
  ca?: number;
}

/**
 * Assembles ROTATE_KEY — exactly parent + new key sign (D39): the
 * roster entry (weight, membership id, voucher) moves to the new key.
 *
 * @param events - The verified journal prefix.
 * @param input - `np` — the new pactPub; optional `ca` compromise
 *   window (D20).
 * @param signerKeys - Exactly two keys — the current (parent) and the
 *   new pact key, in any order (the parent is derived from the
 *   signature set).
 * @param clock - Optional clock injection (Р4); defaults to the
 *   system clock.
 * @returns The assembled, verified ROTATE_KEY event.
 * @throws {@link PactError} `MALFORMED @ assemble` when `signerKeys`
 *   is not exactly two keys; verification failures propagate from
 *   {@link finalize}.
 *
 * @example
 * ```ts
 * const rotate = assembleRotate(events, { np: newPub }, [oldKey, newKey]);
 * ```
 */
export function assembleRotate(events: Event[], input: RotateInput, signerKeys: Uint8Array[], clock?: Clock): Event {
  // D39: exactly parent + new key — rejected before building (distinct
  // keys are enforced by signaturesFor, §7.6).
  if (signerKeys.length !== 2) {
    throw new PactError('MALFORMED', 'assemble', 'ROTATE_KEY: exactly two signer keys — parent + new (D39)');
  }
  return buildEvent(events, 'ROTATE_KEY', {
    np: input.np,
    ...(input.ca !== undefined ? { ca: input.ca } : {}),
  }, signerKeys, clock);
}
