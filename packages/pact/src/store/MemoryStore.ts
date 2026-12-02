// packages/pact/src/store/MemoryStore.ts — reference implementation (D42).

import { evHash, ZERO32 } from '../codec.js';
import { PactError } from '../errors.js';
import type { Event } from '../types.js';
import type { JournalStore } from './JournalStore.js';

/**
 * In-memory JournalStore: CAS-append with early chain checks (ph/sq
 * must chain onto the current head — cheap fail-closed defense before
 * the caller's verify), snapshot reads. The tail evHash is maintained
 * incrementally (F-rc3-2) — O(1) per append instead of re-deriving it
 * from the last event on every call.
 *
 * @example
 * ```ts
 * const store = new MemoryStore();
 * await store.append(ZERO32, genesis);
 * console.log(await store.head()); // evHash(genesis)
 * ```
 */
export class MemoryStore implements JournalStore {
  private readonly events: Event[] = [];
  /** Cached JournalHead (F-rc3-2): evHash of the tail, ZERO32 when empty. */
  private headHash: string = ZERO32;

  /**
   * CAS-append with early chain checks: head match, then `ph` and `sq`
   * must chain onto the current state — a cheap fail-closed defense
   * before the caller's verify (F-rc3-2 keeps the tail hash O(1)).
   *
   * @param expectedHead - The JournalHead the caller observed.
   * @param event - The event to append.
   * @throws {@link PactError} `FORK_DETECTED @ store` when the head has
   *   moved since observation or the event does not chain onto it.
   */
  async append(expectedHead: string, event: Event): Promise<void> {
    if (expectedHead !== this.headHash) {
      throw new PactError('FORK_DETECTED', 'store', `expected head ${expectedHead} != current ${this.headHash}`);
    }
    if (event.ph !== this.headHash) {
      throw new PactError('FORK_DETECTED', 'store', `event ph ${event.ph} does not chain onto ${this.headHash}`);
    }
    if (event.sq !== this.events.length) {
      throw new PactError('FORK_DETECTED', 'store', `event sq ${event.sq} != expected ${this.events.length}`);
    }
    this.events.push(event);
    this.headHash = evHash(event);
  }

  /** All events in order.
   *
   * @returns A snapshot array — mutating it does not affect the store.
   */
  async read(): Promise<Event[]> {
    return [...this.events];
  }

  /** JournalHead — evHash of the last event, ZERO32 when empty.
   *
   * @returns The current head hash.
   */
  async head(): Promise<string> {
    return this.headHash;
  }
}
