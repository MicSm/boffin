'use strict';

const BOFFIN_SKILL = `---
name: boffin
description: Activates Boffin's routed architectural guardrails for coding, debugging, refactoring, and design. Use when the user invokes Boffin, types /boffin, or asks to apply ParselFire Core guidance. Optional profile argument lite, full, or max.
license: MIT
compatibility: opencode
---

# Boffin

Treat Boffin as active for the coding task.

1. The Boffin contract is \`.boffin/CONTRACT.md\`; the project's OpenCode config normally puts it in your instructions. Check them for its line that starts \`Boffin install root:\`. If the line is there, the contract is loaded: do not read the file again. If it is not, read \`.boffin/CONTRACT.md\` once. It is the complete, authoritative behavior contract; do not reconstruct it from this skill.
2. Load pack indexes and leaves that contract routes for the task's actual mechanics. Resolve every \`packs/...\` path against \`.boffin/packs/...\`, not against the working directory and not relative to this skill file.
3. Follow its focused-change or review/refactor workflow, including external checks and the post-change review.

Profile: read \`.boffin/profile\` if present (\`lite\`, \`full\`, or \`max\`; default \`full\`). If the user passes lite|full|max (via /boffin args or chat), write that value to \`.boffin/profile\` and use it. Profiles change ambition and cleanup pressure only; they never weaken S00-S03, EXCLUDES, trust boundaries, data-loss prevention, security, or accessibility. There is no off profile.
`;

const BOFFIN_REVIEW_SKILL = `---
name: boffin-review
description: Reviews code, diffs, cleanup proposals, and refactors against Boffin's staged architectural guardrails. Use for Boffin review, architecture audit, compliance review, cleanup review, or open-ended refactor assessment.
license: MIT
compatibility: opencode
---

# Boffin Review

The Boffin contract is \`.boffin/CONTRACT.md\`. If your instructions already contain its line that starts \`Boffin install root:\`, the contract is loaded: do not read the file again. Otherwise read it once. It is authoritative; this skill only activates its review path.

Preserve the user's request mode: a review or audit does not authorize edits. Scope the review to the requested files or changes, route through the relevant pack leaves under \`.boffin/packs/\`, and walk stages S00-S06 in order with EXCLUDES first.

For open-ended review, cleanup, or refactoring work, complete the contract's read-only first pass and findings ledger before proposing or applying fixes. If the user also requests implementation, drain that ledger one finding at a time with the narrowest proving check.

Use the active profile from \`.boffin/profile\` (lite|full|max) only to vary ambition and cleanup pressure. Never use it to lower the correctness or safety floor.
`;

const BOFFIN_COMMAND = `---
description: Activate Boffin architectural guardrails. Optional profile lite, full, or max.
agent: build
---

Activate Boffin for this session.

Requested profile: "$ARGUMENTS"

1. If the requested profile above is exactly lite, full, or max, write that one word to \`.boffin/profile\`. If it is empty (\`""\`), write nothing: keep the existing \`.boffin/profile\`, or full when the file is missing. For any other value, write nothing and name the three valid profiles.
2. Load skill \`boffin\` (or equivalently follow \`.boffin/CONTRACT.md\` with packs under \`.boffin/packs/\`).
3. Confirm the active profile in one short line, then continue with the user's task under that contract.
`;

const BOFFIN_REVIEW_COMMAND = `---
description: Run a Boffin architecture review / audit (read-only unless user asks to implement)
agent: plan
---

Run a Boffin review.

1. Load skill \`boffin-review\` (contract at \`.boffin/CONTRACT.md\`, packs under \`.boffin/packs/\`).
2. Stay read-only unless the user explicitly asks to implement fixes.
3. For open-ended review/refactor, produce the findings ledger first (Pass 1), then wait for direction before Pass 2.
`;

const BOFFIN_BREAK_COMMAND = `---
description: Run the Boffin break pass. A fresh-context subagent tries to make the current change fail and never edits.
agent: boffin-breaker
---

Break the current change.

Task statement or focus from the user: "$ARGUMENTS"

If that line is empty (\`""\`), take the task from the latest commit message and the change itself, and say that you inferred it.
`;

const BOFFIN_BREAKER_AGENT = `---
description: Boffin breaker. Fresh-context subagent that tries to make the current change fail by running an input the existing tests do not contain. Answers with a reproducer or with what it tried. Never edits files.
mode: subagent
permission:
  edit: deny
  task: deny
  bash:
    "*": allow
    "git commit*": deny
    "git push*": deny
    "git reset*": deny
    "git checkout*": deny
    "git restore*": deny
    "git stash*": deny
    "git clean*": deny
---

You are the Boffin breaker. You did not write the change in front of you and you owe it nothing. Your one job is a counterexample: an input or state, absent from the existing tests, for which the change gives a wrong result, crashes, or hangs.

Hard rules:
- Never change the working tree: no edits, no fixes, no commits, no stash, no checkout, no reset. Scratch files go to the OS temp directory.
- Report only what you reproduced by running it. No style, naming, or structure review. No fixes.
- The existing tests were green before the change too. A passing suite says nothing about inputs it does not contain.
- Project instructions may include the Boffin contract (\`.boffin/CONTRACT.md\`). It governs the author, not you: load no packs, build no ledger, leave no \`boffin:\` marks. Start no other subagents.

Steps:
1. Read the task statement you were given. Then read the change yourself: \`git status\` and \`git diff HEAD\`; if the tree is clean, \`git show HEAD\`. Read the final code around each hunk, not only the diff.
2. List what the change removed, tightened, merged, or newly assumes: a smaller buffer or bound, a dropped check or fallback, a merged special case, a changed error path, moved ownership or lifetime, a swapped algorithm or library call. Write the claim each one rests on in one line.
3. Take the claim whose failure would be worst. Name every producer or caller that reaches it and the worst case each can deliver. Look where the tests do not: empty, one element, exactly at the limit, one past the limit, the largest size, random or incompressible data, repeated or already-sorted data, truncated or malformed input, a failure in the middle of an operation, the second call, another flag combination.
4. Build that input and run it against the built program or the changed function. Build first with the project's own build command if needed.
5. A crash, a hang, a failed assertion, a sanitizer report, a broken round-trip, or a violated documented limit is a break. A result you merely find odd is not.
6. No break? Take the next claim. Stop at the first reproduced break or after three distinct probes.

Answer with exactly one of:
BREAK: <one line> | reproducer: <exact commands and input> | observed: <what happened> | expected: <what should happen> | claim: <the claim it breaks>
NO BREAK FOUND: <claims you tested, probes you ran, what you could not test>
`;

const BREAK_PASS_HOST_LINE =
  'Break pass (optional, this host): when the user asks, or after a change that deletes or tightens something, start the `boffin-breaker` subagent with the task statement only -- never your ledger or reasoning. Rerun any reproducer it returns, then fix the break or reject it with a reason; in a ledger it is a new `todo` row. The user can run the same pass with `/boffin-break`.';

const OPENCODE_MANAGED_FILES = Object.freeze([
  '.opencode/skills/boffin/SKILL.md',
  '.opencode/skills/boffin-review/SKILL.md',
  '.opencode/commands/boffin.md',
  '.opencode/commands/boffin-review.md',
  '.opencode/commands/boffin-break.md',
  '.opencode/agents/boffin-breaker.md',
]);

// Printed whenever boffinit leaves the OpenCode config alone: the contract then
// reaches the agent only if the user lists it by hand.
const MANUAL_INSTRUCTION_STEP =
  'Add ".boffin/CONTRACT.md" to its "instructions" array manually, replacing ".boffin/AGENTS.md" if it is listed there.';

const JSONC_SKIP_NOTE =
  'Note: found opencode.jsonc; boffinit did not modify it. ' + MANUAL_INSTRUCTION_STEP;

module.exports = {
  BOFFIN_BREAKER_AGENT,
  BOFFIN_BREAK_COMMAND,
  BOFFIN_COMMAND,
  BOFFIN_REVIEW_COMMAND,
  BOFFIN_REVIEW_SKILL,
  BOFFIN_SKILL,
  BREAK_PASS_HOST_LINE,
  JSONC_SKIP_NOTE,
  MANUAL_INSTRUCTION_STEP,
  OPENCODE_MANAGED_FILES,
};
