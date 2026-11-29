# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.1.0] - 2026-11-29

Sharper proof rules in the contract, and an independent break pass on OpenCode.

### Added

- OpenCode: `/boffin-break` and the `boffin-breaker` subagent. The breaker
  starts in a fresh context, reads the current change, and tries to make it
  fail by running an input the existing tests do not contain. It is denied the
  edit tools and answers with a reproducer or with what it tried.
- Contract: removing is a claim. Before an agent deletes a guard, a fallback, a
  special case, or an error path, or shrinks a buffer or tightens a bound or a
  tolerance, it names every producer or caller that reaches it and the worst
  case each can deliver; otherwise the thing stays (`skip:unproven`).
- Contract: a check proves a change only if it could fail. A suite that was
  green before the edit says nothing about inputs it does not contain, and
  `unchanged` holds only against outputs pinned before the first edit.

### Changed

- The ledger `id` may be `-` when a row rests on no loaded entry. Agents are
  told not to invent an id to fill the column: a wrong id is worse than `-`.
- A `skip` reason names what blocks the finding: a kernel, an invariant, or a
  missing proof.
- Kernel ids and pack vocabulary stay out of commit messages as well as code
  and comments.
- OpenCode: the installed contract is now `.boffin/CONTRACT.md`, and
  `opencode.json` points at that path. OpenCode also loads every `AGENTS.md`
  between a file the agent reads and the workspace root, so under the old name
  `.boffin/AGENTS.md` the first read inside `.boffin/` could load the contract a
  second time. The `boffin` and `boffin-review` skills no longer ask the agent
  to re-read a contract that is already in its instructions.

### Fixed

- OpenCode `/boffin <profile>`: the command template repeated its argument
  placeholder, so `/boffin max` could be read as an instruction about the word
  `max` and leave the profile at `full`. The argument now appears once, and the
  command description is valid strict YAML.
- Claude Code plugin: the hooks sent the whole contract as hook context, but
  Claude Code replaces hook context longer than 10,000 characters with a file
  path and a 2,000-character preview, and the contract is longer than that.
  The hooks now send a short notice that names the contract file and tells the
  agent to read it completely before code work.
- Codex plugin: the contract is longer than Codex's default limit for hook
  context (about 2,500 tokens), above which Codex passes a shortened preview.
  The hooks now set `additionalContextLimit` so the whole contract is passed.

### Upgrade notes

- `npx boffinit opencode update` adds `.opencode/agents/boffin-breaker.md` and
  `.opencode/commands/boffin-break.md`. Update or uninstall such an
  installation with boffinit 1.1.0 or newer: 1.0.x rejects a manifest that
  lists the new files.
- The same update moves the contract to `.boffin/CONTRACT.md`: it removes
  `.boffin/AGENTS.md` and replaces its `opencode.json` entry with the new path
  in the same position. `opencode.jsonc` is never edited; if your project uses
  it, replace the entry there by hand (boffinit prints a note).
- Codex: the plugin's hooks changed, and Codex skips changed hooks until you
  review and trust them again. Run `/hooks` once after updating.
- Pack content and signatures are unchanged.

## [1.0.1] - 2026-08-23

Patch release. The 1.0.0 routing contract is unchanged; this tightens the
hook runtime and the pre-release adapter gate so that contract cannot drift
across hosts without a failing check.

### Added

- `scripts/check_adapter_copies.py` now also gates the Cursor rule
  decomposition against `AGENTS.md`, and the OpenCode skill/command templates
  against `skills/`. Both checks compare shared invariant wording, not bytes,
  so the intended host-specific structure can stay while a load-bearing edit
  must land in both surfaces together.

### Changed

- Plugin hooks share one BOM strip and one profile fallback. `/boffin` still
  accepts a space or a tab before `lite`, `full`, or `max`, and those names
  come from the single `PROFILES` list.
- Installer and plugin tests follow `VERSION` / `package.json` instead of a
  hardcoded `1.0.0`.

## [1.0.0] - 2026-08-08

First major release. The headline is the `boffin:` comment-trace: when a loaded
kernel changes a code decision, agents leave a short mark in the host comment
syntax so reviewers can see -- in the diff itself -- what was kept, refused, or
cut. That is the product surface people notice; the rest of the release is the
routing contract that makes those marks honest.

### Added

- Comment-trace norm (`boffin:` marks): the mark states, in the code's own words,
  what the code now does or refuses. The `boffin:` prefix is the machine-readable
  key (grep/harvest); the judgment verb (`kept` / `refused` / `cut`) is
  encouraged as a classification hint for a later harvest pass. No kernel id in
  the diff -- ids stay in the audit ledger, because mid-tier models proved
  unreliable at inline id attribution and a wrong id is worse than none.
  Readability bar: without the `boffin:` prefix the clause must still stand as a
  competent senior-engineer comment (the prefix itself always stays in the
  code). A purely stylistic rewrite of already-correct code earns no mark.
  Budget: about one mark per hunk, roughly three per changeset. Hard off-switch:
  create an empty `.boffin-trace-off` at the repository root. Wired through
  `AGENTS.md`, Cursor always-on rules, and the host adapters; FAQ entry explains
  the marks and the one-line disable.

## [0.3.3] - 2026-08-01

### Added

- This changelog.
- FAQ entry on where the constraints come from.
- Engine docs framing ParselFire Core as an LLM attention router.
- Expanded the C++ architecture pack: concurrency, lifecycle, move/out-param
  contracts, typed failure dispositions, and shared time/view helpers, with
  matching stage refs and refreshed signatures.

## [0.3.2] - 2026-07-26

### Changed

- Rewrote the README: clearer problem statement, an honest comparison with
  static rules files, and the recorded case studies moved up front.
- Refreshed the npm `description` and `keywords`.
- Clarified the DuckDB case-study credit (Boffin, powered by ParselFire Core).

### Added

- `CITATION.cff` so GitHub can offer repository citation.

## [0.3.1] - 2026-07-23

### Fixed

- Follow-up release after the OpenCode host rail close (`0.3.0`).

## [0.3.0] - 2026-07-20

### Added

- OpenCode install rail via `npx boffinit opencode`.
- Public OpenCode delivery notes and README host coverage for OpenCode.

## [0.2.0] - 2026-07-12

### Added

- Initial npm package `boffinit`.
- Cursor installer (`npx boffinit cursor`).
- Claude Code plugin and marketplace surfaces.
- Codex plugin surfaces.
- Shared packs, hooks, and skills for the supported hosts.

[Unreleased]: https://github.com/MicSm/boffin/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/MicSm/boffin/releases/tag/v1.1.0
[1.0.1]: https://github.com/MicSm/boffin/releases/tag/v1.0.1
[1.0.0]: https://github.com/MicSm/boffin/releases/tag/v1.0.0
[0.3.3]: https://github.com/MicSm/boffin/releases/tag/v0.3.3
[0.3.2]: https://github.com/MicSm/boffin/releases/tag/v0.3.2
[0.3.1]: https://www.npmjs.com/package/boffinit/v/0.3.1
[0.3.0]: https://www.npmjs.com/package/boffinit/v/0.3.0
[0.2.0]: https://www.npmjs.com/package/boffinit/v/0.2.0
