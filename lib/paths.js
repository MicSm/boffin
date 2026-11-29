'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');

const RULE_FILENAMES = Object.freeze([
  'boffin-pack-routing.mdc',
  'boffin-post-change-audit.mdc',
  'boffin-python-routing.mdc',
  'boffin-cpp-routing.mdc',
]);

const MANIFEST_PATH = '.boffin/install-manifest.json';
const OPENCODE_MANIFEST_PATH = '.boffin/opencode-manifest.json';
const VERSION_PATH = '.boffin/VERSION';
// OpenCode auto-loads any AGENTS.md between a file the agent reads and the
// workspace root, so the installed contract must not use that name. Releases
// before 1.1.0 installed it as .boffin/AGENTS.md; that path is kept only to
// migrate and uninstall those installations.
const BOFFIN_CONTRACT_PATH = '.boffin/CONTRACT.md';
const LEGACY_BOFFIN_AGENTS_PATH = '.boffin/AGENTS.md';
const PROFILE_PATH = '.boffin/profile';
const OPENCODE_INSTRUCTION = BOFFIN_CONTRACT_PATH;

function isMissing(error) {
  return error && error.code === 'ENOENT';
}

async function findRepoRoot(startDirectory = process.cwd()) {
  const start = path.resolve(startDirectory);
  let current = start;

  while (true) {
    try {
      await fs.lstat(path.join(current, '.git'));
      return current;
    } catch (error) {
      if (!isMissing(error)) {
        throw error;
      }
    }

    const parent = path.dirname(current);
    if (parent === current) {
      return start;
    }
    current = parent;
  }
}

async function resolveTarget(target, cwd = process.cwd()) {
  return target === undefined
    ? findRepoRoot(cwd)
    : path.resolve(cwd, target);
}

function toPosixPath(value) {
  return value.replace(/\\/g, '/');
}

function isAllowedManagedPath(value) {
  if (value === MANIFEST_PATH || value === VERSION_PATH) {
    return true;
  }

  if (value.startsWith('.boffin/packs/')) {
    return value.length > '.boffin/packs/'.length;
  }

  const rulePrefix = '.cursor/rules/';
  return value.startsWith(rulePrefix)
    && RULE_FILENAMES.includes(value.slice(rulePrefix.length));
}

function isAllowedOpenCodeManagedPath(value) {
  if (
    value === OPENCODE_MANIFEST_PATH
    || value === VERSION_PATH
    || value === BOFFIN_CONTRACT_PATH
    || value === LEGACY_BOFFIN_AGENTS_PATH
    || value === PROFILE_PATH
  ) {
    return true;
  }

  if (value.startsWith('.boffin/packs/')) {
    return value.length > '.boffin/packs/'.length;
  }

  return value === '.opencode/skills/boffin/SKILL.md'
    || value === '.opencode/skills/boffin-review/SKILL.md'
    || value === '.opencode/commands/boffin.md'
    || value === '.opencode/commands/boffin-review.md'
    || value === '.opencode/commands/boffin-break.md'
    || value === '.opencode/agents/boffin-breaker.md';
}

function validateManagedPathShape(value) {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error('manifest managedFiles entries must be non-empty strings');
  }
  if (value.includes('\\') || path.posix.isAbsolute(value)) {
    throw new Error(`manifest contains a non-POSIX managed path: ${value}`);
  }
  if (path.posix.normalize(value) !== value) {
    throw new Error(`manifest contains a non-normalized managed path: ${value}`);
  }
  return value;
}

function validateManagedPath(value) {
  validateManagedPathShape(value);
  if (!isAllowedManagedPath(value)) {
    throw new Error(`manifest contains an unmanaged path: ${value}`);
  }
  return value;
}

function validateOpenCodeManagedPath(value) {
  validateManagedPathShape(value);
  if (!isAllowedOpenCodeManagedPath(value)) {
    throw new Error(`manifest contains an unmanaged path: ${value}`);
  }
  return value;
}

function managedPathToAbsolute(target, managedPath) {
  validateManagedPath(managedPath);
  return path.join(path.resolve(target), ...managedPath.split('/'));
}

function openCodeManagedPathToAbsolute(target, managedPath) {
  validateOpenCodeManagedPath(managedPath);
  return path.join(path.resolve(target), ...managedPath.split('/'));
}

function projectPathToAbsolute(target, relativePath) {
  validateManagedPathShape(relativePath);
  return path.join(path.resolve(target), ...relativePath.split('/'));
}

module.exports = {
  BOFFIN_CONTRACT_PATH,
  LEGACY_BOFFIN_AGENTS_PATH,
  MANIFEST_PATH,
  OPENCODE_INSTRUCTION,
  OPENCODE_MANIFEST_PATH,
  PROFILE_PATH,
  RULE_FILENAMES,
  VERSION_PATH,
  findRepoRoot,
  isAllowedManagedPath,
  isAllowedOpenCodeManagedPath,
  isMissing,
  managedPathToAbsolute,
  openCodeManagedPathToAbsolute,
  projectPathToAbsolute,
  resolveTarget,
  toPosixPath,
  validateManagedPath,
  validateOpenCodeManagedPath,
};
