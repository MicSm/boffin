'use strict';

const fs = require('node:fs');
const fsp = require('node:fs/promises');

const RM_OPTS = { recursive: true, force: true, maxRetries: 15, retryDelay: 100 };

/**
 * Best-effort recursive temp cleanup. Windows often keeps directory handles
 * briefly after antivirus / indexer scans; failing teardown must not fail green tests.
 */
function rmTempSync(target) {
  try {
    fs.rmSync(target, RM_OPTS);
  } catch {
    // leave for OS temp scrubbing
  }
}

async function rmTemp(target) {
  try {
    await fsp.rm(target, RM_OPTS);
  } catch {
    // leave for OS temp scrubbing
  }
}

module.exports = { rmTemp, rmTempSync };
