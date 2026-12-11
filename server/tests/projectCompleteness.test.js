import test from 'node:test';
import assert from 'node:assert/strict';
import { findProjectCompletenessIssues, validateProjectFiles } from '../projectBuilder.js';

const f = (path, content) => ({ path, content });

test('relative imports must point at files that exist', () => {
  const issues = findProjectCompletenessIssues([
    f('src/app.js', "import { a } from './util.js';\nimport b from './missing';\nconst c = require('../lib/x');\n"),
    f('src/util.js', 'export const a = 1;'),
    f('lib/x/index.js', 'module.exports = {};'),
  ]);
  assert.deepEqual(issues, ['src/app.js imports ./missing, but no such file exists in the project']);
});

test('imports resolve extensionless files, index files, and ignore packages and comments', () => {
  const issues = findProjectCompletenessIssues([
    f('src/app.ts', "import x from './x';\nimport y from './pkg';\nimport z from 'react';\n// import q from './nope';\n"),
    f('src/x.ts', 'export default 1;'),
    f('src/pkg/index.ts', 'export default 2;'),
  ]);
  assert.deepEqual(issues, []);
});

test('empty files and elided code are reported', () => {
  const issues = findProjectCompletenessIssues([
    f('a.js', '  \n'),
    f('b.js', 'function run() {\n  // ... rest of the code\n}\n'),
    f('c.py', 'def go():\n    pass  # existing code unchanged\n'),
    f('d.test.js', '// rest of the code is in the other suite\nassert.ok(1);'),
  ]);
  assert.ok(issues.includes('a.js is empty'));
  assert.ok(issues.some(i => i.startsWith('b.js elides code')));
  assert.ok(issues.some(i => i.startsWith('c.py elides code')));
  assert.ok(!issues.some(i => i.startsWith('d.test.js')));
});

test('oversized single files are reported', () => {
  const issues = findProjectCompletenessIssues([f('big.js', 'x'.repeat(120001))]);
  assert.equal(issues.length, 1);
  assert.match(issues[0], /big\.js is over 120000 characters/);
});

test('validateProjectFiles rejects a project with a missing import and passes the fixed one', async () => {
  const base = [
    f('README.md', '# Demo\n\nInstall with npm install and run with npm start. Tests run with npm test; see usage below.'),
    f('package.json', JSON.stringify({ name: 'demo', scripts: { test: 'node --test' }, main: 'index.js' })),
    f('test/index.test.js', "import assert from 'node:assert/strict';\nimport test from 'node:test';\nimport { add } from '../lib.js';\ntest('adds', () => { assert.equal(add(1, 2), 3); });\n"),
  ];
  const broken = await validateProjectFiles([...base, f('index.js', "import { add } from './lib.js';\nconsole.log(add(1, 2));\n")]);
  assert.equal(broken.ok, false);
  assert.ok(broken.issues.some(i => /imports \.\.\/lib\.js, but no such file exists/.test(i)));
  const fixed = await validateProjectFiles([...base, f('index.js', "import { add } from './lib.js';\nconsole.log(add(1, 2));\n"), f('lib.js', 'export const add = (a, b) => a + b;\n')]);
  assert.equal(fixed.ok, true, JSON.stringify(fixed.issues));
});
