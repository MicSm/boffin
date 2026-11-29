'use strict';

const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { promisify } = require('node:util');

const {
  PACKAGE_VERSION,
  install,
  installOpenCode,
  readManifest,
  readOpenCodeManifest,
  uninstall,
  uninstallOpenCode,
  updateOpenCode,
  validateOpenCodeManifest,
} = require('../lib/installer');
const { JSONC_SKIP_NOTE, OPENCODE_MANAGED_FILES } = require('../lib/opencode-templates');
const { rmTemp } = require('./cleanup-temp');

const execFileAsync = promisify(execFile);
const SOURCE_ROOT = path.resolve(__dirname, '..');
const CLI = path.join(SOURCE_ROOT, 'bin', 'boffinit.js');

async function makeSandbox(t, prefix = 'boffinit-opencode-') {
  const sandbox = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  t.after(() => rmTemp(sandbox));
  return sandbox;
}

function frontmatterName(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  assert.ok(match, 'expected YAML frontmatter');
  const nameLine = match[1].split(/\r?\n/).find((line) => line.startsWith('name:'));
  assert.ok(nameLine, 'expected name in frontmatter');
  return nameLine.slice('name:'.length).trim();
}

function splitFrontmatter(content) {
  const match = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  assert.ok(match, 'expected YAML frontmatter');
  return { lines: match[1].split('\n'), body: match[2] };
}

function topLevelKeys(lines) {
  return lines
    .filter((line) => /^[A-Za-z_][\w-]*:/.test(line))
    .map((line) => line.slice(0, line.indexOf(':')));
}

const EMITTED_FILES = [
  ['.opencode', 'skills', 'boffin', 'SKILL.md'],
  ['.opencode', 'skills', 'boffin-review', 'SKILL.md'],
  ['.opencode', 'commands', 'boffin.md'],
  ['.opencode', 'commands', 'boffin-review.md'],
  ['.opencode', 'commands', 'boffin-break.md'],
  ['.opencode', 'agents', 'boffin-breaker.md'],
];

// Rewrites a current install into the layout boffinit 1.0.1 left on disk:
// four managed files, the contract at .boffin/AGENTS.md, and that path in the
// manifest and in opencode.json.
async function downgradeToLegacyLayout(target) {
  const boffin = path.join(target, '.boffin');
  await fs.rename(path.join(boffin, 'CONTRACT.md'), path.join(boffin, 'AGENTS.md'));
  await fs.rm(path.join(target, '.opencode', 'commands', 'boffin-break.md'));
  await fs.rm(path.join(target, '.opencode', 'agents'), { recursive: true });

  const manifestPath = path.join(boffin, 'opencode-manifest.json');
  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
  manifest.version = '1.0.1';
  manifest.managedFiles = [
    '.opencode/skills/boffin/SKILL.md',
    '.opencode/skills/boffin-review/SKILL.md',
    '.opencode/commands/boffin.md',
    '.opencode/commands/boffin-review.md',
  ];
  manifest.boffinAgents = '.boffin/AGENTS.md';
  if (manifest.opencodeConfig) {
    manifest.opencodeConfig.instruction = '.boffin/AGENTS.md';
  }
  await fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  // Without a recorded config the installer never wrote opencode.json, so the
  // file is the user's and stays as the test set it up.
  if (!manifest.opencodeConfig) {
    return;
  }
  const configPath = path.join(target, 'opencode.json');
  const config = JSON.parse(await fs.readFile(configPath, 'utf8'));
  config.instructions = config.instructions.map(
    (entry) => (entry === '.boffin/CONTRACT.md' ? '.boffin/AGENTS.md' : entry),
  );
  await fs.writeFile(configPath, `${JSON.stringify(config, null, 2)}\n`);
}

test('opencode install creates managed layout and instructions entry', async (t) => {
  const target = await makeSandbox(t);
  const installedAt = new Date('2026-07-20T12:00:00.000Z');

  const result = await installOpenCode({
    target,
    sourceRoot: SOURCE_ROOT,
    now: () => installedAt,
  });

  assert.equal(result.changed, true);
  assert.deepEqual(result.notes, []);

  const contract = await fs.readFile(path.join(target, '.boffin', 'CONTRACT.md'), 'utf8');
  assert.match(contract, /BOFFIN-MANAGED:/);
  assert.match(contract, /Boffin install root:/);
  assert.match(contract, /Resolve contract `packs\/\.\.\.` paths against `\.boffin\/packs\/\.\.\.`/);
  const [contractHeader, ...contractParagraphs] = contract.split(/\r?\n\r?\n/);
  assert.match(contractHeader, /Break pass \(optional, this host\)/);
  const contractBody = contractParagraphs.join('\n\n');
  assert.match(contractBody, /\.boffin\/packs\//);
  assert.doesNotMatch(contractBody, /(^|[^\w./-])packs\//m);
  // OpenCode auto-loads any AGENTS.md under the workspace; a second copy of
  // the contract there would enter the context twice.
  await assert.rejects(fs.lstat(path.join(target, '.boffin', 'AGENTS.md')), { code: 'ENOENT' });

  for (const file of OPENCODE_MANAGED_FILES) {
    await fs.lstat(path.join(target, ...file.split('/')));
  }
  await fs.lstat(path.join(target, '.opencode', 'agents', 'boffin-breaker.md'));
  await fs.lstat(path.join(target, '.opencode', 'commands', 'boffin-break.md'));

  assert.equal(
    await fs.readFile(path.join(target, '.boffin', 'profile'), 'utf8'),
    'full\n',
  );
  assert.equal(
    await fs.readFile(path.join(target, '.boffin', 'VERSION'), 'utf8'),
    `${PACKAGE_VERSION}\n`,
  );

  const skill = await fs.readFile(
    path.join(target, '.opencode', 'skills', 'boffin', 'SKILL.md'),
    'utf8',
  );
  const reviewSkill = await fs.readFile(
    path.join(target, '.opencode', 'skills', 'boffin-review', 'SKILL.md'),
    'utf8',
  );
  assert.equal(frontmatterName(skill), 'boffin');
  assert.equal(frontmatterName(reviewSkill), 'boffin-review');

  await fs.lstat(path.join(target, '.opencode', 'commands', 'boffin.md'));
  await fs.lstat(path.join(target, '.opencode', 'commands', 'boffin-review.md'));

  const config = JSON.parse(await fs.readFile(path.join(target, 'opencode.json'), 'utf8'));
  assert.equal(config.$schema, 'https://opencode.ai/config.json');
  assert.deepEqual(config.instructions, ['.boffin/CONTRACT.md']);

  const manifest = await readOpenCodeManifest(target);
  assert.equal(manifest.installMethod, 'opencode');
  assert.equal(manifest.version, PACKAGE_VERSION);
  assert.equal(manifest.installedAt, installedAt.toISOString());
  assert.deepEqual(manifest.managedFiles, [...OPENCODE_MANAGED_FILES]);
  assert.equal(manifest.boffinAgents, '.boffin/CONTRACT.md');
  assert.deepEqual(manifest.opencodeConfig, {
    path: 'opencode.json',
    created: true,
    instruction: '.boffin/CONTRACT.md',
  });
});

test('emitted commands carry one argument slot and no host expansions', async (t) => {
  const target = await makeSandbox(t);
  await installOpenCode({ target, sourceRoot: SOURCE_ROOT });
  const commands = path.join(target, '.opencode', 'commands');
  const expectedSlots = {
    'boffin.md': 1,
    'boffin-break.md': 1,
    'boffin-review.md': 0,
  };

  for (const [filename, slots] of Object.entries(expectedSlots)) {
    const content = await fs.readFile(path.join(commands, filename), 'utf8');
    assert.equal(content.split('$ARGUMENTS').length - 1, slots, filename);
    assert.doesNotMatch(content, /\$\d/, filename);
    assert.doesNotMatch(content, /!`/, filename);
    assert.doesNotMatch(content, /(^|\s)@[\w./-]/m, filename);
  }

  const boffin = await fs.readFile(path.join(commands, 'boffin.md'), 'utf8');
  assert.ok(boffin.replaceAll('$ARGUMENTS', 'max').includes('Requested profile: "max"'));
  assert.ok(boffin.replaceAll('$ARGUMENTS', '').includes('Requested profile: ""'));
});

test('emitted frontmatter stays valid strict YAML', async (t) => {
  const target = await makeSandbox(t);
  await installOpenCode({ target, sourceRoot: SOURCE_ROOT });

  for (const parts of EMITTED_FILES) {
    const { lines } = splitFrontmatter(await fs.readFile(path.join(target, ...parts), 'utf8'));
    for (const line of lines.filter((entry) => /^[A-Za-z_][\w-]*:/.test(entry))) {
      const value = line.slice(line.indexOf(':') + 1);
      assert.doesNotMatch(value, /: /, `${parts.join('/')}: ${line}`);
    }
  }
});

test('breaker agent uses one frontmatter format and never edits', async (t) => {
  const target = await makeSandbox(t);
  await installOpenCode({ target, sourceRoot: SOURCE_ROOT });
  const { lines, body } = splitFrontmatter(await fs.readFile(
    path.join(target, '.opencode', 'agents', 'boffin-breaker.md'),
    'utf8',
  ));

  assert.ok(lines.includes('mode: subagent'));
  assert.ok(lines.includes('permission:'));
  assert.ok(lines.includes('  edit: deny'));
  const keys = topLevelKeys(lines);
  for (const forbidden of ['permissions', 'request', 'system', 'disabled', 'name']) {
    assert.ok(!keys.includes(forbidden), `unexpected top-level key ${forbidden}`);
  }
  assert.match(body, /Never change the working tree/);
  assert.match(body, /Scratch files go to the OS temp directory/);

  const breakCommand = splitFrontmatter(await fs.readFile(
    path.join(target, '.opencode', 'commands', 'boffin-break.md'),
    'utf8',
  ));
  assert.ok(breakCommand.lines.includes('agent: boffin-breaker'));
});

test('emitted files name the contract only by its current path', async (t) => {
  const target = await makeSandbox(t);
  await installOpenCode({ target, sourceRoot: SOURCE_ROOT });

  for (const parts of EMITTED_FILES) {
    const content = await fs.readFile(path.join(target, ...parts), 'utf8');
    assert.doesNotMatch(content, /\.boffin\/AGENTS\.md/, parts.join('/'));
  }
});

test('skills test for the loaded contract instead of assuming it', async (t) => {
  const target = await makeSandbox(t);
  await fs.writeFile(path.join(target, 'opencode.jsonc'), '{\n  // comment\n}\n');
  await installOpenCode({ target, sourceRoot: SOURCE_ROOT });

  // Nothing lists the contract in this project, so a skill that claimed it was
  // already loaded would leave the agent without it.
  await assert.rejects(fs.lstat(path.join(target, 'opencode.json')), { code: 'ENOENT' });
  const contract = await fs.readFile(path.join(target, '.boffin', 'CONTRACT.md'), 'utf8');
  assert.match(contract, /^Boffin install root:/m);

  for (const name of ['boffin', 'boffin-review']) {
    const skill = await fs.readFile(
      path.join(target, '.opencode', 'skills', name, 'SKILL.md'),
      'utf8',
    );
    assert.match(skill, /line that starts `Boffin install root:`/, name);
    assert.match(skill, /read (`\.boffin\/CONTRACT\.md`|it) once/, name);
    assert.doesNotMatch(skill, /is already in your instructions/, name);
  }
});

test('opencode update keeps a changed profile and stays idempotent', async (t) => {
  const target = await makeSandbox(t);
  await installOpenCode({
    target,
    sourceRoot: SOURCE_ROOT,
    now: () => new Date('2026-01-01T00:00:00.000Z'),
  });
  await fs.writeFile(path.join(target, '.boffin', 'profile'), 'max\n');
  const firstManifest = await fs.readFile(
    path.join(target, '.boffin', 'opencode-manifest.json'),
    'utf8',
  );
  const firstConfig = await fs.readFile(path.join(target, 'opencode.json'), 'utf8');

  await updateOpenCode({
    target,
    sourceRoot: SOURCE_ROOT,
    now: () => new Date('2026-07-20T00:00:00.000Z'),
  });
  await installOpenCode({
    target,
    sourceRoot: SOURCE_ROOT,
    now: () => new Date('2026-07-21T00:00:00.000Z'),
  });

  assert.equal(
    await fs.readFile(path.join(target, '.boffin', 'profile'), 'utf8'),
    'max\n',
  );
  assert.equal(
    await fs.readFile(path.join(target, '.boffin', 'opencode-manifest.json'), 'utf8'),
    firstManifest,
  );
  assert.equal(await fs.readFile(path.join(target, 'opencode.json'), 'utf8'), firstConfig);

  const config = JSON.parse(firstConfig);
  assert.equal(
    config.instructions.filter((entry) => entry === '.boffin/CONTRACT.md').length,
    1,
  );
});

test('opencode update migrates a 1.0.1 install to the renamed contract', async (t) => {
  const target = await makeSandbox(t);
  await fs.writeFile(
    path.join(target, 'opencode.json'),
    `${JSON.stringify({ instructions: ['first.md', 'last.md'] }, null, 2)}\n`,
  );
  await installOpenCode({
    target,
    sourceRoot: SOURCE_ROOT,
    now: () => new Date('2026-01-01T00:00:00.000Z'),
  });
  const config = JSON.parse(await fs.readFile(path.join(target, 'opencode.json'), 'utf8'));
  config.instructions = ['first.md', '.boffin/CONTRACT.md', 'last.md'];
  await fs.writeFile(path.join(target, 'opencode.json'), `${JSON.stringify(config, null, 2)}\n`);
  await downgradeToLegacyLayout(target);
  await fs.writeFile(path.join(target, '.boffin', 'profile'), 'lite\n');

  await updateOpenCode({ target, sourceRoot: SOURCE_ROOT });

  const manifest = await readOpenCodeManifest(target);
  assert.equal(manifest.version, PACKAGE_VERSION);
  assert.equal(manifest.installedAt, '2026-01-01T00:00:00.000Z');
  assert.deepEqual(manifest.managedFiles, [...OPENCODE_MANAGED_FILES]);
  assert.equal(manifest.boffinAgents, '.boffin/CONTRACT.md');
  assert.deepEqual(manifest.opencodeConfig, {
    path: 'opencode.json',
    created: false,
    instruction: '.boffin/CONTRACT.md',
  });
  for (const file of OPENCODE_MANAGED_FILES) {
    await fs.lstat(path.join(target, ...file.split('/')));
  }
  assert.match(
    await fs.readFile(path.join(target, '.boffin', 'CONTRACT.md'), 'utf8'),
    /Break pass \(optional, this host\)/,
  );
  await assert.rejects(fs.lstat(path.join(target, '.boffin', 'AGENTS.md')), { code: 'ENOENT' });
  assert.equal(await fs.readFile(path.join(target, '.boffin', 'profile'), 'utf8'), 'lite\n');
  const migratedConfig = await fs.readFile(path.join(target, 'opencode.json'), 'utf8');
  assert.deepEqual(
    JSON.parse(migratedConfig).instructions,
    ['first.md', '.boffin/CONTRACT.md', 'last.md'],
  );

  const migratedManifest = await fs.readFile(
    path.join(target, '.boffin', 'opencode-manifest.json'),
    'utf8',
  );
  await updateOpenCode({ target, sourceRoot: SOURCE_ROOT });
  assert.equal(
    await fs.readFile(path.join(target, '.boffin', 'opencode-manifest.json'), 'utf8'),
    migratedManifest,
  );
  assert.equal(await fs.readFile(path.join(target, 'opencode.json'), 'utf8'), migratedConfig);
});

test('migration names the new path when it cannot edit the config', async (t) => {
  const target = await makeSandbox(t);
  const userConfig = '{\n  // hand-maintained\n  "instructions": [".boffin/AGENTS.md"]\n}\n';
  await fs.writeFile(path.join(target, 'opencode.json'), userConfig);
  await installOpenCode({ target, sourceRoot: SOURCE_ROOT });
  await downgradeToLegacyLayout(target);

  const result = await updateOpenCode({ target, sourceRoot: SOURCE_ROOT });

  // The hand-made entry now points at a removed file; the note is the only
  // place the user learns the path that replaces it.
  await assert.rejects(fs.lstat(path.join(target, '.boffin', 'AGENTS.md')), { code: 'ENOENT' });
  await fs.lstat(path.join(target, '.boffin', 'CONTRACT.md'));
  assert.equal(await fs.readFile(path.join(target, 'opencode.json'), 'utf8'), userConfig);
  assert.equal(result.notes.length, 1);
  assert.match(result.notes[0], /^Skipped opencode\.json: parse failed/);
  assert.match(result.notes[0], /Add "\.boffin\/CONTRACT\.md" to its "instructions" array/);
  assert.match(result.notes[0], /replacing "\.boffin\/AGENTS\.md"/);
});

test('opencode manifest records one of the two contract paths', () => {
  const manifest = {
    schemaVersion: 1,
    version: '1.0.1',
    installMethod: 'opencode',
    installedAt: '2026-01-01T00:00:00.000Z',
    managedFiles: ['.opencode/commands/boffin.md'],
    boffinAgents: '.boffin/AGENTS.md',
    profileFile: '.boffin/profile',
    opencodeConfig: {
      path: 'opencode.json',
      created: true,
      instruction: '.boffin/AGENTS.md',
    },
  };

  for (const contractPath of ['.boffin/AGENTS.md', '.boffin/CONTRACT.md']) {
    const accepted = validateOpenCodeManifest({
      ...manifest,
      boffinAgents: contractPath,
      opencodeConfig: { ...manifest.opencodeConfig, instruction: contractPath },
    });
    assert.equal(accepted.boffinAgents, contractPath);
    assert.equal(accepted.opencodeConfig.instruction, contractPath);
  }

  const { boffinAgents, ...withoutContract } = manifest;
  assert.throws(() => validateOpenCodeManifest(withoutContract), /boffinAgents/);
  assert.throws(
    () => validateOpenCodeManifest({ ...manifest, boffinAgents: 'AGENTS.md' }),
    /boffinAgents/,
  );
  assert.throws(
    () => validateOpenCodeManifest({
      ...manifest,
      opencodeConfig: { ...manifest.opencodeConfig, instruction: 'AGENTS.md' },
    }),
    /opencodeConfig\.instruction/,
  );
});

test('a failed migration leaves the 1.0.1 install in place', async (t) => {
  const target = await makeSandbox(t);
  await installOpenCode({ target, sourceRoot: SOURCE_ROOT });
  await downgradeToLegacyLayout(target);
  const legacyContract = await fs.readFile(path.join(target, '.boffin', 'AGENTS.md'), 'utf8');
  const legacyManifest = await fs.readFile(
    path.join(target, '.boffin', 'opencode-manifest.json'),
    'utf8',
  );
  const legacyConfig = await fs.readFile(path.join(target, 'opencode.json'), 'utf8');

  const rename = fs.rename.bind(fs);
  t.mock.method(fs, 'rename', async (from, to) => {
    if (path.basename(to) === 'opencode-manifest.json') {
      throw Object.assign(new Error('injected manifest write failure'), { code: 'EIO' });
    }
    return rename(from, to);
  });
  await assert.rejects(
    updateOpenCode({ target, sourceRoot: SOURCE_ROOT }),
    /injected manifest write failure/,
  );
  t.mock.restoreAll();

  assert.equal(
    await fs.readFile(path.join(target, '.boffin', 'AGENTS.md'), 'utf8'),
    legacyContract,
  );
  await assert.rejects(fs.lstat(path.join(target, '.boffin', 'CONTRACT.md')), { code: 'ENOENT' });
  assert.equal(
    await fs.readFile(path.join(target, '.boffin', 'opencode-manifest.json'), 'utf8'),
    legacyManifest,
  );
  assert.equal(await fs.readFile(path.join(target, 'opencode.json'), 'utf8'), legacyConfig);
  await assert.rejects(fs.lstat(path.join(target, '.opencode', 'agents')), { code: 'ENOENT' });
  await assert.rejects(
    fs.lstat(path.join(target, '.opencode', 'commands', 'boffin-break.md')),
    { code: 'ENOENT' },
  );
});

test('opencode uninstall removes a 1.0.1 install and its instruction entry', async (t) => {
  const target = await makeSandbox(t);
  await fs.writeFile(
    path.join(target, 'opencode.json'),
    `${JSON.stringify({ instructions: ['user.md'] }, null, 2)}\n`,
  );
  await installOpenCode({ target, sourceRoot: SOURCE_ROOT });
  await downgradeToLegacyLayout(target);

  const result = await uninstallOpenCode({ target });

  assert.ok(result.managedFiles.includes('.boffin/AGENTS.md'));
  for (const removed of [
    ['.boffin', 'AGENTS.md'],
    ['.boffin', 'opencode-manifest.json'],
    ['.opencode', 'skills', 'boffin', 'SKILL.md'],
    ['.opencode', 'commands', 'boffin.md'],
  ]) {
    await assert.rejects(fs.lstat(path.join(target, ...removed)), { code: 'ENOENT' });
  }
  const config = JSON.parse(await fs.readFile(path.join(target, 'opencode.json'), 'utf8'));
  assert.deepEqual(config.instructions, ['user.md']);
});

test('an unrecorded .boffin/AGENTS.md survives update and uninstall', async (t) => {
  const target = await makeSandbox(t);
  await installOpenCode({ target, sourceRoot: SOURCE_ROOT });
  const stray = path.join(target, '.boffin', 'AGENTS.md');
  await fs.writeFile(stray, 'not written by boffinit\n');

  await updateOpenCode({ target, sourceRoot: SOURCE_ROOT });
  assert.equal(await fs.readFile(stray, 'utf8'), 'not written by boffinit\n');

  const result = await uninstallOpenCode({ target });
  assert.ok(!result.managedFiles.includes('.boffin/AGENTS.md'));
  assert.equal(await fs.readFile(stray, 'utf8'), 'not written by boffinit\n');
  await assert.rejects(fs.lstat(path.join(target, '.boffin', 'CONTRACT.md')), { code: 'ENOENT' });
});

test('opencode.jsonc-only project skips config and still installs host files', async (t) => {
  const target = await makeSandbox(t);
  await fs.writeFile(path.join(target, 'opencode.jsonc'), '{\n  // comment\n}\n');

  const result = await installOpenCode({
    target,
    sourceRoot: SOURCE_ROOT,
    now: () => new Date('2026-07-20T12:00:00.000Z'),
  });

  assert.deepEqual(result.notes, [JSONC_SKIP_NOTE]);
  assert.match(JSONC_SKIP_NOTE, /"\.boffin\/CONTRACT\.md"/);
  await assert.rejects(fs.lstat(path.join(target, 'opencode.json')), { code: 'ENOENT' });
  await fs.lstat(path.join(target, '.opencode', 'skills', 'boffin', 'SKILL.md'));
  await fs.lstat(path.join(target, '.boffin', 'packs', 'universal', 'pack.urf.md'));
  const manifest = await readOpenCodeManifest(target);
  assert.equal(manifest.opencodeConfig, null);
});

test('non-array instructions skips config step and still installs', async (t) => {
  const target = await makeSandbox(t);
  await fs.writeFile(
    path.join(target, 'opencode.json'),
    `${JSON.stringify({ instructions: 'already-a-string' }, null, 2)}\n`,
  );

  const result = await installOpenCode({
    target,
    sourceRoot: SOURCE_ROOT,
    now: () => new Date('2026-07-20T12:00:00.000Z'),
  });

  assert.equal(result.notes.length, 1);
  assert.match(result.notes[0], /"instructions" must be an array/);
  assert.match(result.notes[0], /Add "\.boffin\/CONTRACT\.md"/);
  assert.equal(
    await fs.readFile(path.join(target, 'opencode.json'), 'utf8'),
    `${JSON.stringify({ instructions: 'already-a-string' }, null, 2)}\n`,
  );
  await fs.lstat(path.join(target, '.opencode', 'commands', 'boffin.md'));
});

test('opencode uninstall reverses instruction entry and leaves foreign files', async (t) => {
  const target = await makeSandbox(t);
  await fs.writeFile(
    path.join(target, 'opencode.json'),
    `${JSON.stringify({
      $schema: 'https://opencode.ai/config.json',
      model: 'keep-me',
      instructions: ['user.md'],
    }, null, 2)}\n`,
  );
  await installOpenCode({
    target,
    sourceRoot: SOURCE_ROOT,
    now: () => new Date('2026-07-20T12:00:00.000Z'),
  });
  await fs.writeFile(path.join(target, '.opencode', 'commands', 'custom.md'), 'keep');
  await fs.writeFile(path.join(target, '.opencode', 'agents', 'custom.md'), 'keep');

  const result = await uninstallOpenCode({ target });
  assert.equal(result.changed, true);

  await assert.rejects(
    fs.lstat(path.join(target, '.boffin', 'opencode-manifest.json')),
    { code: 'ENOENT' },
  );
  await assert.rejects(
    fs.lstat(path.join(target, '.opencode', 'skills', 'boffin', 'SKILL.md')),
    { code: 'ENOENT' },
  );
  await assert.rejects(
    fs.lstat(path.join(target, '.opencode', 'agents', 'boffin-breaker.md')),
    { code: 'ENOENT' },
  );
  await assert.rejects(
    fs.lstat(path.join(target, '.opencode', 'commands', 'boffin-break.md')),
    { code: 'ENOENT' },
  );
  await assert.rejects(fs.lstat(path.join(target, '.boffin', 'CONTRACT.md')), { code: 'ENOENT' });
  await assert.rejects(fs.lstat(path.join(target, '.boffin', 'profile')), { code: 'ENOENT' });
  await assert.rejects(fs.lstat(path.join(target, '.boffin')), { code: 'ENOENT' });

  assert.equal(
    await fs.readFile(path.join(target, '.opencode', 'commands', 'custom.md'), 'utf8'),
    'keep',
  );
  assert.equal(
    await fs.readFile(path.join(target, '.opencode', 'agents', 'custom.md'), 'utf8'),
    'keep',
  );
  const config = JSON.parse(await fs.readFile(path.join(target, 'opencode.json'), 'utf8'));
  assert.equal(config.model, 'keep-me');
  assert.deepEqual(config.instructions, ['user.md']);
});

test('uninstall retries a directory that Windows still reports as non-empty', async (t) => {
  const target = await makeSandbox(t);
  await installOpenCode({ target, sourceRoot: SOURCE_ROOT });
  const boffin = path.join(target, '.boffin');

  // Reproduces the Windows quirk on any platform: rmdir refuses once after the
  // last entry was deleted, and the listing still shows that entry although it
  // no longer exists.
  const rmdir = fs.rmdir.bind(fs);
  const readdir = fs.readdir.bind(fs);
  let refusals = 0;
  t.mock.method(fs, 'rmdir', async (directory, ...rest) => {
    if (directory === boffin && refusals === 0) {
      refusals += 1;
      throw Object.assign(new Error('directory not empty'), { code: 'ENOTEMPTY' });
    }
    return rmdir(directory, ...rest);
  });
  t.mock.method(fs, 'readdir', async (directory, ...rest) => (
    directory === boffin && rest.length === 0
      ? ['deleted-a-moment-ago.tmp']
      : readdir(directory, ...rest)
  ));

  await uninstallOpenCode({ target });
  t.mock.restoreAll();

  assert.equal(refusals, 1);
  await assert.rejects(fs.lstat(boffin), { code: 'ENOENT' });
});

test('cursor then opencode coexist; cursor uninstall keeps shared packs', async (t) => {
  const target = await makeSandbox(t);
  await install({
    target,
    sourceRoot: SOURCE_ROOT,
    now: () => new Date('2026-07-20T10:00:00.000Z'),
  });
  const cursorManifestBefore = await fs.readFile(
    path.join(target, '.boffin', 'install-manifest.json'),
    'utf8',
  );

  await installOpenCode({
    target,
    sourceRoot: SOURCE_ROOT,
    now: () => new Date('2026-07-20T11:00:00.000Z'),
  });

  assert.equal(
    await fs.readFile(path.join(target, '.boffin', 'install-manifest.json'), 'utf8'),
    cursorManifestBefore,
  );
  assert.equal((await readManifest(target)).installMethod, 'cursor');
  assert.equal((await readOpenCodeManifest(target)).installMethod, 'opencode');

  await uninstall({ target });

  await assert.rejects(
    fs.lstat(path.join(target, '.boffin', 'install-manifest.json')),
    { code: 'ENOENT' },
  );
  await assert.rejects(
    fs.lstat(path.join(target, '.cursor', 'rules', 'boffin-pack-routing.mdc')),
    { code: 'ENOENT' },
  );
  assert.equal(
    await fs.readFile(path.join(target, '.boffin', 'VERSION'), 'utf8'),
    `${PACKAGE_VERSION}\n`,
  );
  await fs.lstat(path.join(target, '.boffin', 'packs', 'universal', 'pack.urf.md'));
  await fs.lstat(path.join(target, '.boffin', 'opencode-manifest.json'));

  await uninstallOpenCode({ target });
  await assert.rejects(fs.lstat(path.join(target, '.boffin')), { code: 'ENOENT' });
  await assert.rejects(fs.lstat(path.join(target, '.opencode')), { code: 'ENOENT' });
});

test('opencode then cursor: opencode uninstall keeps shared packs', async (t) => {
  const target = await makeSandbox(t);
  await installOpenCode({
    target,
    sourceRoot: SOURCE_ROOT,
    now: () => new Date('2026-07-20T10:00:00.000Z'),
  });
  await install({
    target,
    sourceRoot: SOURCE_ROOT,
    now: () => new Date('2026-07-20T11:00:00.000Z'),
  });

  await uninstallOpenCode({ target });

  await assert.rejects(
    fs.lstat(path.join(target, '.boffin', 'opencode-manifest.json')),
    { code: 'ENOENT' },
  );
  assert.equal(
    await fs.readFile(path.join(target, '.boffin', 'VERSION'), 'utf8'),
    `${PACKAGE_VERSION}\n`,
  );
  await fs.lstat(path.join(target, '.cursor', 'rules', 'boffin-pack-routing.mdc'));
  assert.equal((await readManifest(target)).installMethod, 'cursor');

  await uninstall({ target });
  await assert.rejects(fs.lstat(path.join(target, '.boffin')), { code: 'ENOENT' });
});

test('a corrupt opencode manifest still lets cursor uninstall keep shared packs', async (t) => {
  const target = await makeSandbox(t);
  await install({ target, sourceRoot: SOURCE_ROOT });
  await installOpenCode({ target, sourceRoot: SOURCE_ROOT });
  await fs.writeFile(
    path.join(target, '.boffin', 'opencode-manifest.json'),
    'not valid json',
  );

  const result = await uninstall({ target });
  assert.equal(result.changed, true);

  await assert.rejects(
    fs.lstat(path.join(target, '.cursor', 'rules', 'boffin-pack-routing.mdc')),
    { code: 'ENOENT' },
  );
  await fs.lstat(path.join(target, '.boffin', 'packs', 'universal', 'pack.urf.md'));
  assert.equal(
    await fs.readFile(path.join(target, '.boffin', 'VERSION'), 'utf8'),
    `${PACKAGE_VERSION}\n`,
  );
});

test('a corrupt cursor manifest still lets opencode uninstall keep shared packs', async (t) => {
  const target = await makeSandbox(t);
  await installOpenCode({ target, sourceRoot: SOURCE_ROOT });
  await install({ target, sourceRoot: SOURCE_ROOT });
  await fs.writeFile(
    path.join(target, '.boffin', 'install-manifest.json'),
    'not valid json',
  );

  const result = await uninstallOpenCode({ target });
  assert.equal(result.changed, true);

  await assert.rejects(
    fs.lstat(path.join(target, '.opencode', 'skills', 'boffin', 'SKILL.md')),
    { code: 'ENOENT' },
  );
  await fs.lstat(path.join(target, '.boffin', 'packs', 'universal', 'pack.urf.md'));
  assert.equal(
    await fs.readFile(path.join(target, '.boffin', 'VERSION'), 'utf8'),
    `${PACKAGE_VERSION}\n`,
  );
});

test('opencode dry-run on clean target does not claim uninstall success', async (t) => {
  const target = await makeSandbox(t);

  const result = await uninstallOpenCode({ dryRun: true, target });
  assert.equal(result.changed, false);
  assert.deepEqual(result.managedFiles, []);

  const { stdout } = await execFileAsync(
    process.execPath,
    [CLI, 'opencode', 'uninstall', '--dry-run', '--target', target],
    { cwd: target },
  );
  assert.match(stdout, /No boffinit installation found/);
});

test('CLI installs opencode and documents both hosts', async (t) => {
  const target = await makeSandbox(t, 'boffinit oc-cli ');
  const { stdout, stderr } = await execFileAsync(
    process.execPath,
    [CLI, 'opencode', '--target', target],
    { cwd: path.dirname(target) },
  );

  assert.equal(stderr, '');
  assert.ok(stdout.includes(`Installed boffinit ${PACKAGE_VERSION}`), stdout);
  await fs.lstat(path.join(target, '.opencode', 'skills', 'boffin', 'SKILL.md'));

  const help = await execFileAsync(process.execPath, [CLI, '--help']);
  assert.match(help.stdout, /cursor\|opencode/);

  await assert.rejects(
    execFileAsync(process.execPath, [CLI, 'gemini']),
    (error) => {
      assert.equal(error.code, 1);
      assert.match(error.stderr, /cursor.*opencode|opencode.*cursor/i);
      return true;
    },
  );
});
