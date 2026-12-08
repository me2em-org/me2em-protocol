# Changelog

## [1.0.0-rc.11] — 2026-12-04

Two additive optional attestation extensions ship in one release batch:
`serviceEndpoint` (§5.2) — already on `develop` since `1173149` but
**never published** (npm `rc.10` predates the commit and silently drops
the field) — and the new `issuer` (§5.3). Both follow the §5.1
wallet-extension pattern: options (not grant), canonical tail,
omit-if-undefined, strict structural + grammar checks at issue,
string-tolerant decode. Field names use protocol vocabulary, not
application names: `issuer` matches the JWT/VC/OAuth issuer semantics,
`serviceEndpoint` follows the W3C DID Core `serviceEndpoint` concept —
where the subject's service is reachable, without committing the name
to URL-or-server specifics (the §5.2 grammar still requires an absolute
`http`/`https` URL for v1). Nothing under the interim names
(`serverUrl`/`issuerId`) was ever published, so no aliases are needed.

### Added
- **`issuer` — issuing-platform anchor (§5.3).** `Attestation.issue`
  opts gains `issuer?: string`; the payload tail grows to
  `…, jti, subjectWallet, subjectWalletChain, subjectWalletPath,
  serviceEndpoint, issuer`. The value is `<platform>@<rootFingerprint>`:
  exactly one `@`; platform 1–80 characters; fingerprint exactly 43
  unpadded base64url characters — the `b64url(SHA-256(rootPub))` form
  (e.g. `we2em.com@47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU`).
  Structural checks (non-empty string, no `\s`, ≤ 256 characters)
  precede the grammar at issue time (`validateIssuerOpt`, distinct
  `MALFORMED`/`FORMAT` messages); decode enforces string type only.
  `validateIssuerOpt` runs after the wallet and `serviceEndpoint`
  fields (§5.1/§5.2) and the field emits last. Normative text:
  `specs/v1.0.md` §5.3 (six rules, mirroring §5.2).
- **`serviceEndpoint` — deployment endpoint (§5.2, first publish).**
  Optional absolute `http`/`https` URL of the service the subject
  operates for `subjectName`, emitted after the wallet fields;
  structural checks (non-empty, no whitespace, ≤ 512 characters — the
  whitespace rule precedes URL parsing) then absolute-URL +
  `http`/`https` grammar at issue time (`validateServiceEndpointOpt`);
  decode enforces string type only. Already reviewed and pinned by
  tests on `develop`; this is the first npm release carrying it.
  Normative text: `specs/v1.0.md` §5.2.
- **Issue-time payload bound (§4 hardening).** `Attestation.issue` now
  rejects any payload over 2048 bytes (`ATTESTATION_MAX_PAYLOAD`)
  **before signing**. Previously the bound was enforced only at decode
  (`parseToken`), so an issuer could mint a signed token nobody — not
  even itself — could decode: the per-field limits of §5 do not
  guarantee the aggregate (scopes are issuer-defined and unbounded).
  `MALFORMED`/`FORMAT` with a distinct message; oversized issuance was
  never valid, so this tightens behavior without a compatibility
  concern.

### Notes
- Strictly additive (§12.1): tokens without the new fields are
  byte-identical to the previous format; `typ` remains
  `me2em/attestation/v1`; no existing field, key order, limit or
  derivation formula changes. Golden vectors untouched (§5.2
  precedent) — the extensions and the payload bound are exercised by
  the `test/attestation.spec.ts` blocks (`serviceEndpoint in issue
  (§5.2)`, `issuer in issue (§5.3)`, `aggregate payload limit (§4)`),
  not by new vector rows.
- Consumers on npm `rc.10`: `serviceEndpoint` reaches the registry with
  this release. `rc.10` decode tolerates the unknown payload field (the
  bytes are signature-covered), but §5.2-dependent verification —
  reading the endpoint from the attestation — requires rc.11 or newer.

## [1.0.0-rc.10] — 2026-11-24

Session lineage (`sid`, BL-06) — the additive core change that makes a
renewed session revocable **wholesale**: renewal rotates `jti`, so a
lineage could previously only be revoked token-by-token. Additive under
§12.1 — no existing field, key or derivation changes; the token type
stays `me2em/session/v1`; pre-rc.10 tokens verify unchanged.

### Added
- **`sid` — session lineage id (BL-06).** `Session.create` stamps a
  random `sid` (UUID v4) into every new payload; `SessionOptions.sid`
  pins or threads it — a renewal passes the previous session's `sid`,
  keeping the lineage stable while `jti` rotates. `sid` is **never
  derived from the handle** (cross-audience unlinkability: the same
  lineage id leaks nothing about the principal or the audience).
  Payload field order: `…, jti, sid`, then `hPath` last (mirrors the
  rc.1 construction contract). `Session.sid` exposes the lineage id
  (`undefined` on legacy tokens).
- **Lineage revocation.** `verifyStateless` / `verifyAttested` consult
  `RevocationChecker.isRevoked` **twice** when `sid` is present — once
  with the token `jti`, once with the lineage `sid`; either hit throws
  `REVOKED @ SESSION`. Revoking the `sid` disables the whole lineage
  (current and future renewals); revoking a `jti` disables exactly one
  token. Existing checker implementations compile and behave unchanged —
  a store that only ever receives `jti` values never matches a `sid`
  lookup. A present-but-malformed `sid` (non-string/empty) fails closed
  with `MALFORMED @ FORMAT` at parse time.
- **Golden vectors v5.** Session rows pin `sid` explicitly
  (`vector-sid-{handle,subhandle}-0001`); key order and the live-smoke
  contract (payload key parity, end-to-end verification) re-pinned in
  `test/vectors.spec.ts`. New `sid` unit tests: default randomness,
  renewal threading, lineage vs per-token revocation, legacy-token
  verification (single `isRevoked` probe), malformed-`sid` rejection,
  attested-path lineage revocation.

### Fixed
- **`generate-vectors.ts` no longer clobbers foreign sections.** The
  script rewrote `specs/test-vectors.json` wholesale — running it
  silently dropped the `jcs` section (rc.9, P0.8) and the `pact` section
  (rc.3) and reset `vector_file_version` to 2. It now merge-writes like
  the pact generator: core-owned fields are refreshed, foreign sections
  and non-base notes are preserved verbatim, the version is a floor
  (`max(current, 5)`). The rc.9 `derive_resource_key` group (8 rows) —
  present in the file but never reproduced by the script, hence lost on
  regeneration — is now generated through the public API
  (`deriveResourceKey`); the regenerated rows are byte-identical to the
  rc.9 file.
- **`no-useless-assignment`** in `attestation.ts` subjectId parsing
  (from the 0bfd889 hardening pass; caught by the lint gate on this
  branch).

## [1.0.0-rc.9] — 2026-11-22

P0.8 (decisions B1 + A4): the two additive core changes the pact ТЗ
(M1.0) consumes — a JCS module and the dated revocation hook.

### Added
- **`crypto/jcs.ts` — JSON Canonicalization Scheme (RFC 8785)**
  (`canonicalize` / `canonicalizeToString` / `CanonicalizationError`,
  type `JsonValue`). UTF-16 code-unit property sorting, ECMAScript
  number serialization (engine shortcut per ТЗ §2.2.2, pinned by the
  RFC 8785 §3.2.4 byte vector and the Appendix B number table),
  JSON string escaping with lone-surrogate rejection, fail-closed on
  every input outside the I-JSON domain (BigInt, undefined, functions,
  symbols, NaN/±Infinity, sparse arrays, `undefined` property values,
  non-plain objects, cycles). Exported from the `crypto` namespace AND
  at the package root. Deliberately separate from the byte-frozen
  attestation/session serialization (ТЗ §2.3).
- **`RevocationChecker.isRevokedAt?(jti, at)`** — optional dated
  revocation lookup (PACTS D17, Tier 3): raw `jti`, unix seconds,
  inclusive on `at`. Existing implementations compile unchanged;
  `Session.verify` semantics untouched (still `isRevoked`, present
  tense). Retrospective consumers (pact `verifyAct`) probe for the
  method and degrade to Tier-3-unsupported when absent.
- **Anchor-material pointer** in `crypto/derivation.ts` — documentation
  only: which public derivation functions hand the raw node keys to
  `@me2em/pact` (`deriveRootKey` / `deriveHandleKey` /
  `deriveSubHandleKey`; ТЗ §5).
- **`Handle.deriveResourceKey(resourceType, resourceId, {epoch?, revision?})`**
  (states ТЗ, Фаза 3) — the third derivation domain: a 32-byte
  **access-state key** per resource, the primitive behind
  owner-controlled unlock, revocation and re-grant without a trusted
  server. Salt `me2em/resource/{resourceType}/{resourceId}` — both
  components canonicalized (NFKC → lowercase → trim) and
  charset-validated (no `/` / `:` / whitespace; type ≤ 63, id ≤ 128
  characters), making the salt join injective (`'Ｃhat-Msg '`,
  `'Chat-Msg'`, `'chat-msg'` → one key); URIs/paths rejected — hash,
  UUID or slug instead. `epoch` is the monotonic temporal anchor
  (day index, block height, subscription period); `revision` is the
  access state with **`revision: 0` valid here — the locked state**
  (unlike `derivePassword`/`deriveChannelKey`, which keep
  `revision ≥ 1`; both keep doing so — guard separation is pinned by
  tests). Sync, `Uint8Array(32)`, `SubHandle` inherits, errors
  `MALFORMED`/`FORMAT` + `TypeError` for non-strings. Info builder
  `DERIVATION_PATHS.resource(epoch?, revision?)` — epoch segment
  precedes revision, a segment is omitted when the value equals `1`
  (base path frozen). Golden vectors: new `derive_resource_key` group
  (8 rows — unlocked/locked/rotation/epoch/epoch+lock/NFKC/domain
  separation), `specs/test-vectors.json` moves to version 3; all rc.8
  vector groups unchanged. TSDoc is the single source of documentation
  (usage examples included).

### Notes
- Strictly additive — consumers of rc.8 compile and behave identically
  on rc.9; no existing vector changes.
- Peer floor for `@me2em/pact` becomes `>=1.0.0-rc.9` (JCS +
  `isRevokedAt`, specs/tz-pact.md §1).

## [1.0.0-rc.8] — 2026-11-18

Contract glue for M1/M2: the x402 `PaymentSigner` contract moves into
core, so chain packages implement it without depending on the x402
transport.

### Added
- **`PaymentSigner` / `SignerCapability`** (`payment-x402.ts`) — the
  key-owner side of the x402 payment contract (ТЗ x402 v1.2 §3.3),
  moved from `@me2em/x402` (type-only move; the transport re-exports
  both types for compatibility). Chain packages now implement the
  contract against core — `@me2em/solana` drops its `@me2em/x402` peer
  dependency entirely. The definitions reference only
  `X402PaymentRequirements` / `X402ResourceInfo`, which already lived
  here since rc.5.

### Notes
- Additive and type-only — no runtime code, no behavior change.
- Peer floors move with the contract: `@me2em/x402` bumps to
  `>=1.0.0-rc.8` (its client imports the contract from core), and
  `@me2em/solana@1.1.0-rc.1` raises its core floor to `>=1.0.0-rc.8`
  for the same reason.

## [1.0.0-rc.7] — 2026-11-17

M1 prep: `isX402SettleResponse` accepted only non-empty `transaction` —
fix. Found by the M1 golden vectors (upstream x402 v2 spec, commit
`51a0664c`).

### Fixed
- **`isX402SettleResponse` — an empty `transaction` is legal.** The x402
  v2 specification (§5.3.2) carries `"transaction": ""` when nothing was
  broadcast (failure settlements), requiring non-empty only for
  `errorReason: settlement_pending`. The M0 guard rejected every such
  response as malformed — the M1 codec would have refused legitimate
  failure settles. Still fail-closed: non-strings are rejected, and
  `settlement_pending` with an empty transaction is rejected. Behavior
  is strictly more permissive on one dimension (empty transaction
  without `settlement_pending`).

## [1.0.0-rc.6] — 2026-11-17

P0.6.5: `PaymentAdapter.pay` gains an optional chain-specific call
options parameter (`opts`) — the additive core change Ф5
(`@me2em/solana` `pay`, rc.4) needs for per-call seeds. Not breaking:
2-argument call sites and 2-argument implementations stay
type-compatible (TS fewer-parameters rule).

### Changed
- **`PaymentAdapter.pay` — optional third parameter
  `opts?: { seed?: Uint8Array; memo?: string }` (additive, not
  breaking).** Deterministic adapters require `opts.seed` — the same
  seed contract as `resolveWallet` — and throw `TypeError` without
  it; adapters never retain seed or derived key material. `opts` are
  chain-specific call options; the pinned shape is what the Solana
  adapter consumes in rc.4 (Ф5). v1.2 §5.1 signature amendment:
  `pay(from, request, opts?)`.

## [1.0.0-rc.5] — 2026-11-17

x402 payment-layer base: wire types and structural guards for the
x402 v2 protocol, Me2eM error codes, declaration constants, and the
`PaymentRequest.extra` metadata slot. No network, no runtime — types
and pure guards only.

### Added
- **`payment-x402.ts`** — new dependency-leaf module with x402 v2 wire
  types (`X402PaymentRequired`, `X402PaymentRequirements`,
  `X402PaymentPayload`, `X402SettleResponse`, `X402VerifyResponse`,
  `X402Supported`, `X402ResourceInfo`) and structural guards
  (`isX402*`) that never throw. `X402_VERSION = 2`.
- **`Me2emErrorCode`** — subset of `PaymentFailureReason`:
  `REFERENCE_MISMATCH`, `PACT_INVALID`, `BUYER_NOT_ATTESTED`,
  `SELLER_NOT_ATTESTED`.
- **`BUYER_ATTESTATION_POLICY` / `REGULATORY_PROFILES`** — declaration
  constants (`BuyerAttestationPolicy`, `RegulatoryProfile`); x402 does
  not enforce, only fails fast on contradictory configuration (in
  `@me2em/x402`).
- **`PaymentRequest.extra?`** — optional `Me2emExtra` slot for
  Me2eM metadata on the direct flow (`sellerId`, `buyerId`, `memo`,
  `reference`, `agreementProof: Uint8Array`). x402 wire shape
  (`X402Me2emExtra`, base64) lives in `@me2em/x402` (M1).

### Changed
- **`PaymentFailureReason` — three new failure values (Breaking).**
  `PACT_INVALID`, `BUYER_NOT_ATTESTED`, `SELLER_NOT_ATTESTED` added.
  Exhaustive `switch` consumers will get a TypeScript compile error;
  the fail-safe runtime rule stands: unknown values MUST be treated
  as `REJECTED`, never as success.

### Notes
- No change to `PaymentResult` (still `{ status: 'success';
  observedAt } | { status: 'failure'; reason; observedAt }`).
- No change to `subjectWallet` validation (already implemented in
  rc.4; M0 adds JSDoc only).
- `GLOSSARY.md` — payment-layer terms (PaymentRequired,
  PaymentRequirements, PaymentPayload, SettleResponse, facilitator,
  scheme, extra.me2em, Me2emErrorCode, BuyerAttestationPolicy,
  RegulatoryProfile, PaymentSigner, FacilitatorClient, atomic units,
  whole units).
- `PaymentSigner` / `FacilitatorClient` — **not** in M0; they live in
  `@me2em/x402` (M1, §3.3/§3.5 of the x402 spec). M0 exposes only the
  wire types those contracts reference.

## [Unreleased]

### Changed
- **Breaking:** none (documentation-only). Docs: freeze policy revised — rc
  line is not frozen, API freezes at v1.0.0 (spec §12.1, DR-8).
- Sync root toolchain (develop `a486b28` follow-up): align `@scure/bip39`
  specifier to `^1.6.0` (resolved version unchanged at 1.6.0); add
  `engines.pnpm` (`>=10.11.1`) alongside the existing `engines.node`.

## [1.0.0-rc.4] — 2026-11-04

Republish with a fresh build — **no source changes**. The git tree is
identical to [1.0.0-rc.3]; the published rc.3 tarball, however, carried
a stale pre-Ф1 `dist/` (no `payment.js`, no `wallet-binding.js`, none
of the wallet-extension API), because the release flow had no build
hook and packed whatever was on disk. rc.4 exists solely to put the
correct artifacts on npm; the new `prepublishOnly` hook guarantees
every future publish builds from the current tree.

### Fixed
- Release hygiene: `prepublishOnly` runs the build, so a publish can
  no longer ship a stale `dist/`.

## [1.0.0-rc.3] — 2026-11-04

Payment-layer primitives (Ф1 of the payment-layer plan, Документ 2 v1.2)
and the v1 optional wallet extensions to the attestation payload
([specs/v1.0.md §5.1](../../specs/v1.0.md)). Additive to the frozen API
(§12 rule 1): no existing field, key order, limit or derivation formula
changes; tokens without the new fields are byte-identical to the rc.2
format (`vector_file_version` 1 → 2, `attestation_handle` /
`attestation_subhandle` rows unchanged and re-pinned byte-exact).

### BREAKING
- **`REFERENCE_MISMATCH` added to `PaymentFailureReason` (v1.2 §5.4).**
  Additive for the enum, breaking for exhaustive-switch consumers
  (TypeScript compile error). Semantics: the transaction exists but
  `request.reference` is not contained in its account keys (static or
  LUT) — "this transaction is not an execution of THIS request".
  Consumers MUST treat unknown runtime reason values as `REJECTED`
  (never as success). Note: `PaymentFailureReason` itself first ships
  in this release (payment.ts is new), so no published consumer exists;
  the entry records the design-level break for the payment layer.

### Added
- **`payment.ts` — payment-layer surface.** `WalletDescriptor`,
  `WalletEntityRef`, `WalletAdapter` (with optional `nextIndex?` —
  chain-scoped index allocation; empty-or-filtered-empty input → `0`,
  `max+1` otherwise, unparseable paths ignored; core performs no
  fallback when absent), `PaymentAdapter` (`pay`/`verifyPayment`/
  optional `verifyWalletBinding`), `PaymentFailureReason`,
  `PaymentRequest`, `PaymentResult`, the CAIP-2 grammar helpers
  `isValidChain` / `parseChain` (namespace `[-a-z0-9]{3,8}`, reference
  `[-a-zA-Z0-9]{1,64}` — grammar only; chain values live in the chain
  packages), the process-wide adapter registry
  (`registerWalletAdapter` returns a disposer; `getWalletAdapter`;
  `globalThis[Symbol.for('me2em.paymentAdapters')]` so duplicate module
  copies share one registry; last-wins; registering is a privilege of
  trusted application code) and the internal WeakMap wallet-binding
  storage.
- **`verifyWalletBinding` — core default** (`wallet-binding.ts`):
  attestation signature vs the issuer key + subject agreement
  (`subjectId === entity.id`) + `subjectWallet === wallet.address`.
  Chain adapters may override with stronger checks (on-curve, Mode 1
  re-derivation); transport layers never invoke it implicitly (v1.2 §6).
- **`bindWallet(descriptor)` / `getWallet(chain)`** on `Identity`,
  `Handle` and (inherited) `SubHandle` (v1.2 §3): thin delegates to
  WeakMap storage; the descriptor is copied on bind; in-memory and
  non-persistent — after a restart the application re-binds; entities
  hold no seed and cannot derive.
- **Attestation payload — v1 optional extensions (§5.1).** Three
  optional fields `subjectWallet` / `subjectWalletChain` /
  `subjectWalletPath`, passed in `Attestation.issue` opts (not via the
  grant), emitted in the canonical tail order after `jti`,
  omit-if-undefined. Issue-time validation: pairing (address ⇔ chain,
  path ⇒ address — before any adapter lookup), structural checks
  (non-empty, no `\s` whitespace), CAIP-2 grammar for the chain, and a
  fail-closed adapter check (`adapter.isValidAddress`) when an adapter
  is registered for the exact chain — structural-only otherwise.
  `decode()` accepts the fields when present with string-type checking
  only (no pairing/grammar/on-curve at decode); verifiers not
  implementing the extension MUST NOT reject tokens carrying it.
- **`specs/v1.0.md` §5.1** "v1 optional extensions — wallet binding
  fields" (nine normative rules) and a §10 paragraph pinning the
  `attestation_wallet` vector category; the golden test gains one
  `attestation_wallet` block (byte-exact re-issue, canonical tail
  order, and the walletless byte-identity regression against the
  `attestation_handle` row).

## [1.0.0-rc.2] — 2026-11-03

### Added
- `base64urlEncode` / `base64urlDecode` are exported from the package
  root. These are the audited `@scure/base` wrappers (PR-7, A3) that
  the token layer uses internally — present in `src/util.ts` since
  1.0.0-rc.1 but not on the public surface. The motivation is
  `@me2em/react` 1.0.0-rc.1: its context-envelope codec switches from
  a hand-rolled `btoa`/`atob` pair to these functions, so no package
  in the stack hand-rolls base64 alphabet handling. Purely additive —
  no behavior change, golden vectors untouched.

## [1.0.0-rc.1] — 2026-11-03

First release candidate of the LTS line: everything in this block
accumulated on `main` since 0.7.0-alpha.2 and ships together (no 0.8.0
was ever published). **The public API is frozen as of this version**
(specs/v1.0.md §12): additive changes may land in 1.x minors; breaking
changes require 2.0.0 and a new spec revision. All BREAKING entries
below are a record, not a migration guide (A9 — no-compatibility
mandate).

### API freeze
- **Public API frozen (PR-12).** The frozen surface — classes, `Signer`,
  `crypto` namespace, seed utilities, error model and the wire formats
  of specs/v1.0.md §4–§7 — is enumerated normatively in
  [specs/v1.0.md §12](../../specs/v1.0.md); the machine-checkable part
  of the freeze is `specs/test-vectors.json` (untouched in this PR).
  Docs consolidated in this release: root `THREAT_MODEL.md` (replay,
  clock-skew bounds, BL-07 limits, grant escalation, parser hardening,
  explicit non-goals), `SECURITY.md` (24-month LTS window, 7-day
  critical-fix SLA), core README "Runtime & Limits" section.

### BREAKING
- **The `Session` constructor is private (PR-11, D6).** Direct
  `new Session(handleId, handleName, …)` no longer type-checks — a
  Session is either issued by `Session.create` or obtained from
  `Session.verifyStateless` / `Session.verifyAttested`, which closes the
  last gap that allowed fabricating a verified-looking session object
  outside the library (`Identity` and `Handle` constructors have been
  private since the encapsulation PR; `Session` was the outlier).
  Reconstruction of an already-verified session in tests and tooling
  goes through the `@internal` `Session.fromVerified` factory — not
  public API, reached via test-utils. Note for plain-JS callers: TS
  privacy is compile-time; a fabricated instance still carries no valid
  token and fails every verification path.
- **Derivation API is options-object: `derivePassword(context,
  { revision?, byteLength? })`, `deriveChannelKey(context, { revision? })`
  (PR-8, §7 / D3).** The positional forms
  `derivePassword(context, length?)` and the bare `length` argument are
  gone — `length` becomes the `byteLength` option (same default, 16;
  same output bytes for the same numbers). There is no legacy shim
  (A1: a legacy path preserves nothing after the 64-byte-seed change,
  and A9 mandates no compatibility surface) — re-derive at the call
  sites: `derivePassword('github', 16)` →
  `derivePassword('github', { byteLength: 16 })`. New validation
  (thrown as `AttestationError` `MALFORMED`/`FORMAT`, the
  `Session.create` ttl pattern): `revision` must be a positive integer,
  `byteLength` an integer in `[1, 8160]` (RFC 5869: 255 × SHA-256
  output); a context that is empty after canonicalization is rejected.
  Non-string contexts remain `TypeError` (API misuse).
- **Contexts are NFKC-canonicalized (PR-8).** Password/channel contexts
  were `lowercase → trim`; they are now `NFKC → lowercase → trim` and
  MUST NOT be empty after canonicalization (specs/v1.0.md §1). For
  every context that contains only ASCII this changes nothing — the
  golden vectors keep their byte values. Contexts with non-NFKC-normal
  characters (e.g. the fullwidth `ＧitHub`, which previously salted as
  `ｇithub`) now derive the canonical secret; a vector row pins the
  fullwidth form equal to `github`. Re-derive if you relied on
  non-canonical context bytes.
- **Unified error model (PR-7, §7: "All errors are `AttestationError` with
  `code`/`level`").** Every failure in the package — token parsing, session
  creation, `Session.verifyStateless`, derivation and lifecycle checks — now
  throws `AttestationError` with a stable `code` and the `level` that produced
  it. Previously parsing/structural failures (wrong token shape, invalid
  Base64URL, oversized payload, non-JSON payload, missing fields) and all of
  `Session.verifyStateless` threw plain `Error`s, and SubHandle constraint
  violations threw untyped messages; integrators had to match on message text.
  Now a single `catch (e) { if (e instanceof AttestationError) e.code; e.level; }`
  covers the whole surface — match on `code`/`level`, never on messages
  (specs/v1.0.md §7.2). Consequences, in order of visibility:
  (1) `Session.verifyStateless` failures map to `AUDIENCE_NOT_PERMITTED`,
  `EXPIRED`, `NOT_YET_VALID`, `BAD_SIGNATURE`, `SUBJECT_MISMATCH`, `REVOKED`
  (level `SESSION`) and `MALFORMED`/`FORMAT` for structural failures;
  (2) `Session.create` / `SubHandle.validateSessionOptions` violations map to
  `AUDIENCE_NOT_PERMITTED` / `SCOPE_EXCEEDED` / `TTL_EXCEEDED` / `EXPIRED`
  (level `SESSION`), bad `ttl` to `MALFORMED`/`FORMAT`;
  (3) key/seed length validation (`Identity.fromSeed`, `deriveSharedSecret`,
  `Attestation.issue`) is `MALFORMED`/`FORMAT` instead of plain `Error`;
  (4) `AttestationError.name` is now `'AttestationError'`;
  (5) a structurally invalid `hPath` (not an array of two strings) is
  rejected at the FORMAT layer with `MALFORMED` — previously it slipped to
  step 4 and surfaced as `PATH_MISMATCH`/`SESSION`.
- **`DisposedError` is an `AttestationError` subclass (PR-7).** It carries
  `code === 'DISPOSED'`, `level === 'FORMAT'` and keeps `name ===
  'DisposedError'`, `className` and `instanceof DisposedError` — existing
  targeted handling keeps working; generic `AttestationError` handlers now
  catch it too.
- **`Attestation.issue` takes a `Signer`, not a raw private key (PR-6,
  §7 / D2).** The signature is now
  `Attestation.issue(signer, subjectPublicKey, subjectName, grant, opts)`
  where `signer` is an object with a `sign(data)` method — `Identity`,
  `Handle` and `SubHandle` all qualify. Passing raw 32-byte private key
  bytes (the pre-0.8 form) throws `TypeError`. Rationale: raw private
  keys never cross a trust boundary as function arguments — issuance is
  signed by the issuer's own encapsulated key. `attestHandle` /
  `attestSubHandle` pass `this` internally, so their callers are
  unaffected. No compatibility shims (A9): replace
  `Attestation.issue(privKey, …)` with `Attestation.issue(identity, …)`
  / `Attestation.issue(handle, …)`, or wrap the key in a minimal
  `{ sign(data) }` object when only raw bytes exist.
- **Encapsulation hardening (PR-5, §7: "API preserved, internals hardened").**
  `Identity`, `Handle` and `SubHandle` store key material in true
  ECMAScript `#private` fields. Consequences, in order of visibility:
  (1) internal fields are no longer reachable at runtime through casts
  or property access — code that poked at `(handle as any).privateKey`
  (TS-`private` was runtime-visible) now gets `undefined`, and methods
  invoked on a foreign `this`
  (`Handle.prototype.sign.call(fakeThis, …)`) throw `TypeError`;
  (2) `getPublicKey()` / `getMetadata()` / `getPath()` /
  `getSubMetadata()` return defensive copies — mutating them no longer
  (and never officially did) affects the object; constructor inputs
  (`privateKey`, `path`, constraint metadata) are copied on input, so
  caller-side mutation after construction has no effect;
  (3) new `dispose()` (inherited by `SubHandle`) zeroizes the private
  key; capability methods then throw the new `DisposedError`
  (`e.name === 'DisposedError'`), informational getters keep working;
  (4) `JSON.stringify()` and console inspection are redacted — they emit
  only `{ kind, id, name, path? }` and never key material or constraint
  metadata. The public method surface is unchanged otherwise.
- **Seed = 64 bytes (BIP39), D1.** `get32ByteSeedFromMnemonic` is replaced by
  `get64ByteSeedFromMnemonic`, which returns the full 64-byte BIP39 seed
  (PBKDF2-HMAC-SHA512 output) without the previous SHA-256 post-hashing.
  `Identity.fromSeed` now accepts 64 raw bytes or a 128-character hex string;
  a 32-byte / 64-hex seed throws `Invalid seed: must be 64 bytes`.
  HKDF info strings are unchanged — only the input key material changes.
  **All identities, handles, passwords, channel keys and shared secrets
  derived from a mnemonic change.** Re-derive the seed via the new function
  and re-issue attestations/sessions. There are no compatibility shims and
  no migration guide (no-compatibility mandate): this record and the
  CHANGELOG are the history.
- Removed the undocumented SHA-256(`seed64`) reduction step. It was a
  nonstandard deviation from BIP39: identities derived here could not be
  reproduced from the same mnemonic in any BIP39-compatible tooling.
  Ed25519 keys are now derived by HKDF-SHA256 directly from the 64-byte
  standard seed.

### Added
- **Shared derivation module + static module graph (PR-10, D4/D5).**
  The derivation formulas now live in the `crypto` namespace —
  `crypto.deriveRootKey(seed)`, `crypto.deriveHandleKey(rootKey, name)`,
  `crypto.deriveSubHandleKey(handleKey, handleName, subName)` — and
  both SubHandle entry points (`Handle.deriveSubHandle`,
  `Identity.deriveSubHandle`) call the same `deriveSubHandleKey`, so
  their byte-parity is guaranteed by construction (pinned by test 5.3.3
  and `test/arch-cycle.spec.ts`). Architecture: the `Handle`/`SubHandle`
  class pair is co-located in one module and `subhandle.ts` is a pure
  re-export facade — the dynamic `import('./subhandle.js')` cycle dodge
  is gone, the module graph is acyclic and 100% static, and it loads
  from any root (pinned by the `import-order-*.spec.ts` tests). The
  raw X25519 (Montgomery) ECDH step of the P2P derivation is exposed as
  `crypto.rawX25519SharedSecret(myPrivateKey, otherPublicKey)`. All
  internal `hkdf`/`sha256`/curve imports now go through `crypto/`
  wrappers; no `@noble` import remains outside `src/crypto/` — the
  source-scan pin covers every import form (static, side-effect,
  dynamic `import()`, `require()`, `export … from`) and additionally
  pins the auto-init invariant: `@noble/ed25519` is imported by
  `crypto/init.ts` alone, which configures the backend on module load;
  combined with the single-entry-point `exports` map, any code path that
  can reach a crypto operation sees a configured backend in any import
  order. The module-structure contract (co-location rationale, crypto
  boundary, auto-init) is normatively documented in specs/v1.0.md §11.
  Crypto auto-init (D5): importing `@me2em/core` synchronously configures
  `@noble/ed25519` (sha512) — no manual init call. Public API is
  unchanged (additive only).
- **Derivation revision model (PR-8, D3) — the sanctioned rotation path.**
  `derivePassword` and `deriveChannelKey` accept `revision` (positive
  integer, default `1`; an integer is canonical by construction — NFKC
  applies to string contexts only). Revision `1` is byte-identical to the frozen
  v1.0 derivation; revision `N ≥ 2` derives a secret that is
  cryptographically independent of revision 1 for the same context —
  rotate a leaked credential or a compromised channel without changing
  the context string (`{ revision: 2 }`). Info strings:
  `me2em/secret/v1/rN`, `me2em/channel/v1/rN` — built by the new
  centralized `DERIVATION_PATHS.password(revision?)` /
  `DERIVATION_PATHS.channel(revision?)` (the single source of truth the
  spec freeze rule rests on). Vectors pin revision 1, revision 2 and
  the NFKC context rows (`specs/test-vectors.json` extended, existing
  rows byte-identical). Conformance suite: `test/revisions.spec.ts`
  (default ≡ revision-1 byte-parity, revision independence, manual-HKDF
  end-to-end through `DERIVATION_PATHS`, options validation, NFKC
  contexts).
- **Hardening slice (PR-7).** In detail: base64url is implemented on the
  audited `@scure/base` codec (A3) with a source-scan test that keeps
  `btoa`/`atob` out of `src/`; `crypto.randomUUID` gains a
  `getRandomValues`-based v4 fallback so issuance works on runtimes without
  it (with test); signature-length pre-checks (non-64-byte signatures are
  rejected with `false` before curve math in `Attestation.verifySignature`
  and `Handle.verify`); `jti` validation (non-empty, ≤ 256 chars — at
  `decode`, in `issue` opts and in session payloads); `__proto__` pollution
  protection in both token parsers (`safeJsonParse` reviver — hostile
  payloads are `MALFORMED`, `Object.prototype` stays clean); strict session
  payload field types (`hId`/`hNm`/`aud`/`hPath`/`scp` are type-checked
  before name derivation, so tampered tokens can no longer provoke
  `TypeError`s); `SubHandle.getSubMetadata()` returns a true deep copy
  (JSON-safe structures cloned at any depth; non-plain values shared and
  documented).
- **New error codes (PR-7).** `MAX_DEPTH_EXCEEDED` (a leaf `SubHandle`
  cannot derive children — previously a plain-`Error` throw) and `DISPOSED`
  (capability on a disposed object, via the `DisposedError` subclass).
- **Error table test (5.8).** `test/error-table.spec.ts` pins a
  representative scenario with code+level for every `AttestationErrorCode`
  — exhaustiveness is enforced by the type system (`Record<AttestationErrorCode, …>`).
- **Parser fuzz (5.15).** Deterministic seeded fuzz (~1 050 rounds over
  garbage and mutated tokens) asserting that only `AttestationError` ever
  escapes `Attestation.decode` / `Attestation.verifySignature` /
  `Session.verifyStateless` / `Session.verifyAttested`.
- **`Signer` interface + `Identity.sign()` (PR-6).** The package root
  exports the `Signer` contract (`sign(data): Promise<Uint8Array>`,
  `src/types.ts`) accepted by `Attestation.issue`; custom signers
  (remote-/HSM-backed) are accepted structurally, no base class needed.
  `Identity` gains `sign(data)` — root-key signing under the PR-5
  guarantees (`#private` storage, `DisposedError` after `dispose()`) —
  making `Identity` a full `Signer`. `Identity`, `Handle` and
  `SubHandle` now all implement `Signer`.
- **`dispose()` / `DisposedError` (PR-5).** `Identity.dispose()` and
  `Handle.dispose()` (inherited by `SubHandle`) zeroize the private key
  and permanently revoke all capability methods (`sign`, derivations,
  attestations); they throw `DisposedError` (`className` property names
  the disposed class) afterwards. Informational getters
  (`getName`, `getId`, `getPublicKey`, `getMetadata`, `getPath`,
  `getSubMetadata`) deliberately keep working — public keys are not
  secrets. `dispose()` is idempotent. `Session.create` on a disposed
  handle fails with `DisposedError`.
- **Real protocol test vectors + normative spec (BL-20/BL-21, PR-3).**
  `specs/test-vectors.json` (15 rows: BIP39 seed, identity/handle/subhandle
  derivation, passwords, channel keys, shared secrets, byte-exact
  attestation tokens, pinned session tokens), generated by
  `scripts/generate-vectors.ts` (`pnpm --filter @me2em/core vectors`)
  through the public runtime API. Golden test `test/vectors.spec.ts`
  re-computes every row — any deviation is a protocol break.
  Normative spec: `specs/v1.0.md`; pre-attestation draft removed from
  the working tree (DR-7 — git history retains it).
- Official BIP39 test vectors in `test/seed.spec.ts` (12-word and 24-word
  mnemonics, empty and non-empty passphrase), cross-verified against an
  independent PBKDF2-HMAC-SHA512 implementation.
- 12-vs-24-word seed equivalence tests: both strengths produce a 64-byte
  seed; different strengths derive different (but deterministic) identities.

### Changed
- **`Session.verifyAttested` split into five private stages (PR-11,
  3.4/3.6).** The ~210-line monolith is now
  `#verifyChainStructure` → `#verifyRootAttestation` →
  `#verifyHandleAttestation` → `#verifySessionAgainstGrant` →
  `#verifySessionSignature` (audience/time checks and the session
  revocation step remain in the orchestrator). Check order, error codes
  and error levels are byte-identical to the pre-split flow — pinned by
  the untouched attested-session (28), error-table (8) and fuzz (4)
  suites. No behavioral change.
- **`attestSubHandle` / `attestHandle` canonicalize the subject name
  exactly once (PR-11, 3.6).** Both issuers pre-normalized the name and
  then called `deriveSubHandle` / `deriveHandle`, which canonicalize
  again (`Attestation.issue` applies its own defensive pass on top —
  its public contract, unchanged). `normalizeName` is idempotent, so
  issued attestations are byte-identical; the redundant pass is gone.
- `engines.node` floor raised to `>=22.0.0` (A2): Node 18/20 are EOL, CI
  pins Node 22 (LTS maintenance to 2027-04). Applied workspace-wide — root,
  `@me2em/core`, `@me2em/crypto`, `@me2em/react`.
- `Handle.getMetadata()` and the `Handle` constructor metadata input now
  deep-copy custom metadata (JSON-safe structures up to depth 8);
  non-plain values (Date, Map, functions) remain shared by reference —
  same caveats as `getSubMetadata()`. Symmetry hardening (PR-7
  direction): closes the last live-reference input in the Handle family
  — the caller keeps no live reference. Non-breaking: code relying on
  the previous shallow behavior sees only more isolation.
- `specs/v1.0.md` §12 now enumerates the `crypto` namespace as actually
  exported — the derivation functions, the documented raw Ed25519
  wrappers (`getPublicKey`, `sign`, `verify` and their `*Async`
  variants) and `hkdf` / `sha256` — and notes that `derivePassword` /
  `deriveChannelKey` are `Handle` methods, not namespace members;
  the seed-utilities list is completed (`generateSeedPhrase`,
  `normalizeSeedPhrase`, `validateSeedPhrase`). §7/§8: API-misuse
  `TypeError` cases (non-string name/context, non-`Signer` issuer,
  raw private-key bytes) documented as outside the `AttestationError`
  model. Docs+tests only, non-breaking; golden vectors untouched.
- TSDoc completed for the raw wrappers (Async variants, `sha256`) and
  the `crypto` namespace description added; README core documents the
  raw-primitives group and the reasons the wrappers exist; the
  five previously unpinned wrappers are pinned by arch-cycle parity
  tests (noble-oracle agreement + sync/async byte-identity).
- `vectors` script now runs `node --experimental-strip-types
  scripts/generate-vectors.ts` and `engines.node` is bumped from
  `>=22.0.0` to `>=22.6.0` (root and all packages): Node could not
  execute a `.ts` entry point without the flag before 23.6, so the
  documented regeneration flow failed on Node 22 (the CI major). The
  flag is a no-op on ≥23.6; no new dependencies.
- `bench:baseline` now normalizes `bench/baseline.json` after every
  regeneration (`scripts/normalize-baseline.mjs`): vitest emits the
  runner machine's absolute `filepath`; the committed baseline is
  package-relative and machine-independent. The two previously
  committed absolute paths are normalized; `bench --compare` matching
  is by task name and unaffected.
- Workspace-wide ESLint gate (BL-34): a single root `eslint.config.mjs`
  (`@eslint/js` recommended + `typescript-eslint` recommended, plus
  `eslint-plugin-react-hooks` v7 for `@me2em/react`) with the toolchain
  in the ROOT devDependencies and per-package `lint: eslint .`
  scripts — `pnpm -r lint` and every single-package run (e.g. before
  `pnpm publish`) now execute the same rule set. First pass triaged
  940 findings to zero errors: generated TypeDoc assets are ignored,
  49 real findings fixed (unused imports/vars, three `any` casts
  typed, one dead AEAD key import with its misleading comment
  removed), and three rationale line-disables in the freshly
  race-fixed hooks (`set-state-in-effect`, `immutability`) whose
  render-phase refactor is tracked post-1.0.0. Non-breaking: types,
  API and golden vectors untouched.
- Security-posture docs: SECURITY.md now carries the published project
  PGP key — `Me2eM Security <security@me2em.com>` (ed25519 primary +
  ed25519 sign / cv25519 encr subkeys), live at
  me2em.com/security/pgp-key.asc with the fingerprint pinned in the
  document, expires 2028-11-01 (renewal re-exports the same
  fingerprint); the interim "will be published before v1.0.0" promise
  is replaced by the actual key. Reporters are pointed to
  PGP-encrypted email / GitHub private vulnerability reporting;
  the CI security posture (gitleaks, CodeQL, typecheck,
  test:coverage thresholds, blocking lint/audit (BL-34)) is documented next
  to the audit-status table. USE_CASES.md Scenario 8 adds the
  token-vault recipe on frozen primitives
  (`deriveChannelKey('token-store/<service>')` + application-side
  AES-256-GCM, with its two documented caveats). Docs-only,
  non-breaking.
- Dependency audit is now a **blocking CI gate** (BL-34/P2):
  `pnpm audit --prod --audit-level high` fails the build on high/critical
  advisories in the prod dependency tree. The shipped surface
  (`@noble/*`, `@scure/*`, `hash-wasm`) is currently clean; dev-tree
  (tooling) advisories stay informational. Triage protocol: CONTRIBUTING.md →
  «Dependency audit policy».

### Dependencies
- Added `@scure/base: ^2.4.0` (PR-7, A3): audited base64url codec replacing
  the hand-rolled `btoa`/`atob` math — same family as the already-depended-on
  `@scure/bip39`. Encoding is byte-identical (unpadded URL-safe), pinned by
  the golden vectors.

### Fixed
- `index.ts` module JSDoc example passed a mnemonic string directly to
  `Identity.fromSeed` (would throw at runtime); the example now derives
  the seed first.
- Stricter validation at decode/parse time (iat/exp hardening):
  non-finite `iat`/`exp` (e.g. `1e999`, which `JSON.parse` maps to
  `Infinity` — such an `exp` previously defeated the expiry time check,
  making a validly signed token never expire) and `exp <= iat` are now
  rejected by `Attestation.decode` and `Session.parseSessionToken` with
  `AttestationError` `MALFORMED`/`FORMAT`. Non-breaking: previously
  valid tokens are unaffected; golden vectors untouched.
- Passphrase normalization is performed by the BIP39 layer (`NFKD`,
  per the standard); the previous explicit NFKC call in
  `get64ByteSeedFromMnemonic` was redundant — output bytes are
  identical for all inputs (UAX #15 identity `NFKD(NFKC(x)) = NFKD(x)`,
  pinned by a new byte-identity test). Spec §2 prose corrected from
  "NFKC-normalized" to "NFKD-normalized (by the BIP39 layer)" with an
  explicit MUST NOT for additional normalization; JSDoc updated.

## 0.7.0-alpha.2

### Fixed
- The `wordlist` export announced in 0.7.0-alpha.1 was missing from the
  published artifact — consumer builds failed with
  `[MISSING_EXPORT] "wordlist"`. The re-export from
  `@scure/bip39/wordlists/english` (official 2048-entry list) is now
  verifiably present in `dist/`.

### Dependencies
- Added `@scure/bip39: ^1.3.0` to `dependencies` so the `wordlist`
  re-export resolves for consumers.

## 0.7.0-alpha.1

### Added
- BIP39 passphrase support: `get32ByteSeedFromMnemonic(words, passphrase)`.
  Enables the split-trust pattern (mnemonic in one place, passphrase
  in another). Passphrase is NFKC-normalized, case-sensitive, and
  NOT recoverable.
- Exported BIP39 English wordlist (`wordlist`) from `@me2em/core` for
  consumer components that need to validate user input against the
  official 2048-entry list.

### Changed
- `SubHandle.getMetadata()` no longer exposes constraint fields
  (`allowedAudiences`, `allowedScopes`, `maxSessionTtl`, `expiresAt`).
  Use `getSubMetadata()` for constraints. (Minor: fields were
  leaking into a layer documented as serializable.)

### Fixed
- Cosmetic consistency: docblock indentation, test suite titles,
  helper documentation, mixed-language comments.

## 0.6.0-alpha.1

### BREAKING
- `Handle.deriveSharedSecret` now derives channel keys with both
  peers' public keys bound into the KDF (`me2em/p2p-channel/v2`).
  Secrets derived with the previous version are NOT compatible.
  This prevents unknown key-share attacks. Migrate by re-deriving
  shared secrets on both sides after upgrade.
- Empty `allowedAudiences`/`allowedScopes` arrays in
  `SubHandleMetadata` now DENY ALL instead of allowing everything
  (consistent with `AttestationGrant`). Use `undefined` for
  "unrestricted".

### Fixed
- `Attestation.verifySignature` returns `false` (instead of
  throwing) on malformed signature lengths.
- `Session.create` validates `ttl`: must be a positive integer;
  NaN/0/negative/fractional values throw at creation instead of
  producing self-rejecting tokens.
