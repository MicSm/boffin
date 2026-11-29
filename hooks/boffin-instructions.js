'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {
  getPluginRoot,
  resolveProfile,
  stripBom,
} = require('./boffin-config');
const { detectHost } = require('./boffin-runtime');

// Claude Code replaces hook context longer than 10,000 characters with a file
// path and a 2,000-character preview, and has no setting to raise that limit,
// so a contract of this size sent through the hook never reaches the model.
// The budget stays under the limit with room for the line the mode tracker
// puts in front. Codex has its own threshold; claude-codex-hooks.json raises
// it with additionalContextLimit, so Codex still receives the contract inline.
const CLAUDE_HOOK_CONTEXT_BUDGET = 9500;

const PROFILE_OVERLAYS = Object.freeze({
  lite: 'Prefer the least ambitious implementation and avoid cleanup beyond the requested result.',
  full: 'Use balanced implementation ambition and perform directly relevant cleanup within scope.',
  max: 'Use the highest implementation ambition and cleanup pressure justified by the request while staying within scope.',
});

function loadCanonicalContract(pluginRoot = getPluginRoot()) {
  const contractPath = path.join(pluginRoot, 'AGENTS.md');
  const contract = stripBom(fs.readFileSync(contractPath, 'utf8'));
  if (!contract) throw new Error(`Empty canonical contract: ${contractPath}`);
  return contract;
}

function buildInstructions(profile, options = {}) {
  const activeProfile = resolveProfile(profile);
  const pluginRoot = options.pluginRoot || getPluginRoot(options);
  const canonicalContract = loadCanonicalContract(pluginRoot);
  const overlay = PROFILE_OVERLAYS[activeProfile];
  const header = [
    `BOFFIN ACTIVE — profile: ${activeProfile}`,
    `Profile overlay: ${overlay}`,
    'The profile changes ambition and cleanup pressure only. It does not weaken S00-S03, EXCLUDES, trust-boundary validation, data-loss prevention, security, or accessibility.',
    `Boffin install root: ${pluginRoot}`,
  ];

  const inline = [
    ...header,
    'The contract below references pack files through repository-relative paths such as packs/universal/pack.urf.md. Resolve every such packs/ path against the Boffin install root above, not against the working directory.',
    '',
    'Canonical Boffin contract (authoritative; apply in full):',
    '',
    canonicalContract,
  ].join('\n');

  const host = detectHost(options.env || process.env);
  if (host !== 'claude' || inline.length <= CLAUDE_HOOK_CONTEXT_BUDGET) {
    return inline;
  }

  // boffin: refused to send a contract Claude Code would cut to a preview;
  // the notice names the file and says it is not the contract itself.
  return [
    ...header,
    'The contract references pack files through repository-relative paths such as packs/universal/pack.urf.md. Resolve every such packs/ path against the Boffin install root above, not against the working directory.',
    '',
    `Canonical Boffin contract (authoritative; apply in full): ${path.join(pluginRoot, 'AGENTS.md')}`,
    'The contract is too long to pass through this hook, so it is not included here. Read that file completely before any coding, debugging, review, or refactoring work in this session, then follow it. If you have already read it in this session, do not read it again. This notice is not the contract: do not work from it alone.',
  ].join('\n');
}

module.exports = {
  CLAUDE_HOOK_CONTEXT_BUDGET,
  PROFILE_OVERLAYS,
  buildInstructions,
  loadCanonicalContract,
};
