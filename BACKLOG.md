# Me2eM Protocol — Development Backlog

Baseline: core **1.0.0-rc.11**, crypto **1.0.0-rc.2**, react **1.0.0-rc.5** (648 tests =
core 364 · crypto 182 · react 102). tsc/build-docs clean per package.
The release-candidate line of the LTS program (PR-12); the API stabilizes
through the `rc.N` line and freezes at `v1.0.0` stable. The original tracking baseline (core 0.7.0-alpha.2 = 438 tests) is history.
npm (2026-12-05): **@me2em/core 1.0.0-rc.11 published as `latest`** —
tag `v1.0.0-rc.1` on the publish source `9bcf0f3`; verified by
dist-tags and a clean-install consumer smoke (all four core exports).
**@me2em/crypto 1.0.0-rc.1 published as `latest`** the same day —
published with `--tag rc`, then re-pointed via `npm dist-tag add`,
the `rc` tag removed (core convention: no prerelease tag next to
`latest`); git tag `crypto-v1.0.0-rc.1` on `095b29b`. Verified by
dist-tags and a clean-install consumer smoke: 54 exports, runtime
deps exactly `@me2em/core ^1.0.0-rc.1`, `@scure/base ^2.4.0`,
`@scure/bip39 ^1.6.0`, `hash-wasm ^4.12.0` — the BL-41/BL-45 fixes
are visible in the published manifest. The react publish follows
separately (react on readiness) — its npm line is still the alpha
(0.1.0-alpha.2).
This document is **advisory** — a recommendation list for future
development, not part of the shipped API contract.

## Workflow

- Priorities: **P1** correctness/security (next release) → **P2**
  robustness → **P3** protocol extensions (0.8+) → **P4** cosmetics.
- Statuses: `open` → `in-progress` → `done` | `declined` (with rationale).
- Closing an item: reference the commit and the test file.
- Anything touching key derivation (info strings, salts) MUST ship as a
  new versioned string (`/v2`) with a migration note — never in place.
- Publishing: only from `packages/*` directories (`pnpm --filter`),
  never from the workspace root (root is `"private": true`).
- Publication checklist (DR-4): fresh `pnpm build` and a green
  `pnpm --filter <pkg> lint` before publish (the per-package lint
  gate works for a single-package publish exactly as for the
  workspace-wide `pnpm -r lint`); `pnpm publish --tag alpha`;
  post-checks — `npm view <pkg>@<ver> dependencies`, tarball
  inspection, and a clean-install build of a real consumer
  (workspace linking masks published-manifest issues). npm serves
  metadata before the tarball (2–5 min) — not an error.
- Status checks: pushing to `main` must never bypass required status
  checks — CI must actually run (lesson of 2026-10-30).
- TSDoc is the source of the per-package API docs
  (core/crypto/react.me2em.com); TypeDoc runs with
  `treatWarningsAsErrors: true` — every exported symbol needs complete
  TSDoc (description, params/returns, `@example` for non-trivial API).
- `crypto` namespace includes documented raw Ed25519 wrappers
  (`crypto/ed25519.ts`): they are part of the frozen-at-`v1.0.0` public API
  (specs/v1.0.md §12.2), kept for TSDoc documentation ownership and
  `@noble` typing isolation under `treatWarningsAsErrors`; removal after
  `v1.0.0` is a breaking 2.0.0 decision — do not propose (PLAN amendment A5).
- Versioning: independent per-package semver. Cross-package
  dependencies inside the monorepo use `workspace:^` — `pnpm publish`
  substitutes `workspace:*` with an EXACT version, which breaks
  consumers on every release (DR-4). Changesets adoption planned
  before 1.0.
- Git tags: release tags are per-package — `<pkg>-v<version>`
  (`crypto-v1.0.0-rc.1`, `react-v1.0.0-rc.1`, `crypto-v1.0.0-rc.2`,
  …). Packages share version numbers but release from different
  commits, so a bare `v<version>` is ambiguous. Historical exception:
  `v1.0.0-rc.1` remains the core release tag; every tag created after
  it uses the prefixed scheme.
- Spec self-sufficiency: iteration specs must be executable in a fresh
  agent session — no references to prior conversations; all context
  inline.
- Commit workflow: the agent does NOT commit; the architect reviews
  and runs the commit commands provided after acceptance.
- Terminology: protocol terms are domain-neutral (normative glossary:
  root GLOSSARY.md); every use case assigns its own domain
  interpretation. Normative for all READMEs, specs, and articles.
- Brand: writing canon — Me2eM (human-facing) / me2em (machine:
  npm, code identifiers, domains, URLs, CLI); `Me2em` is forbidden.
  Normative text: root README → Brand & Naming (DR-5).

## P1 — Correctness & Security

*(empty — closed in 0.6.0/0.7.0-alpha.1)*

## P2 — Robustness, Infrastructure & Package Strategy

- **BL-31 · done · Replay window for channels.**
  Implemented in `crypto/replay-window` (security-batch item F7,
  2026-11-03): sliding
  window of the last 1000 successfully decrypted sequences per
  channel — duplicates inside the window rejected (REPLAY_DETECTED),
  bounded out-of-order delivery accepted, FIFO eviction (evicted
  sequences can replay again — documented trade-off), failed decrypts
  do not consume window slots, window resets on epoch rotation.
  Merged as #37 (2026-11-03).
- **BL-32 · open · PreKeyStorage IDB implementation.**
  The `PreKeyStorage` contract (persisted SPK/OTK batches under the
  non-extractable cache key) is defined but only the in-memory test
  implementation exists. The IndexedDB implementation follows the
  proven pattern (IdentityContextIDBStorage in @me2em/react).
  Prerequisite for the async messaging profile of BL-27.
- **BL-33 · open · Argon2id cloud-backup mode (product decision).**
  The primitive is done (kdf/argon2, profiles, verifyArgon2). Missing:
  the PRODUCT decision + flow (opt-in encrypted seed backup in cloud).
  Requires: UI flow, envelope format for seed backup, recovery UX.
  Blocked on product priority, not engineering.
- **BL-34 · done · CI pipeline maintenance.**
  Shipped (CI1): gitleaks v3 (org license), build-first order (fixed
  TS2307 class), CodeQL v4 security-extended, pnpm store caching,
  ubuntu-24.04 pin. Coverage thresholds enforced in-repo via vitest
  configs (PR-4, A7): core 90/90, crypto 90/90, react ratcheted at
  82/71 — raise react to the 90/90 target with its next test slice
  (this item); the CI wiring diff is supplied to the architect in the
  PR-4 description (wired into `ci-security.yml` from PR-13, A7 done).
  Shipped (PR-31): eslint flat config for the whole workspace —
  root-owned toolchain (eslint, typescript-eslint, eslint-plugin-
  react-hooks, globals in the ROOT devDependencies; core's own eslint
  devDep removed), one root `eslint.config.mjs`, per-package
  `lint: eslint .` scripts; first pass triaged 940 findings to zero
  errors (generated TypeDoc assets ignored; 49 real findings fixed;
  three rationale line-disables in the freshly race-fixed hooks,
  render-phase refactor tracked post-1.0.0).
  Shipped (PR-32): dependency audit is a **blocking gate**
  (`pnpm audit --prod --audit-level high`), triage policy in
  CONTRIBUTING.md → «Dependency audit policy»; the Lint
  `continue-on-error` mask is removed (architect-applied hunks on
  #31/#32; main green with both gates real: 1cf61fd, 5b3ff0f).
  Closed (2026-11-03, this sweep): branch protection with the required
  check set (Build & Test, CodeQL, CodeQL SAST, gitleaks) confirmed by
  the architect (the protection API is admin-only — HTTP 403 for the
  agent token, so the confirmation is the architect's; the
  2+-stable-runs precondition was met long ago). Evidence since
  confirmation: five consecutive security-batch PRs (#36–#40) merged
  green with the full required set plus the Pages deploy, and the
  test-count baseline in the header is kept live per-PR (646 as of
  #40).
- **BL-37 · in-progress · npm dist-tag maintenance.** Core half
  **done (2026-11-03)**: the @me2em/core rc.1 publish shipped with
  `--tag latest`, so a plain `npm install @me2em/core` resolves to
  1.0.0-rc.1 (verified via dist-tags). The `alpha` tag stays at
  0.7.0-alpha.2 — exact pins are unaffected, and `dist-tag rm` is
  declined for now (it would break `@alpha` consumers). Crypto half
  **done (2026-11-03)**: @me2em/crypto 1.0.0-rc.1 published with
  `--tag rc`, then `latest` re-pointed via `npm dist-tag add` and the
  `rc` tag removed (core convention: no prerelease tag next to
  `latest`) — a plain `npm install @me2em/crypto` resolves to
  1.0.0-rc.1 (verified via dist-tags). Still open: re-point
  @me2em/react `latest` (0.1.0-alpha.1) when the react rc.1 line
  publishes.
- **BL-39 · open · Audit vendor / bug bounty search (D7, PLAN-LTS §9).**
  The search starts **at the developer's discretion** — there is no
  fixed PR deadline (amended 2026-11-01 per architect: the old
  "start by PR-8" milestone is dropped). Planning facts, not
  deadlines: typical lead time is 4–10 weeks and the external audit
  runs on the PR-11 code freeze, so an early start simply leaves more
  runway. This is the release gate: external audit or bug bounty
  (D7) before v1.0.0 (see the DR-6 entry). Architect-owned track
  (PLAN-LTS §9, outside agent scope); tracked here so the track is
  not lost between PRs.
- **BL-41 · done · Reconcile `@me2em/crypto` dependency spec with
  DR-4 before the crypto rc.1 publish (O2).**
  Shipped (PR #43): `packages/crypto/package.json` declares
  `"@me2em/core": "workspace:^"` + lockfile refresh; the pack check
  proved the tarball carries `^1.0.0-rc.1`, and the published
  manifest itself now confirms the substitution — the exact-pin
  incident class (react 0.1.0-alpha.1) is closed for crypto. Landed
  before the crypto 1.0.0-rc.1 publish (2026-11-03), as required.
- **BL-43 · done · Password char-selection modulo bias.**
  Shipped (PR #44): `generateSecurePassword` now takes every random
  index — per-class selection (8 guaranteed slots), fill, and
  shuffle — from the F2 rejection-sampling helper `randomIntBelow`; the
  ±5% within-class skew on the 26-char classes is gone. The dead
  `randomBytes` selection path and its import are removed; the
  `password-shuffle-bias.mjs` null model collapses from
  selection-corrected to uniform-within-class (the same χ² now guards
  selection AND shuffle). CI pins the fix deterministically: a
  scripted `getRandomValues` queue feeds `0xffffffff` (in the rejected
  partial-residue class for n = 26) — a modulo-based path would yield
  `255 % 26 = 21` → `'v'`; the pin asserts `'v'` can never appear
  (flagged during the PR-C review (#38, 2026-11-03); non-blocking for
  rc.1 per the architect's review decision).
- **BL-45 · done · Phantom dep `@scure/bip39` broke the crypto dist
  at runtime.**
  Shipped (PR #45): `src/validation/seed.ts` imported `@scure/bip39`
  without declaring it; tsup inlined the (undeclared) package and the
  inlined copy's `import { utils } from '@scure/base'` fails against
  `@scure/base` 2.x (post-F6, no `utils` export) — a module-level
  SyntaxError made `dist/index.js` unimportable for consumers while
  the src-based vitest suite stayed green (found 2026-11-03 while
  re-running the bias script against the built artifact). Fix:
  declare `"@scure/bip39": "^1.6.0"` (externalized; same 1.x family
  as core) + `test/dist-artifact.spec.ts` smoke pinning the published
  graph. Evidence: uniform-null χ² on the PRE-fix dist = 145–146
  (FAIL, bias detected); post-fix = 80 / 89 (PASS, E = df = 87).
  Blocks the crypto rc.1 publish until merged.
- **BL-46 · done · `@noble/curves` was a runtime import declared as a
  devDependency (same phantom class, non-breaking).**
  Shipped (PR #47): `@noble/curves ^1.8.1` moved to `dependencies`
  (the range already matched core's) — tsup externalizes it, so the
  dist no longer ships a private noble copy; noble dedups with
  `@me2em/core`'s. Entry correction: `@noble/hashes` was never
  directly imported by crypto (HKDF is native WebCrypto, Argon2id is
  hash-wasm) — it arrived transitively via `@noble/curves` (its own
  `@noble/hashes@1.8.0`) and is dropped from devDependencies instead
  of promoted. Evidence: `dist/index.js` 97.1 KB → 29.8 KB (−69%),
  the bare `@noble/curves/ed25519.js` import preserved, zero noble
  inlining left; pack check shows the new runtime dep; 648 tests
  green. Non-breaking: devDeps never ship; rc.1 (published) keeps
  the runtime-safe inlined copy — this lands with the next crypto
  publish.
- **BL-47 · open · react: dispose parity on identity swap/clear (react
  rc.2).** `Me2emProvider` drops the previous `Identity` without
  `dispose()` on both lifecycle exits — `activateIdentity()` overwrites
  the handle, `clearIdentity()` nulls it — so old key material is never
  zeroed even though core rc.2 ships an idempotent `dispose()` +
  `DisposedError`. Verdict (2026-11-04, PR #53 follow-up): code fix in
  react rc.2 — ref-mirror + dispose before swap and in
  `clearIdentity()`, never inside state updaters (StrictMode
  double-invoke, F3/R15 pattern); needs a generation counter on
  `activateIdentity` (load-race class: two in-flight `fromSeed` may
  land out of order and dispose the newer handle). No API change;
  ~25 LOC + 2–3 tests. Slotted for the react rc.2 train with the
  JSDoc fold (BL-48/BL-49, R5–R7).
- **BL-48 · open · react: identitySeed retention in flow state — docs
  now, opt-in consume in v1.1.** The reducer keeps raw seed bytes in
  state after activation (`identity-flow.ts:59` 'verified',
  `:35` 'imported'); no react hook reads it past 'seed-generated', so
  retention is pure exposure surface (R15 class). Verdict
  (2026-11-04): rc.2 = JSDoc contract on
  `IdentityFlowState.identitySeed` ("retained by design, does not
  self-consume"); auto-nulling at CONFIRM_WORDS is an observable
  behavior change for headless consumers (public state type) → v1.1,
  as an explicit `discardSeed()` action so the app decides when to
  drop the material.
- **BL-49 · open → won't-fix (by design) · react: deterministic grid
  seed in SeedPhraseVerify.** `baseSeed = 42`
  (`SeedPhraseVerify.tsx:28`) drives only the cosmetic verification
  grid shuffle — decoys come from the public wordlist, retry already
  varies it (`baseSeed + retryCount + 1`); not a security control,
  determinism aids tests/SSR. Verdict (2026-11-04): keep as-is, no
  `randomSeed` prop in 1.0 (no driver during freeze); one JSDoc line
  in rc.2 ("grid shuffle is deterministic by design, not a security
  control"); revisit a prop only on a real consumer request (v1.1+).
- **BL-50 · open · react: structured errors ({handle, error}) instead
  of string error — post-freeze v1.1.** Flow hooks surface `error` as
  `string | null`; a `{handle, error}` union would let apps branch on
  failure cause. Observable shape change at rc → v1.1 (verdict
  2026-11-04, PR #53 follow-up).
- **BL-51 · done · react: `useSession` does not renew on return to
  visibility.** External-agent remark #8 (PR #53 follow-up,
  2026-11-04). Entry correction: the record originally filed here
  ("seed/clipboard hygiene on tab hide", citing remark #7) was a
  mislabel — the tracked issue is #8, session renewal; seed-display
  reachability stays R15 "by design". Mechanics: auto-renewal ran on
  the half-life `setTimeout` alone; background tabs throttle timers
  (clamped wakeups) and fully suspend them while frozen (Memory
  Saver, mobile backgrounds), so on return the session could already
  be past half-life or expired while the overdue timer had not yet
  fired. Shipped (PR #56): a `visibilitychange` listener renews
  proactively when the document becomes visible and the session is
  past its half-life point (`expiresAt − ttl/2`, the same threshold
  the timer uses); respects `autoRenew: false`; `renew()` clears and
  reschedules the timer, so no double-renewal. Pinned by 3 tests
  (renew past half-life incl. hidden-event no-op, no-op before
  half-life, opt-out).
- **BL-52 · open · react: unify the half-life formula in `useSession`
  (timer vs visibility paths).** PR #56 review follow-up, non-blocking
  (2026-11-04). The timer path schedules
  `Math.floor((expiresAt*1000 − Date.now()) / 2)`
  (`useSession.ts:133`) — a dynamic half of the *remaining* TTL from
  the moment of scheduling — while the visibility path checks the
  fixed point `(expiresAt − ttl/2) * 1000`
  (`useSession.ts:171`). Equivalent while `options.ttl` is constant;
  they diverge if `ttl` changes mid-session before the
  `useEffect([handle, renew])` renew re-creates the session (narrow
  window — code smell, not a bug). Fix: extract a
  `halfLifePointMs(session, ttl)` helper and drive **both** paths from
  it (timer delay `max(halfLifePointMs − now, 1000)`); one formula, no
  future drift.
- **BL-53 · open · react: replace real-timer sleeps in the BL-51
  visibility tests with `waitFor`.** PR #56 review follow-up,
  non-blocking (2026-11-04). The three new tests assert the
  hidden-event no-op behind
  `await new Promise((r) => setTimeout(r, 50))`
  (`useSession.spec.tsx:235/285/325`) — ~150 ms of real-wait overhead
  per run (safe only because the fake timers fake `Date` but not
  `setTimeout`). Swap each for a `waitFor` on the same assertion — no
  semantic change, no sleeps. Optional same-file extension: the older
  timer-path tests sleep 2–3 s (`useSession.spec.tsx:151/191`) and can
  move to bounded `waitFor` too.
- **BL-55 · open · `deriveStateKey` + structuredClone-safe `Channel`
  brand (`@me2em/react` persistence).** `Channel` (D1 in
  `@me2em/crypto`) carries a symbol-keyed runtime brand
  (`Symbol('Channel')`, non-enumerable via `Object.defineProperty`) —
  the structured clone algorithm does **not** transfer symbol-keyed
  properties, so `structuredClone(channel)` produces an object that
  fails `isChannel()` and is rejected by every channel API with
  `INVALID_ARGUMENT`. This matters when `@me2em/react` begins cloning
  `Channel` across boundaries that use `structuredClone` — IndexedDB
  persistence, Web Worker message passing, or a warm-restart pattern
  (see BL-27: "Isolation and warm-restart patterns live in
  `@me2em/react`"). The fix has two halves: (1) a new `deriveStateKey`
  function in `@me2em/core` (session-bound state key, companion to the
  existing `derivePassword`/`deriveChannelKey` rotation model), and
  (2) `Channel`'s brand switched from symbol-keyed to a non-enumerable
  string-keyed property (e.g. `_me2emChannel`) so the structured clone
  algorithm preserves it. Both halves ship together in a single PR
  after `@me2em/solana` Ф3. **Not related to the crypto security
  batch or solana** — tracked here so the React persistence path does
  not regress. Reviewer note until the fix lands: `@me2em/react` MUST
  NOT clone `Channel` via `structuredClone`; it MUST hold the channel
  as an opaque reference (object identity) or re-derive from the
  shared secret at the consumer boundary.
  **Name note (rc.9):** `deriveStateKey` stays reserved for THIS task
  (the session-bound react-persistence key). The resource access-state
  key shipped in core rc.9 as **`Handle.deriveResourceKey`** instead
  (epoch/revision model, salt `me2em/resource/`, `revision: 0` =
  locked state) — see `specs/tz-core-rc9-states.md`; the two must not
  be confused or merged.
- **BL-54 · open · `parseLutAddresses` — explicit minimal-length
  check.**
  `packages/solana/src/lut.ts` currently fails closed on a short
  buffer only *indirectly*: `readOptionPubkey` reads `undefined` past
  the end of the array and throws, which the outer `try/catch`
  converts to `null`. This works, but a short buffer is a
  distinguishable failure that deserves an explicit guard before any
  reads: `if (raw.length < 22) return null;` (minimum = discriminator
  4 + deactivationSlot 8 + lastExtendedSlot 8 + lastExtendedSlot
  StartIndex 1 + authority tag 1). Add the guard + a test that
  constructs a 21-byte buffer. Non-blocking for rc.3 (current
  behaviour is fail-closed); robustness only.
- **BL-56 · open · `#verifyAmount` — string-based SOL→lamports
  parsing.**
  `SolanaPaymentVerifier.#verifyAmount`
  (`packages/solana/src/verify.ts`) converts `request.amount` to
  lamports via `BigInt(Math.round(parseFloat(amount) * 1e9))`. For the
  current whole-unit SOL contract (≤ 9 decimals, seller-controlled)
  this is exact — but `parseFloat` for money is a latent precision
  hazard if the amount ever carries more than 9 decimal digits.
  Replace with string-based parsing:
  ```ts
  function solToLamports(amount: string): bigint {
    const parts = amount.split('.');
    const whole = parts[0] || '0';
    const frac = (parts[1] || '').padEnd(9, '0');
    if (frac.length > 9) {
      throw new TypeError(`verifyPayment: amount has more than 9 decimals: ${JSON.stringify(amount)}`);
    }
    return BigInt(whole) * 1_000_000_000n + BigInt(frac);
  }
  ```
  Add tests: `'0'`, `'1'`, `'1.0'`, `'1.23456789'` (exact lamports),
  `'0.000000001'` (1 lamport), `'1.2345678901'` (throws — >9 decimals).
  Non-blocking for rc.3 (amount is seller-controlled ≤ 9 decimals);
  robustness only.
- **BL-57 · open · `verify.spec.ts` fixtures — realistic base58
  addresses.**
  `packages/solana/test/verify.spec.ts` uses string literals
  `'refPubkey123'`, `'payTo123'`, `'otherRef123'` as `reference` /
  `payTo` values. `#containsReference` compares strings
  (`staticKeys.includes(reference)`), so mocks work — but the values
  are not realistic base58 32-byte pubkeys, and a future change that
  adds an address-format check (e.g. `isValidSolanaAddress`) would
  silently break the tests. Replace the literals with
  `base58.encode(crypto.getRandomValues(new Uint8Array(32)))` (a
  fixed seed per test for determinism). Non-blocking for rc.3 (mocks
  work); test realism only.

- **BL-60 · done · build-docs broken — typedoc 0.28.20 × minimatch 11.x.**
  Surfaced 2026-12-08 by `pnpm -r --filter './packages/*' run build-docs`
  during the develop actualization sweep (a486b28 follow-up). Root cause:
  overrides were split between `pnpm-workspace.yaml` and root `package.json`
  `pnpm.overrides` (two sources, both carrying a global `minimatch` entry),
  so the scoped `typedoc>minimatch: ^10.2.5` never took effect — typedoc
  resolved to minimatch 11.x and crashed (`TypeError: mini.matchOne is not
  a function`; `matchOne` was removed in minimatch 11.x). Fix (2026-12-08):
  consolidated ALL overrides into `pnpm-workspace.yaml` (single source,
  pnpm 10 convention) and removed `pnpm.overrides` from root `package.json`.
  typedoc now resolves to `minimatch@10.2.6` (scoped override effective);
  every other minimatch consumer stays on `minimatch@11.0.10`. Verified:
  `pnpm -r build-docs` green for all 6 packages (typedoc HTML generated);
  build / typecheck / lint / test green (1243 tests); the CI gate
  `pnpm audit --prod --audit-level high` stays clean. Trade-off: 2 moderate
  dev-only minimatch advisories now surface on the `.>typedoc>minimatch`
  path (GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4) — accepted, see BL-62.
- **BL-61 · open · @noble/hashes major drift (non-breaking, defer).**
  core declares `@noble/hashes: ^2.2.0`, crypto declares `^1.8.0` (different
  majors; `@noble/curves` already matches at `^1.8.1`). Non-breaking:
  `pnpm -r typecheck` is green after build (verified 2026-12-08, 1243 tests
  passed). Align both packages on one major in a future coordinated bump —
  investigate whether crypto re-exports core hash types (if so, align on
  `^2.x` and migrate crypto's call sites).

- **BL-62 · open · Accepted dev-only minimatch 10.x vulns in typedoc subtree.**
  Consolidating overrides (BL-60 fix) made the scoped `typedoc>minimatch:
  ^10.2.5` effective, so typedoc 0.28.20 (the latest release, which requires
  minimatch ^10.2.5) now resolves to `minimatch@10.2.6`. minimatch 10.x
  carries 2 moderate advisories — GHSA-g3hv-75wg-m249 (DoS via globparts
  amplification, patched >=11.0.1) and GHSA-c859-jr93-m5j4 (`minimatch.escape`
  output mismatch, patched >=11.0.8). There is NO safe minimatch 10.x (both
  patch only in 11.x), and minimatch 11.x breaks typedoc 0.28.20 (`matchOne`
  removed). Accepted (2026-12-08): the path is `.>typedoc>minimatch` —
  dev-only (typedoc runs `build-docs` over the repo's own sources, no
  untrusted glob input); `pnpm audit --prod` is clean and the CI gate
  `--prod --audit-level high` passes. Re-evaluate when typedoc ships a
  release that supports minimatch 11.x (or migrate off typedoc).

## P3 — Protocol Extensions (0.8+)

- **BL-40 · open · Dedicated token-vault derivation path (potential
  v2.0).** USE_CASES.md Scenario 8 builds the token vault by borrowing
  the frozen channel slot (`deriveChannelKey('token-store/<service>')`,
  recipe caveat 2 — deliberate, documented). A future release could add
  a dedicated path `me2em/token-store/v1` with a new public method
  `deriveTokenStorageKey(context)` — additive in shape:
  `deriveChannelKey` stays byte-identical, no existing derivation
  changes; requires a new normative section of the spec and new golden
  vectors. Tracked at the architect's direction as a potential v2.0
  item (2026-11-02, PR-5 review) — no v1.1 rework is planned.
- **BL-42 · open · Media key reuse across files (M5 — explicitly
  deferred).** Reusing one AEAD key (or key schedule) across a
  session's files instead of `generateFileKey()` per file is a
  performance idea, not a defect: the current per-file key is the
  safe default. Requires a new public API (session-scoped key
  registry) and is therefore out of rc scope — deferred per the
  crypto security batch verdict (2026-11-03: "do not implement,
  track in BACKLOG").
- **BL-29 · open · `@me2em/messenger` package.** Target 0.9.
  First vertical: chats, groups (epoch/GK patterns), delivery
  receipts, @me2em/server integration. Pilot consumer: BeSafeChat.
  Depends on BL-28 (done). Verticals keep UI logic in src/react/,
  domain logic in src/headless/.
- **BL-35 · annulled · Publish automation via CI.**
  Annulled 2026-11-24 (architect decision): releases stay **manual** —
  the owner runs them per `RELEASE.md`. Rationale: a past automation
  attempt ended in an npm account block, and releases are infrequent,
  so a documented manual procedure beats a CI workflow. Release policy
  (same decision): rc-line versions publish to the **`latest`**
  dist-tag (never `--tag`; DR-6 разминка stance). History: the
  2026-11-24 verification found no release workflow
  (`.github/workflows/` holds only `ci-security.yml`) — recorded here,
  no work planned. Do not re-open publish automation without a new
  architect decision.
- **BL-06 · done · `sid` (session lineage id) — landed (core rc.10,
  2026-11-24).**
  Renewal rotates `jti`, so a renewed session's lineage could not be
  revoked wholesale. Shipped: `Session.create` stamps a random `sid`
  (never derived from the handle — cross-audience linkability),
  `SessionOptions.sid` threads renewals, `RevocationChecker.isRevoked`
  is consulted with both the `jti` and the lineage `sid` (revoking the
  sid disables the whole lineage). `@me2em/react` rc.5 threads the sid
  across manual/timer/visibility renewals. Golden vectors v5; additive
  under spec §12.1.
- **BL-07 · open · `destroy()` for Identity/Handle/SubHandle.**
  `fill(0)` private key bytes + `destroyed` flag; key operations throw
  afterwards. TSDoc must honestly state GC/JIT limits. Partially
  superseded by the session-bound profile (transient secrets are
  architectural), but stays relevant for the classic fromSeed flow.
  *Status note (PR-12):* the mechanism itself has shipped — `dispose()`
  (PR-5) does `fill(0)` + flag + `DisposedError` on all three classes,
  and the GC/JIT limitation is stated honestly in the core README, in
  `THREAT_MODEL.md` §5.2 and in `SECURITY.md`. What remains is the
  decision whether the residual platform gap justifies anything beyond
  `dispose()`; candidate to close at the next BACKLOG sweep.
- **BL-10 · open · `attRef` — chain compression for narrow channels.**
  Full chain on first contact, verifier caches by `jti`, later tokens
  carry `attRef` only. Cache holds public data; loss degrades
  performance, not security.
- **BL-11 · open · Renewal window for IoT attestation rotation.**
  Verifiers accept a chain expired ≤ N days with a warning flag. Pairs
  with an operator dashboard. Relevant for `@me2em/iot` (BL-30).
- **BL-12 · open · Root public key distribution (DID / transparency log).**
  Bootstrap of trust for third-party verifiers. Elevated relevance:
  messenger vertical + cross-domain attestation verification + AI agent
  mandates (UC-1).
- **BL-13 · open · Re-attestation transparency.**
  Detecting that the same identity was re-attested. Requires an
  append-only attestation event log; depends on BL-12.
- **BL-14 · open · PFS upgrade: Noise-style ratchet for channels.**
  Current channels provide FS at epoch rotation points only (per-message
  HKDF derivation is an interim pattern within an epoch). Full
  Noise-style XK/KK or Double Ratchet gives per-message FS + PCS.
  Channel abstraction is in place (@me2em/crypto channels/) — this is
  the deepest protocol extension on the roadmap.
- **BL-15 · open · Revocation namespaces.**
  Attestations and sessions share one `RevocationChecker`. Priority
  raised: BL-27 ties attestation revocation to group epoch rotation —
  namespace confusion there is dangerous. Convention first
  (`att:` / `sess:` prefixes), split interfaces on demand.
- **BL-20 · done (PR-3) · Real protocol test vectors.**
  `specs/test-vectors.json` — computed through the public runtime API by
  `packages/core/scripts/generate-vectors.ts` (seed, identity/handle/subhandle
  derivation, passwords, channel keys, shared secrets, byte-exact
  attestation tokens, pinned session tokens) and enforced by the golden
  test `packages/core/test/vectors.spec.ts`. X3DH/channel vectors for
  @me2em/crypto remain future work (RFC 5869 vectors already live in
  crypto tests).
- **BL-21 · done (PR-3) · Rewrite specs/core.md against 0.7.0.**
  Shipped as `specs/v1.0.md` (implementation-independent: derivation
  formulas and info strings, canonicalization, token formats, payload
  schemas, both verification modes with error levels, limits
  2048/4096/±30s, issuance/Signer contract). Draft archived to
  `specs/archive/draft-core.md` with a deprecation pointer.
- **BL-22 · annulled · OpenAPI reference server spec.**
  Annulled 2026-11-24 together with the `@me2em/server` package: the
  reference backend is a **product** (We2eM), not a protocol artifact —
  it creates no new entities, it only orchestrates the existing ones
  (sessions, attestations, revocation). The OpenAPI spec would document
  the product, not the protocol; it moves with the product. The DR-7
  draft disposition stays as history; the protocol contract remains
  `specs/v1.0.md` + golden vectors.
- **BL-30 · open · `@me2em/iot` — device-management vertical.**
  Deferred until a real enterprise pilot exists (YAGNI). Merges the
  EV-station and drone-fleet patterns. Splitting later is easy; merging
  two separate packages later is expensive.
- **BL-58 · open · Pacts — horizontal trust primitive.** Signed agreements
  between independent Identities without merging trust roots: deterministic
  Pact Keys (HKDF `me2em/pact/v1/{pid}/{ch}/g{gen}`), append-only Pact
  Journal (11 event types, evHash chaining), anchors Identity/Handle/
  SubHandle as lifetime policy, 2-party co-sign profile first, N-party
  constitution/quotas second. Implementable spec: `specs/tz-pact.md`
  (ТЗ v1.0, rev. 2); base design PACTS.md (D1–D47) lands in `docs/`
  separately. Implementer: separate package @me2em/pact, peer
  @me2em/core >=1.0.0-rc.9 (JCS + isRevokedAt, P0.8 — `specs/
  tz-core-rc9-jcs-revocation.md`); transport via injected Channel,
  optional @me2em/crypto peer. Depends on: BL-15 (namespace
  convention); amplified by BL-12. Target: pact 1.0.0-rc.1
  (M1.0–M1.7, ~6–7 нед.).
- **BL-59 · annulled · `@me2em/idp` as a protocol package.**
  Annulled 2026-11-24 (architect decision, resolving the open question
  in `specs/plan-pact-rc3.md` §9.1): the identity-provider flow is a
  **product** (We2eM), not a protocol artifact — it creates no new
  entities; sessions/attestations/revocation come from `@me2em/core`,
  and the `confirmKey` variant question is closed as moot. The
  attestation-chain resolution inside pacts (error `IDP_UNRESOLVABLE`,
  voucher chains) is unaffected — "idp" there names the verifier's
  resolution step, not a package.

## P4 — Cosmetics

- **BL-16 · open ·** Rename describe titles "Phase 0 …" to semantic names.
- **BL-17 · open ·** `SeedStrength` TSDoc promises 160/192/224; the type
  allows only 128|256. Align doc and type.
- **BL-18 · open ·** Replace `bPayload!` non-null assertion in
  `verifyAttested` step 11 with an explicit branch that throws.
- **BL-23 · open ·** Cosmetic consistency sweep: docblock indent drift,
  stale file-header comments, unused type imports; argon2.spec.ts NFKC
  test comment outdated ("passed as-is") after the NFKC fix.
- **BL-24 · open ·** Final audit of non-English comments across all
  packages (core and react fixed; verify crypto).
- **BL-36 · open ·** Create security@me2em.com (see SECURITY.md).

## Closed

**0.6.0-alpha.1:** BL-01 (UKS binding, `1d8f705`) · BL-02 (fail-closed
`[]`, `bdcd63e`) · BL-03 (verifySignature total, `5e58309`) · BL-05
(ttl validation, `a83d0c6`) · BL-08 (metadata leak,
extractDisplayFields) · BL-09 (Mode 1 semantics decision record) ·
BL-25 (publish pipeline fixed).

**0.7.0-alpha.1:** BL-04 (BIP39 passphrase, seed.spec.ts).

**2026-10-30 (brand, DR-5):** BL-38 (code-comment sweep: 14 lines
across core/crypto src and test — JSDoc/TSDoc prose, the test fixture
`Hello, Me2em!`, the suite name `Me2em Core Functionality`; react
identifiers kept as-is per the machine-text carve-out; historical
quotes in this entry are intentional).

**crypto-0.1.0 (D1–D5):**
- **BL-26 · done · Argon2id in @me2em/crypto.** kdf/argon2 with
  INTERACTIVE/SENSITIVE profiles, verifyArgon2, NFKC normalization.
  hash-wasm dependency scoped to crypto only.
- **BL-27 · done · Session-Bound Context Profile.** Implemented across
  @me2em/crypto D1–D5: X3DH (canonical Signal §3.3, OTK mandatory,
  no zero-fallback), pre-key management (SPK signature verification,
  batch + refill threshold), channels (per-message HKDF keys, replay
  protection via strictly-increasing seq, epoch rotation with forward
  secrecy), key envelopes (self-contained, offline delivery), hPK
  pattern (hashIdentityMaterial, RAM-only). References: Lubimov
  "Beyond Signal", BeSafeChat storage architecture. Isolation and
  warm-restart patterns live in @me2em/react
  (IdentityContextIDBStorage).
- **BL-28 · done · `@me2em/crypto` package.** Published as
  v0.1.0-alpha.1. Final API (evolved from the sketch):
  core (hkdf RFC-verified, x25519SharedSecret full 32B, aead,
  signRaw, secureWipe) · kdf (hashIdentityMaterial, Argon2id) ·
  x3dh (initiateX3DH/completeX3DH, SPK/OTK management, PreKeyBundle) ·
  channels (establish/encrypt/decrypt with REPLAY_DETECTED, rotate
  with epoch FS) · envelopes (wrapKeyForRecipient/unwrapKeyForMe,
  deterministic-IV media chunks) · validation (extended
  SeedValidationResult, password strength + HIBP).
  151 tests. Found and fixed during implementation: BeSafeChat X3DH
  deviations (swapped DH roles, slice(1) truncation, zero-fallback),
  NFKC gap in hash-wasm password handling.

## Decision Records

- **DR-1 (0.7.0)** — Terminology standard: protocol terms are
  domain-neutral; domain interpretations per use case. Normative
  glossary lives in root GLOSSARY.md (moved from the root README,
  2026-10-30). Terms "Session-Bound
  Identity" and "Non-persistent private key" REJECTED as misleading
  (identity is constant, not session-bound; keys are computed, not
  stored) → adopted: **Seed-Derived Identity**, **Transient/Ephemeral
  material**.
- **DR-2 (crypto-0.1.0)** — Documentation use cases approved: UC-1
  AI Agent Delegation, UC-2 IoT Device Hierarchy, UC-3 Multi-Context
  Identity. USE_CASES.md restructured accordingly (EV/Drone → UC-2,
  Corporate Messenger → UC-3, AI Agent → UC-1 added). Examples never
  mix domains.
- **DR-3 (crypto-0.1.0)** — X3DH implemented canonical per Signal
  spec §3.3: EK in DH2/DH3/DH4, OTK mandatory on both sides,
  zero-fallback prohibited. Deviations found in earlier code
  (swapped roles, zero-fallback) documented as anti-patterns.
- **DR-4 (core 0.7.0-alpha.2 / react 0.1.0-alpha.2, 2026-10-30)** —
  Publishing incident and fix. `pnpm publish` substitutes `workspace:*`
  with the EXACT workspace version, so the published react pinned
  `@me2em/core@0.7.0-alpha.1`, whose artifact lacked the `wordlist`
  export its changelog announced — the site build failed with
  `[MISSING_EXPORT] "wordlist"`. Fixes: core alpha.2 ships the real
  re-export (`@scure/bip39 ^1.3.0` added to dependencies); react
  alpha.2 declares `^0.7.0-alpha.2` (source: `workspace:^`). Rules:
  cross-package deps use `workspace:^` (never `workspace:*`, never
  exact pins); every publication is verified as a "package + consumer"
  pair on a clean install; required status checks on `main` are never
  bypassed.
- **DR-5 (2026-10-30)** — Brand writing canon: exactly two forms
  project-wide — **Me2eM** (all human-facing text) and **me2em**
  (machine contexts: npm, code identifiers, domains, URLs, CLI);
  `Me2em` is a forbidden typo form. Normative text: root README →
  Brand & Naming. The rough note formerly appended to this file was
  removed; the documentation sweep (all Markdown, package.json
  descriptions, BACKLOG header) is complete as of 2026-10-30.
  Code comments and test strings were swept the same day (BL-38,
  closed). Code identifiers are machine text and are not renamed;
  archived drafts in specs/draft/ are left as-is.
- **DR-6 (2026-10-30)** — LTS v1.0 program adopted. Final plan:
  [PLAN-LTS-v1.md](./PLAN-LTS-v1.md) (supersedes the internal plan
  draft v2.0 after a code audit at `0b73599`; v3.1 per architect
  review: no-compat mandate — no migration guides, `subjectWallet`/
  D8 → separate `@me2em/solana` TZ, engines >=22). Decisions D1–D9
  accepted (D8 deferred out of core scope); amendments A1–A9 are
  part of the plan; baseline verified: 438 tests green (core 186 /
  crypto 151 / react 101). Work proceeds as ~11 coherent PRs
  (PR map in §5); `main` stays green
  after every merge (same-PR consumer rule A6). Derivation freeze:
  after the 64-byte seed PR, no derivation-affecting change before
  v1.0.0 (§4). Release gated on external audit or bug bounty (D7).
- **DR-7 (2026-10-31)** — Specs tree hygiene (rides in PR-3):
  `specs/archive/` and `specs/draft/` are removed from the working
  tree. Working-tree rule: only live artifacts — the normative spec
  (`specs/v1.0.md`), machine-checkable vectors
  (`specs/test-vectors.json`), active docs. The pre-0.6 draft
  (server-issued sessions, registry-based lookup) is dead
  architecture, incompatible with core 0.6+; everything still
  normative in it is captured by `specs/v1.0.md` and
  `derivation-paths.ts`. The 9-line OpenAPI stub under
  `specs/draft/openapi/` was not a spec — BL-22 will be written
  fresh with `@me2em/server`. (2026-11-24: BL-22 annulled — see the
  BL-22 card; the server flows moved to product scope.) Git history,
  not the tree, retains
  the drafts (retrievable at `e0f4dc5`). This supersedes the
  archive disposition of D9/PLAN-LTS as the final one; those
  records remain untouched as history.

- **DR-8 (2026-11-16)** — Freeze policy revision. The `1.0.0-rc.N` freeze
  is a recommendation, not an absolute: the rc line is a release candidate,
  and breaking changes that improve clarity,
  correctness or security may land in `rc.N+1`, each documented in the
  CHANGELOG with an explicit `**Breaking:**` marker and a rationale. The
  derivation freeze (info strings, salts, formulas; wire formats and
  limits) remains in force throughout the rc line — derivation-affecting
  changes still require a new versioned path and a new vector-file
  revision. The API freeze takes effect at `v1.0.0` stable; from that
  point, additive changes land in 1.x minors and breaking changes
  require 2.0.0 plus a new spec revision. Normative text:
  `specs/v1.0.md` §12.1. Supersedes the "API frozen as of rc.1" language
  in DR-6, README, THREAT_MODEL §8 and the spec's status paragraphs.

## Package Roadmap (strategy)

| Layer | Package | Status |
|---|---|---|
| 0 — primitives | `@me2em/core` | ✅ rc (1.0.0-rc.11) — published as npm `latest` (DR-6) |
| 1 — react bindings | `@me2em/react` | ✅ alpha (0.1.0-alpha.2) |
| 2 — protocol mechanisms | `@me2em/crypto` | ✅ rc (1.0.0-rc.1) — published as npm `latest` |
| 2 — protocol mechanisms | `@me2em/pact` | ✅ rc (1.0.0-rc.5) — BL-58: incremental verification (Б2 closed), golden vectors, rosterDigest |
| 3 — verticals | `@me2em/messenger` | planned (BL-29, pilot: BeSafeChat) |
| 3 — verticals | `@me2em/iot` | deferred (BL-30) |

Dependency rule: strictly upward (verticals → crypto → core); verticals
never depend on each other. Every vertical keeps UI logic in
`src/react/`, domain logic in `src/headless/`.

## Pact (BL-58) — follow-ups

Audit verdicts and the fix rationale: `specs/plan-pact-rc2.md`;
closed findings: `packages/pact/CHANGELOG.md` `[1.0.0-rc.2]` /
`[1.0.0-rc.3]` (including the rc.3 review pass — atomicity invariant
pinned by test, cache keyed by `(tail, height, pid, clock.now())`,
baseline normalized, `pnpm vectors` made explicit/idempotent).

- **Pact · incremental `verifyPrefix` · done (rc.3).** Landed as
  `JournalVerifier` + the `finalize` fast path (audit Б2): a
  hash-committed intermediate state, a fail-closed integrity pass over
  the caller's array on every call, `FORK_DETECTED` on divergence.
  Design `specs/tz-pact-rc3-incremental.md` (RC3-D1…D8); tests
  `packages/pact/test/verify.spec.ts` + `assemble.spec.ts`; bench
  `packages/pact/bench/journal.bench.ts` (integrity pass ~9 µs/event
  vs ~2.9 ms/event full replay).
- **Pact · pinned-`ep` golden vectors · done (rc.3).**
  `specs/test-vectors.json` §pact regenerated (v4): pinned-`ep`
  accept/reject (D13) + chain-liveness (expired/future/alive,
  exp = act.iat — strict `act.iat < exp`); golden consumer
  `packages/pact/test/vectors.spec.ts`; generator
  `packages/pact/scripts/generate-vectors.ts`.
- **Pact · Clock in `MemoryStore.append` · done, re-scoped (rc.3).**
  The store contract is time-free (ТЗ §3.5; skew is verify's job, C3),
  so the literal clock parameter was declined as dead API; the
  substance of the finding — the hidden O(N) per append — landed as
  the incremental head cache in `MemoryStore`. Rationale:
  `specs/tz-pact-rc3-incremental.md` §5.
- **Core · scripts typecheck parity · open · P3.**
  `packages/core/scripts/generate-vectors.ts` runs via
  `--experimental-strip-types` but is not typechecked (the core
  tsconfig includes `src` only — the gap pact closed in rc.3 review
  pass 2, where the first run caught a real type error). Mirror the
  pact fix: `tsconfig.scripts.json` (`noEmit`,
  `include: ["scripts/**/*"]`) chained into `typecheck`.
- **Workspace · tests are not typechecked · open · P3.**
  No package typechecks `test/**/*` (every tsconfig includes `src`
  only — core, crypto, pact, react, solana, x402; vitest transpiles
  without typechecking), so types in tests can silently drift from
  src (rc.3 review pass 2 audit, Н1). Mirror the scripts pattern:
  per-package `tsconfig.test.json` (`noEmit`, include `src` + `test`)
  chained into `typecheck`.
- **Pact · roster fingerprint for transparency (BL-12/F8) · done
  (rc.4, 2026-11-24).** `VerifyResult.rosterDigest =
  b64url(SHA-256(JCS(roster)))` — a separate field on every successful
  verify/snapshot; `pactRoot` stays evHash(GENESIS) per PACTS §2 (the
  audit Б3 redefinition was rejected). Replica-safe (B-8): the
  canonical roster carries no signature sets.
- **Pact · fixtures/transport subpath exports · done (rc.5, 2026-11-24).**
  Decision: export now — real delivery plugs its Channel from day one.
  `@me2em/pact/transport` (Channel contract + OFFER/ACCEPT wire types +
  ReferenceX3DH, lazy @me2em/crypto load) and `@me2em/pact/testing`
  (deterministic fixtures) added to the exports map; integration
  material, not protocol surface — may evolve within the rc line.
- **Pact · zeroize helper for derived keys · declined.** JS gives no
  reliable zeroization (GC copies, string interning); best-effort
  wiping is security theater — the derivation module documents the
  policy instead (audit F-rc3-4).
- **Pact · v0.2 — N-party assembly · deferred.** The verifier is
  N-party-generic since rc.1; v0.2 ships the assembly layer for
  k-signature constitutions at scale. Driver: We2eM federation (M5) —
  2 notaries run on the current rc; ≥3 notaries is the trigger
  (`specs/plan-pact-rc3.md` §8). Per house convention the ТЗ (plan +
  tz) comes first — do not improvise (P-4). 2026-11-24: architect
  declined to confirm the M5 horizon now — the trigger stays in the
  backlog; revisit when federation actually reaches ≥3 notaries.
- **Pact · real-delivery decisions · deferred to the first product.**
  2026-11-24 (architect decision): items from the pre-publish question
  list are solved **during We2eM implementation**, not now. Recorded
  scope: (a) first production `Channel` = **HTTP(S) relay** — chosen
  for the We2eM messenger profile (real-time-ish delivery, NAT/mobile
  reality, push-like notifications); built as product code on the
  `@me2em/pact/transport` contract, not a protocol package (BL-22
  logic); (b) prekey-bundle hosting/rotation for the X3DH
  first-contact — product infra, needed for (a) to go live;
  (c) MITM default on `ch` finalization — `im: 'pinned'` vs `bearer`
  + blind PactRoot/JournalHead comparison in UX (mechanism shipped in
  rc.4; product picks the default); (d) transparency feed (BL-12/13) —
  hosting and operator, interface points shipped; (e) session adapter
  (D9 `pact:sign` / D10 dual-signature) — whether MVP acts are signed
  by pact keys only (as now) or over core sessions (unimplemented,
  README §14 q7); (f) 1.0.0 stable freeze — open the PLAN-LTS §9–10
  audit gate when the разминка settles.
- **We2eM · product ТЗ tracking · here.** 2026-11-24 (architect
  decision): the We2eM product ТЗ — IdP flow (BL-59 aftermath),
  server profile (BL-22 aftermath), the deferred real-delivery items
  above, and any revisit of the closed-as-moot `confirmKey` variant —
  is tracked **in BACKLOG.md itself** (this file); owner: architect
  (manual releases, product calls), no fixed dates — the work opens
  with the first product implementation.
- **Pact · F1–F9 deferred by design** — FROST/BLS, nested pacts, binary
  transport, roles, zombie expiry, replication profile (product scope;
  BL-22/`@me2em/server` annulled 2026-11-24), Session.create-adapter,
  transparency feed (interface points shipped: `pactRoot`/`journalHead`
  + `rosterDigest`), wallet/escrow — tracked in specs/tz-pact.md §10
  (v0.2–v1.0; unchanged by rc.4).