# Boffin on OpenCode

Boffin installs on OpenCode as a project-local host: shared packs, an always-on
contract via `opencode.json`, and native skills and commands. Cursor and
OpenCode can coexist in the same project.

Prerequisite: OpenCode is installed and a provider is connected (`/connect`).

Project install (default):

```bash
cd /path/to/project
npx boffinit opencode
opencode
```

## What you get

- Always-on contract via `opencode.json` `instructions` -> `.boffin/CONTRACT.md`
- Skills: `boffin`, `boffin-review` under `.opencode/skills/`
- Commands: `/boffin`, `/boffin-review`, `/boffin-break` under `.opencode/commands/`
- Agent: `boffin-breaker` under `.opencode/agents/` (the subagent behind `/boffin-break`)
- Profile in `.boffin/profile` (`lite` | `full` | `max`; default `full`)

The contract file is deliberately not named `AGENTS.md`: OpenCode also loads
every `AGENTS.md` between a file the agent reads and the workspace root, so under
that name the first read inside `.boffin/` could load the contract a second time.

## Break pass

`/boffin-break [task or focus]` starts the `boffin-breaker` subagent in a fresh
context. It reads the current change (`git diff HEAD`, or the last commit when
the tree is clean), picks the assumption the change rests on, and tries to make
it fail by running an input the existing tests do not contain. It answers with
a reproducer (`BREAK: ...`) or with what it tried (`NO BREAK FOUND: ...`).

- The breaker is denied the edit tools and is told to keep scratch files in the
  OS temp directory. It is not a sandbox: shell commands run with your normal
  permissions.
- It runs on the session's model, in its own child session.
- A break is evidence, not a gate. Rerun the reproducer, then fix it or reject
  it.

## Upgrading from earlier versions

Releases before 1.1.0 installed the contract as `.boffin/AGENTS.md`.
`npx boffinit opencode update` (or a plain install) moves it to
`.boffin/CONTRACT.md`, removes `.boffin/AGENTS.md`, and replaces its
`opencode.json` entry with the new path in the same position. If the project
uses `opencode.jsonc`, or boffinit reports that it skipped `opencode.json`,
replace the entry by hand; the printed note names both paths.

## Troubleshooting

- Skill names must be unique. Boffin ships only under `.opencode/skills/` (not also under `.claude/skills/`).
- `SKILL.md` frontmatter needs `name` and `description` (1-1024 chars); `name` must match the directory.
- If the host only has `opencode.jsonc`, boffinit does not create a competing `opencode.json`. Add `".boffin/CONTRACT.md"` to that file's `instructions` array manually, replacing `".boffin/AGENTS.md"` if it is listed (boffinit prints this note and still installs packs, skills, commands, and the agent).
- Update never resets a chosen `.boffin/profile`.

## Uninstall

```bash
npx boffinit opencode uninstall
```

Removes OpenCode-owned files and the `.boffin/CONTRACT.md` instruction entry (for an installation made before 1.1.0, `.boffin/AGENTS.md` and its entry). Shared `.boffin/packs` and `.boffin/VERSION` stay if Cursor is still installed.
