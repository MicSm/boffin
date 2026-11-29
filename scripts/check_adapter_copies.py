from __future__ import annotations

import json
import re
import sys
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
CANONICAL_PATH = Path("AGENTS.md")


def _identity(text: str) -> str:
    return text


def strip_frontmatter(text: str) -> str:
    return re.sub(r"^---\n[\s\S]*?\n---\n*", "", text).strip()


@dataclass(frozen=True)
class TextAdapterCheck:
    rel_path: Path
    label: str
    normalize: Callable[[str], str] = _identity


TEXT_ADAPTER_CHECKS: tuple[TextAdapterCheck, ...] = (
    *(
        TextAdapterCheck(rel_path=path, label="copy-based adapter")
        for path in (
            Path("CLAUDE.md"),
            Path(".github/copilot-instructions.md"),
            Path(".windsurf/rules/boffin.md"),
            Path(".clinerules/boffin.md"),
            Path(".agents/rules/boffin.md"),
        )
    ),
    TextAdapterCheck(
        rel_path=Path(".kiro/steering/boffin.md"),
        label="wrapped copy adapter",
        normalize=strip_frontmatter,
    ),
)

MANIFEST_ADAPTER_PATHS: tuple[Path, ...] = (Path("gemini-extension.json"),)
SHARED_SKILL_PATHS: tuple[Path, ...] = (
    Path("skills/boffin/SKILL.md"),
    Path("skills/boffin-review/SKILL.md"),
)
INSTRUCTION_BUILDER_PATH = Path("hooks/boffin-instructions.js")
HOOK_WRAPPER_PATH = Path("hooks/claude-codex-hooks.json")
PLUGIN_MANIFEST_PATHS: tuple[Path, ...] = (
    Path(".claude-plugin/plugin.json"),
    Path(".codex-plugin/plugin.json"),
)
MARKETPLACE_MANIFEST_PATH = Path(".claude-plugin/marketplace.json")

# Cursor ships the canonical contract as a hand-authored decomposition, not a
# byte copy: the workflow and stage bullets are verbatim, but loading, pre-flight,
# and post-change guidance are re-split across files and reworded (dash bullets
# become MUST). Byte-equality would fight that structure, so this surface is
# guarded by invariant presence instead.
CURSOR_RULE_SURFACES: tuple[Path, ...] = (
    Path(".cursor/rules/boffin-pack-routing.mdc"),
    Path(".cursor/rules/boffin-post-change-audit.mdc"),
    Path(".cursor/rules/boffin-python-routing.mdc"),
    Path(".cursor/rules/boffin-cpp-routing.mdc"),
)

# Load-bearing invariants that must survive the Cursor decomposition. Each one
# must appear -- after case and whitespace normalization -- in AGENTS.md and
# somewhere in the combined Cursor rule surface. Rewording a load-bearing rule in
# AGENTS.md therefore trips this gate until the same edit lands in the .mdc files,
# keeping the two in one maintenance transaction without demanding identical bytes.
# When a canonical invariant is intentionally reworded, update its phrase here and
# in the .mdc files together.
CURSOR_SHARED_INVARIANTS: tuple[str, ...] = (
    "First match scope to the task, then pick the path",
    "turning a scoped coding task into a file-wide refactor breaks the task boundary and gets rejected",
    "the first strong improvement you find is not the finish line",
    "`path | stage | status | id | kernel | anchor | check`",
    "`skip:clean` means Pass 1 found nothing on that stage",
    "never downgrade a `todo` to `skip:clean`",
    "The task is complete only when every ledger row is `done` or `skip` and the checks are green",
    "it never licenses dropping a stage, a trust-boundary validation, data-loss prevention, security, or accessibility",
    "Earlier stages override later ones on conflict",
    "inspect matching EXCLUDES first as a rejection filter, then matching KERNELS as positive guidance",
    "S00 scope: stay within requested scope and keep blast radius low",
    "S01 invariants: prove exact invariants, preserve true special cases, obey contracts",
    "S02 state modeling: make meaningful states explicit, keep distinct outcomes distinct",
    "S03 lifecycle: centralize mutable state, clarify ownership, rebuild atomically",
    "S04 shared abstractions: extract shared invariants only after semantics are clear",
    "S05 boundaries: make subsystem boundaries explicit, thread semantics end to end",
    "S06 convergence: converge broadly, remove displaced layers",
    "Load `packs/universal/pack.urf.md`",
    "do not rely on memory",
    "a stage with no row is an incomplete audit",
    "no `## EXCLUDES` pattern was introduced",
    "the change as if a different author wrote it",
    "the `boffin:` prefix is the machine-readable key",
    "`.boffin-trace-off`",
    "a wrong id is worse than `-`",
    "name every producer or caller that reaches it",
    "A check proves a change only if it could fail",
    "`unchanged` holds only against outputs pinned before the first edit",
)

# The two glob-scoped Cursor rules exist only to route a language family to its
# pack index; assert each still names the pack it activates.
CURSOR_LANGUAGE_ROUTES: tuple[tuple[Path, str], ...] = (
    (Path(".cursor/rules/boffin-python-routing.mdc"), "packs/python-architecture/pack.urf.md"),
    (Path(".cursor/rules/boffin-cpp-routing.mdc"), "packs/cpp-architecture/pack.urf.md"),
)

# Boffin's activation contract is authored twice: the repo skills under skills/
# (read by the Claude and Codex plugins) and the OpenCode skill/command templates
# in lib/opencode-templates.js. The two intentionally differ on host paths -- the
# repo skills read AGENTS.md at the plugin root, the OpenCode templates vend the
# canon at .boffin/CONTRACT.md -- so they are gated on shared activation wording,
# not on identical bytes. The safety floor itself stays gated upstream in AGENTS.md
# (see CURSOR_SHARED_INVARIANTS), which both surfaces route to.
OPENCODE_TEMPLATES_PATH = Path("lib/opencode-templates.js")
SKILL_ACTIVATION_INVARIANTS: tuple[str, ...] = (
    "Treat Boffin as active for the coding task",
    "the complete, authoritative behavior contract; do not reconstruct it from this skill",
    "pack indexes and leaves that contract routes for the task's actual mechanics",
    "Follow its focused-change or review/refactor workflow, including external checks and the post-change review",
    "ambition and cleanup pressure only",
    "There is no off profile",
    "lite, full, or max",
    "this skill only activates its review path",
    "a review or audit does not authorize edits",
    "walk stages S00-S06 in order with EXCLUDES first",
    "complete the contract's read-only first pass and findings ledger before proposing or applying fixes",
    "drain that ledger one finding at a time with the narrowest proving check",
    "lower the correctness or safety floor",
)

# The deliberate path divergence: the OpenCode templates must vend the canon and
# packs from the project install root rather than the plugin root.
OPENCODE_INSTALL_ROOT_TOKENS: tuple[str, ...] = (
    ".boffin/CONTRACT.md",
    ".boffin/packs/",
)


def read_text(rel_path: Path) -> str:
    path = ROOT / rel_path
    return path.read_text(encoding="utf-8").replace("\r\n", "\n").strip()


def normalize_contract(text: str) -> str:
    """Compare on wording, not layout: drop formatting that carries no meaning
    (markdown backticks and template-literal escape backslashes), collapse
    whitespace, and fold case. Hard-wrapped, re-split, dash-to-MUST reworded, or
    JS-escaped prose then compares equal whenever the words match."""
    stripped = text.replace("`", "").replace("\\", "")
    return re.sub(r"\s+", " ", stripped).strip().casefold()


def check_text_adapters(canonical: str, errors: list[str]) -> None:
    for check in TEXT_ADAPTER_CHECKS:
        try:
            actual = check.normalize(read_text(check.rel_path))
        except FileNotFoundError:
            errors.append(f"missing {check.label}: {check.rel_path}")
            continue
        if actual != canonical:
            errors.append(f"{check.rel_path} drifted from {CANONICAL_PATH}")


def check_manifest_adapters(version: str, errors: list[str]) -> None:
    for rel_path in MANIFEST_ADAPTER_PATHS:
        try:
            manifest = json.loads(read_text(rel_path))
        except FileNotFoundError:
            errors.append(f"missing manifest-only adapter: {rel_path}")
            continue
        except json.JSONDecodeError as exc:
            errors.append(f"{rel_path} is not valid JSON: {exc}")
            continue

        if manifest.get("contextFileName") != CANONICAL_PATH.name:
            errors.append(f"{rel_path} must point at {CANONICAL_PATH.name}")
        if version and manifest.get("version") != version:
            errors.append(f"{rel_path} version must match VERSION ({version})")


def read_json(rel_path: Path, errors: list[str], label: str) -> dict[str, object] | None:
    try:
        return json.loads(read_text(rel_path))
    except FileNotFoundError:
        errors.append(f"missing {label}: {rel_path}")
        return None
    except json.JSONDecodeError as exc:
        errors.append(f"{rel_path} is not valid JSON: {exc}")
        return None


def check_shared_runtime_surfaces(errors: list[str]) -> None:
    try:
        instructions = read_text(INSTRUCTION_BUILDER_PATH)
    except FileNotFoundError:
        errors.append(f"missing shared instruction builder: {INSTRUCTION_BUILDER_PATH}")
    else:
        if "AGENTS.md" not in instructions or "loadCanonicalContract" not in instructions:
            errors.append(
                f"{INSTRUCTION_BUILDER_PATH} must load AGENTS.md as the canonical contract"
            )

    for rel_path in SHARED_SKILL_PATHS:
        try:
            skill_text = read_text(rel_path)
        except FileNotFoundError:
            errors.append(f"missing shared skill: {rel_path}")
            continue
        if "AGENTS.md" not in skill_text or "installed plugin root" not in skill_text:
            errors.append(
                f"{rel_path} must point back to AGENTS.md at the installed plugin root"
            )

    wrapper = read_json(HOOK_WRAPPER_PATH, errors, "shared hook wrapper")
    if wrapper is not None:
        hooks = wrapper.get("hooks")
        if not isinstance(hooks, dict):
            errors.append(f"{HOOK_WRAPPER_PATH} must contain a top-level hooks object")
        else:
            expected_events = {"SessionStart", "SubagentStart", "UserPromptSubmit"}
            actual_events = set(hooks)
            if actual_events != expected_events:
                errors.append(
                    f"{HOOK_WRAPPER_PATH} must declare exactly {sorted(expected_events)}"
                )
            for event_name, groups in hooks.items():
                if not isinstance(groups, list) or not groups:
                    errors.append(f"{HOOK_WRAPPER_PATH} event {event_name} must define hooks")
                    continue
                for group in groups:
                    if not isinstance(group, dict):
                        errors.append(
                            f"{HOOK_WRAPPER_PATH} event {event_name} contains a non-object hook group"
                        )
                        continue
                    event_hooks = group.get("hooks")
                    if not isinstance(event_hooks, list) or not event_hooks:
                        errors.append(
                            f"{HOOK_WRAPPER_PATH} event {event_name} must include hook commands"
                        )
                        continue
                    for hook in event_hooks:
                        if not isinstance(hook, dict) or hook.get("type") != "command":
                            errors.append(
                                f"{HOOK_WRAPPER_PATH} event {event_name} must use command hooks"
                            )

    for rel_path in PLUGIN_MANIFEST_PATHS:
        manifest = read_json(rel_path, errors, "plugin manifest")
        if manifest is None:
            continue
        if manifest.get("skills") != "./skills/":
            errors.append(f"{rel_path} must point skills at ./skills/")
        if manifest.get("hooks") != "./hooks/claude-codex-hooks.json":
            errors.append(
                f"{rel_path} must point hooks at ./hooks/claude-codex-hooks.json"
            )

    marketplace = read_json(
        MARKETPLACE_MANIFEST_PATH, errors, "Claude marketplace manifest"
    )
    if marketplace is not None:
        plugins = marketplace.get("plugins")
        if not isinstance(plugins, list) or len(plugins) != 1:
            errors.append(
                f"{MARKETPLACE_MANIFEST_PATH} must expose exactly one repository-root plugin"
            )
        else:
            plugin = plugins[0]
            if not isinstance(plugin, dict) or plugin.get("source") != "./":
                errors.append(
                    f"{MARKETPLACE_MANIFEST_PATH} must point its plugin source at ./"
                )


def check_cursor_rule_alignment(canonical: str, errors: list[str]) -> None:
    canonical_norm = normalize_contract(canonical)

    surfaces: dict[Path, str] = {}
    for rel_path in CURSOR_RULE_SURFACES:
        try:
            surfaces[rel_path] = normalize_contract(read_text(rel_path))
        except FileNotFoundError:
            errors.append(f"missing Cursor rule surface: {rel_path}")
    combined = " ".join(surfaces.values())

    for invariant in CURSOR_SHARED_INVARIANTS:
        needle = normalize_contract(invariant)
        if needle not in canonical_norm:
            errors.append(
                f"{CANONICAL_PATH} no longer states a gated invariant; update "
                f"CURSOR_SHARED_INVARIANTS and the .cursor/rules with it: {invariant!r}"
            )
        if needle not in combined:
            errors.append(f".cursor/rules dropped a canonical invariant: {invariant!r}")

    for rel_path, token in CURSOR_LANGUAGE_ROUTES:
        surface = surfaces.get(rel_path)
        if surface is None:
            continue
        if normalize_contract(token) not in surface:
            errors.append(f"{rel_path} must route its language family to {token}")


def check_skill_activation_parity(errors: list[str]) -> None:
    repo_parts: list[str] = []
    repo_complete = True
    for rel_path in SHARED_SKILL_PATHS:
        try:
            repo_parts.append(read_text(rel_path))
        except FileNotFoundError:
            # check_shared_runtime_surfaces already reports the missing skill.
            repo_complete = False
    repo_surface = normalize_contract(" ".join(repo_parts))

    try:
        opencode_surface = normalize_contract(read_text(OPENCODE_TEMPLATES_PATH))
    except FileNotFoundError:
        errors.append(f"missing OpenCode activation templates: {OPENCODE_TEMPLATES_PATH}")
        return

    for invariant in SKILL_ACTIVATION_INVARIANTS:
        needle = normalize_contract(invariant)
        if repo_complete and needle not in repo_surface:
            errors.append(f"skills/ activation surface dropped a shared invariant: {invariant!r}")
        if needle not in opencode_surface:
            errors.append(
                f"{OPENCODE_TEMPLATES_PATH} activation drifted from skills/: {invariant!r}"
            )

    for token in OPENCODE_INSTALL_ROOT_TOKENS:
        if normalize_contract(token) not in opencode_surface:
            errors.append(f"{OPENCODE_TEMPLATES_PATH} must vend the canon at {token}")


def main() -> int:
    errors: list[str] = []

    try:
        canonical = read_text(CANONICAL_PATH)
    except FileNotFoundError:
        print(f"Missing canonical adapter source: {CANONICAL_PATH}")
        return 1

    check_text_adapters(canonical, errors)
    check_cursor_rule_alignment(canonical, errors)
    check_skill_activation_parity(errors)

    try:
        version = read_text(Path("VERSION"))
    except FileNotFoundError:
        errors.append("missing VERSION")
        version = ""

    check_manifest_adapters(version, errors)
    check_shared_runtime_surfaces(errors)

    if errors:
        print("Adapter portability check failed:")
        for error in errors:
            print(f"  - {error}")
        return 1

    print(
        "OK: copy-based adapters match AGENTS.md, wrapped adapters normalize to "
        "AGENTS.md, the Cursor rule decomposition still carries every gated "
        "invariant, the OpenCode templates share the repo skills' activation "
        "invariants, manifest-only adapters point at the canonical contract, and "
        "shared plugin surfaces still route through the canonical AGENTS.md contract."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
