# Contributing to me2em-protocol

Thank you for your interest in contributing to Me2eM! This document outlines how to contribute to the protocol reference implementation, our architecture, and release processes.

## 🗂️ Project Structure & Architecture

This repository is a `pnpm` workspace monorepo containing the core cryptographic primitives of the Me2eM protocol. 

> **Note:** The main marketing website, blog, and high-level guides are hosted in a **separate repository**: [`me2em-org/me2em-website`](https://github.com/me2em-org/me2em-website) (built with Astro). This repository is strictly for the protocol implementation and its API reference.

```text
me2em-protocol/
├── packages/
│   └── core/               # Core primitives: Identity, Handle, Session (@me2em/core)
├── docs/                   # Generated TypeDoc output (auto-deployed, do not edit manually)
├── package.json            # Root workspace configuration
├── typedoc.json            # TypeDoc configuration for API reference generation
└── CONTRIBUTING.md         # This file
```

## 🚀 Getting Started

### Prerequisites
- Node.js 22+
- pnpm 10.11.1 (pinned by the root `packageManager` field; we strictly use `pnpm`, not `npm` or `yarn` — the `npm` CLI is reserved for registry maintenance `pnpm` does not cover: `unpublish`, `dist-tag`)

### Local Development Setup
```bash
# 1. Clone the repository
git clone https://github.com/me2em-org/me2em-protocol.git
cd me2em-protocol

# 2. Install dependencies for all workspace packages
pnpm install

# 3. Build the core package
pnpm run build

# 4. Run tests
pnpm run test

# 5. Generate documentation locally (optional, for preview)
pnpm run build-docs
# You can then view it by opening `docs/index.html` or running `npx serve docs`
```

## 📦 Publishing to npm

Publishing is manual and performed by the maintainer only. **Always use `pnpm`, never `npm`**, to maintain lockfile consistency. Never publish with `--no-git-checks`: the git checks are the gate that proves you are publishing the tagged release state, not a local branch.

1. **Prepare the release in a PR.** Bump the `"version"` field in `packages/<pkg>/package.json`, update `packages/<pkg>/CHANGELOG.md`, and carry any required consumer migration in the same PR (the `workspace:^` ranges publish as `^X.Y.Z`). Publishing happens only from the tagged release commit on the integration branch (`develop` before the GA merge, `main` merge commits afterwards) with a clean working tree — if `pnpm publish` fails a git check, fix the git state, do not bypass it.
2. **Smoke-test the packed artifact in a clean directory** (the packages are ESM-only, so verify via dynamic `import()`):
   ```bash
   pnpm --filter @me2em/<pkg> pack
   # in a fresh temp directory:
   #   pnpm init && pnpm add <path-to-the-tarball>
   #   node -e "import('@me2em/<pkg>').then(m => console.log(Object.keys(m)))"
   ```
3. **Publish with an explicit `--tag` on every publish** (`pnpm publish` defaults to `latest`):
   ```bash
   # stable releases (including GA):
   pnpm publish --filter @me2em/<pkg> --access public --tag latest

   # prereleases of a package with no stable version yet —
   # the rc line IS the release line, publish it as `latest`
   # (recorded practice: core 1.0.0-rc.1, crypto 1.0.0-rc.1):
   pnpm publish --filter @me2em/<pkg> --access public --tag latest

   # prereleases published after the first stable — never take `latest`:
   pnpm publish --filter @me2em/<pkg> --access public --tag next
   ```
**Detached HEAD:** if `pnpm publish` fails with `ERR_PNPM_GIT_UNKNOWN_BRANCH` (HEAD is detached from a branch — e.g., publishing from a release tag), verify manually that (a) `git status --short` is empty, (b) HEAD is exactly at the release tag (`git describe --tags --exact-match`), (c) `pnpm pack` includes the expected files. Only then run with `--no-git-checks`:

```bash
pnpm publish --filter @me2em/<pkg> --access public --tag latest --no-git-checks
```
4. **Tag the release:** create the `<pkg>-v<version>` tag (e.g. `react-v1.0.0`) on the merge commit and push it.

### Version policy

Every published version is immutable, and its number is spent forever — npm never allows the same `package@version` to be published again, even after an unpublish. Therefore:

- **Do not publish to iterate.** During a review round, install the packed tarball (step 2) or wire the consumer to the workspace via `pnpm link` / a `file:` override. Publish only when external consumers must receive the change.
- **Batch.** One prerelease bump per review round (rc.N collecting several fixes), not one version per fix.
- **Semver after 1.0.0.** Fixes ship as patches, additive API as minors; prerelease iterations go out as `1.x.y-rc.N` under `--tag next` and land as the next patch/minor.
- **Never unpublish to rewind a release** — unpublishing does not free the version number, it permanently blocks it. If a stable release regresses, ship a fix; if it must be pulled from `latest`, move the tag back: `npm dist-tag add @me2em/<pkg>@<previous-version> latest`.

## 📝 Documentation Pipeline

We do not maintain a separate documentation repository or use heavy frameworks like Docusaurus for the API reference. 

- **Source of Truth:** All API documentation is written as [JSDoc/TSDoc](https://tsdoc.org/) comments directly in the TypeScript source files (`packages/core/src/**/*.ts`).
- **Automation:** The root `package.json` contains a `"build-docs": "typedoc"` script. 
- **Deployment:** This repository is connected to **Cloudflare Pages**. On every `git push` to the `main` branch, Cloudflare automatically runs `pnpm install && pnpm run build-docs` and deploys the resulting `./docs` folder to **[docs.me2em.com](https://docs.me2em.com)**.

**Rule for contributors:** If you add or modify public methods, classes, or interfaces, you **must** add or update the corresponding JSDoc comments. 

## 🐛 Reporting Issues

Before creating a new issue:
1. Search [existing issues](https://github.com/me2em-org/me2em-protocol/issues).
2. Check if it's already fixed in the `main` branch.
3. Use the appropriate [issue template](.github/ISSUE_TEMPLATE/).

⚠️ **For security vulnerabilities:** See [SECURITY.md](SECURITY.md). Do not disclose publicly.

## 💡 Proposing Changes

**Small fixes (typos, docs, minor bug fixes):**
1. Fork the repository.
2. Create a branch: `fix/short-description`.
3. Make your changes and run `pnpm test`.
4. Submit a Pull Request.

**New features or breaking changes:**
1. Open a [Discussion](https://github.com/me2em-org/me2em-protocol/discussions) first.
2. Describe the problem, proposed solution, and alternatives.
3. Wait for feedback from maintainers. If approved, implement and submit a PR.

## 📐 Coding Standards

### TypeScript/JavaScript
- Follow the project's ESLint configuration.
- Use strict mode. Avoid `any` types.
- Write comprehensive JSDoc for all public APIs.
- Aim for 100% type coverage for new code.

### Commits
- Use [Conventional Commits](https://www.conventionalcommits.org/).
- Example: `feat(core): add handle derivation with metadata` or `fix(crypto): resolve edge case in hkdf`.

## 🔐 Cryptography Guidelines

Me2eM is a security-critical project. When working with crypto:

✅ **Do:**
- Use established, audited libraries (e.g., `@noble/ed25519`, `@noble/hashes`, Web Crypto API).
- Add property-based tests for cryptographic functions.
- Document security assumptions and threat models in code comments.

❌ **Don't:**
- Implement your own cryptographic primitives.
- Hardcode secrets, private keys, or test seeds in the source code.
- Change key derivation parameters (like HKDF info/salt) without consensus and thorough review.

## 🧪 Testing

- New features require new tests.
- Bug fixes should include a regression test.
- Aim for >90% coverage in `packages/core`.
- Run coverage locally: `pnpm run test:coverage`

## 🛡️ Dependency audit policy

The CI gate is **blocking**: `pnpm audit --prod --audit-level high` must
pass in `ci-security.yml` (Build & Test). The scope is the **prod tree** —
the packages consumers actually install (`@noble/*`, `@scure/*`,
`hash-wasm`). Advisories in the dev tree (test/build tooling) are
informational: they never ship to consumers; keep them near zero with
routine in-range refreshes (`pnpm -r up <pkg>`).

When the gate fires on your PR:

1. Open the GHSA from the audit output and decide whether the vulnerable
   code path is reachable from our usage.
2. A patched version exists → bump it: a direct dependency via
   `pnpm -r up <pkg>`; a transitive one via a scoped `overrides` entry in
   `pnpm-workspace.yaml` (the key matches the dependent's declared range,
   the value forces the patched version). Keep the diff minimal.
3. Unpatched **and** reachable → this is security work, not a CI fix:
   follow [SECURITY.md](SECURITY.md) (acknowledgment ≤ 72 h, critical fix
   ≤ 7 days) and coordinate with the maintainer.
4. Unpatched **and** not reachable → force the known-good version via
   `overrides` where semver-safe. If no safe pin exists, the gate may be
   relaxed temporarily **only** with a dated comment in the workflow and
   a tracking item stating the unblock condition — maintainer sign-off
   required. Never silence an advisory without a dated justification.

Note: upstream ignore lists (`audit.ignore` / `auditConfig.ignoreGhsas`)
need a newer pnpm than our pinned 10.11.1 (verified: neither key is
honored on 10.11.1); until `packageManager` is bumped, `overrides` is the
only exception mechanism.

## 🤝 Review Process

1. PR created → GitHub Actions CI runs automatically (lint, typecheck, test).
2. Maintainer reviews within 3-5 business days.
3. Address feedback by pushing updates to the same branch.
4. Once approved, the PR is merged by a maintainer.

---
🙏 **Thank You!** Your contributions make Me2eM better, more secure, and more accessible for everyone. Welcome to the community! 🎉