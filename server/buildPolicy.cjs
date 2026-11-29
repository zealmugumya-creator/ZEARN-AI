/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

const { createHash } = require('node:crypto');

function shouldCopyServerPage(serverBytes, clientBytes, identical = false) {
  if (!Number.isFinite(serverBytes) || !Number.isFinite(clientBytes)) return false;
  if (clientBytes <= 0) return true;
  return identical === true;
}

function createBuildId(entries) {
  const hash = createHash('sha256');
  for (const [name, content] of [...entries].sort(([a], [b]) => a.localeCompare(b))) {
    hash.update(name);
    hash.update('\0');
    hash.update(content);
    hash.update('\0');
  }
  return hash.digest('hex').slice(0, 12);
}

module.exports = { shouldCopyServerPage, createBuildId };
