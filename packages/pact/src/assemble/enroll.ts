// packages/pact/src/assemble/enroll.ts — ENROLL — self-event, the joiner signs (PACTS §7.5).

import { buildEvent } from './common.js';
import { PactError } from '../errors.js';
import type { Clock, Event, Voucher } from '../types.js';

export interface EnrollInput {
  /** evHash of the INVITE being accepted (D14). */
  ref: string;
  /** Display name (optional, ≤ 64 chars). */
  dn?: string;
  /** Weight — must repeat the INVITE weight verbatim (B-6). */
  w?: number;
  /** Voucher hash-commit of the joiner (optional, D34). */
  vc?: Voucher;
}

/**
 * Assembles ENROLL — self-event, exactly the joiner signs (PACTS
 * §7.5); `w` must repeat the INVITE weight verbatim (B-6).
 *
 * @param events - The verified journal prefix.
 * @param input - `ref` — evHash of the accepted INVITE; optional
 *   display name, weight and voucher commit (D34).
 * @param signerKeys - Exactly one key — the joiner's pact key.
 * @param clock - Optional clock injection (Р4); defaults to the
 *   system clock.
 * @returns The assembled, verified ENROLL event.
 * @throws {@link PactError} `MALFORMED @ assemble` when `signerKeys`
 *   is not exactly one key; verification failures propagate from
 *   {@link finalize}.
 *
 * @example
 * ```ts
 * const enroll = assembleEnroll(events, { ref: inviteHash }, [joinerKey]);
 * ```
 */
export function assembleEnroll(events: Event[], input: EnrollInput, signerKeys: Uint8Array[], clock?: Clock): Event {
  // §7.5: exactly the joiner signs.
  if (signerKeys.length !== 1) {
    throw new PactError('MALFORMED', 'assemble', 'ENROLL: exactly the joiner signs');
  }
  return buildEvent(events, 'ENROLL', {
    ref: input.ref,
    ...(input.dn !== undefined ? { dn: input.dn } : {}),
    ...(input.w !== undefined ? { w: input.w } : {}),
    ...(input.vc !== undefined ? { vc: input.vc } : {}),
  }, signerKeys, clock);
}
