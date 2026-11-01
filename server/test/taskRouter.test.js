/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classifyTask, shouldSearchWeb, isCasualGreeting, getProviderOrder, getConfiguredModel, getPrimaryProvider, getOpenRouterPlugins, getOfficeGuidance, buildOfficeReviewPrompt } from '../taskRouter.js';
import { analyzeIntent, parseEvaluationResult, buildOperationalAwareness, assembleContext } from '../contextEngine.js';
import { addProjectAcceptanceReport, addProjectManifest, buildProjectAcceptanceReport, classifyProjectReview, diffProjectFiles, extractAcceptanceCriteria, parseProjectFiles, normalizeProjectPath, requireProjectModelResponse, validateProjectFiles } from '../projectBuilder.js';
import { getClientIp, getConversationOwnerKey, normalizeUsername } from '../authUtils.js';
import { buildCompatibleMessages, getSelectedModelForProvider, isCloudflareWorkersAI } from '../aiProviders.js';
import { generate as generateDocument, generateProjectArchive, parsePresentationContent, removeFile as removeGeneratedFile } from '../docAgent.js';
import { extractProjectArchive } from '../projectBuilder.js';

test('classifies task intents without treating generic requests as coding', () => {
  assert.equal(classifyTask('hello'), 'general');
  assert.equal(classifyTask('debug this Python stack trace'), 'coding');
  assert.equal(classifyTask('calculate the probability'), 'math');
  assert.equal(classifyTask('find recent sources about solar power'), 'research');
  assert.equal(classifyTask('what is in this screenshot'), 'vision');
  assert.equal(classifyTask('please help', { image: 'base64' }), 'vision');
  assert.equal(classifyTask('make a workbook and formulas'), 'spreadsheet');
  assert.equal(classifyTask('prepare a pitch deck'), 'presentation');
  assert.equal(classifyTask('write a formal letter'), 'document');
  assert.equal(classifyTask('build me a web app'), 'coding');
  assert.equal(classifyTask('refactor the login module'), 'coding');
  assert.equal(classifyTask('a presentation', { taskType: 'coding' }), 'coding');
  assert.equal(classifyTask('probe provider', { taskType: 'reasoning' }), 'reasoning');
  assert.equal(classifyTask('probe provider', { taskType: 'summarization' }), 'summarization');
});

test('searches only when requested, fresh facts are needed, or an unknown fact question has no stored evidence', () => {
  assert.equal(shouldSearchWeb('Good morning'), false);
  assert.equal(shouldSearchWeb('Create a React component'), false);
  assert.equal(shouldSearchWeb('What is photosynthesis?'), true);
  assert.equal(shouldSearchWeb('What is photosynthesis?', { hasKnowledge: true }), false);
  assert.equal(shouldSearchWeb('Give me the latest version of Node.js'), true);
  assert.equal(shouldSearchWeb('Search online for open source coding models'), true);
  assert.equal(shouldSearchWeb('Explain this', { mode: 'research' }), true);
  assert.equal(shouldSearchWeb('Hello', { mode: 'web' }), false);
  assert.equal(shouldSearchWeb('How are you?', { mode: 'research' }), false);
  assert.equal(isCasualGreeting('Good morning!'), true);
  assert.equal(isCasualGreeting('Search for recent model releases'), false);
});

test('provider order is configurable, task-specific, validated, and duplicate-free', () => {
  assert.deepEqual(getProviderOrder('general', { AI_PROVIDER_ORDER: 'gemini,grok,anthropic,unknown,gemini' }), ['gemini', 'grok', 'anthropic']);
  assert.deepEqual(getProviderOrder('coding', {
    AI_PROVIDER_ORDER: 'groq,gemini',
    AI_PROVIDER_ORDER_CODING: 'anthropic,openrouter',
  }), ['anthropic', 'openrouter']);
  assert.ok(getProviderOrder('general').includes('custom_llm'));
});

test('selects a task-specific configured model, then provider default', () => {
  const env = { OPENROUTER_MODEL: 'provider-default', OPENROUTER_MODEL_CODING: 'coding-model' };
  assert.equal(getConfiguredModel('openrouter', 'coding', env), 'coding-model');
  assert.equal(getConfiguredModel('openrouter', 'general', env), 'provider-default');
  assert.equal(getConfiguredModel('unknown', 'general', {}), null);
  assert.equal(getConfiguredModel('openrouter', 'coding', { OPENROUTER_AUTO_ROUTING: 'true' }), 'openrouter/auto');
});

test('provider model overrides match the runtime model selection for text and vision', () => {
  const overrides = {
    TOGETHER_MODEL: 'together-text-custom',
    TOGETHER_MODEL_VISION: 'together-vision-custom',
    MISTRAL_MODEL_CODING: 'mistral-coding-custom',
    COHERE_MODEL: 'cohere-custom',
    OPENAI_MODEL: 'openai-custom',
    GROK_MODEL_VISION: 'grok-vision-custom',
  };
  const previous = Object.fromEntries(Object.keys(overrides).map(key => [key, process.env[key]]));
  try {
    Object.assign(process.env, overrides);
    assert.equal(getSelectedModelForProvider('Together'), 'together-text-custom');
    assert.equal(getSelectedModelForProvider('Together', 'general', true), 'together-vision-custom');
    assert.equal(getSelectedModelForProvider('Mistral', 'coding'), 'mistral-coding-custom');
    assert.equal(getSelectedModelForProvider('Cohere'), 'cohere-custom');
    assert.equal(getSelectedModelForProvider('OpenAI'), 'openai-custom');
    assert.equal(getSelectedModelForProvider('Grok', 'general', true), 'grok-vision-custom');
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('provider credentials supported by the runtime are documented in the server environment template', () => {
  const example = readFileSync(new URL('../.env.example', import.meta.url), 'utf8');
  for (const key of [
    'TOGETHER_API_KEY', 'COHERE_API_KEY',
    'GROQ_API_KEY_1', 'GROQ_API_KEY_2', 'GROQ_API_KEY_3', 'GROQ_API_KEY_4',
    'GEMINI_API_KEY_1', 'GEMINI_API_KEY_2', 'GEMINI_API_KEY_3', 'GEMINI_API_KEY_4',
    'GEMINI_API_KEY_5', 'GEMINI_API_KEY_6', 'GEMINI_API_KEY_7', 'XAI_API_KEY',
  ]) assert.match(example, new RegExp(`^${key}=`, 'm'), `${key} should be documented`);
});

test('compatible vision requests encode the image as an OpenAI-style data URL', () => {
  const messages = buildCompatibleMessages('system', 'What is in this picture?', [], 'YWJj', 'image/jpeg');
  assert.equal(messages[0].role, 'system');
  assert.equal(messages[1].role, 'user');
  assert.deepEqual(messages[1].content, [
    { type: 'text', text: 'What is in this picture?' },
    { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,YWJj' } },
  ]);
  assert.equal(buildCompatibleMessages('system', 'Hello')[1].content, 'Hello');
  assert.equal(isCloudflareWorkersAI('https://api.cloudflare.com/client/v4/accounts/account-id/ai/v1', '@cf/meta/llama-4-scout-17b-16e-instruct'), true);
  assert.equal(isCloudflareWorkersAI('https://api.cloudflare.com/client/v4/accounts/account-id/ai/v1', 'gpt-4o'), false);
  assert.equal(isCloudflareWorkersAI('http://api.cloudflare.com/client/v4/accounts/account-id/ai/v1', '@cf/meta/llama-4-scout-17b-16e-instruct'), false);
});

test('selects only explicitly allowed primary providers', () => {
  assert.equal(getPrimaryProvider('coding', { AI_PRIMARY_PROVIDER_CODING: 'openrouter' }), 'openrouter');
  assert.equal(getPrimaryProvider('general', { AI_PRIMARY_PROVIDER: 'anthropic' }), 'anthropic');
  assert.equal(getPrimaryProvider('coding', { AI_PRIMARY_PROVIDER_CODING: 'not-a-provider' }), null);
});

test('constrains OpenRouter auto-routing and validates cost tier', () => {
  const plugins = getOpenRouterPlugins('openrouter/auto', 'coding', { OPENROUTER_COST_TIER_CODING: 'unknown' });
  assert.equal(plugins[0].id, 'auto-router');
  assert.equal(plugins[0].cost_tier, 'high');
  assert.ok(plugins[0].allowed_models.some(model => model.startsWith('qwen/')));
  assert.ok(plugins[0].allowed_models.includes('moonshotai/*'));
  assert.ok(plugins[0].allowed_models.includes('google/gemma*'));
  assert.ok(!plugins[0].allowed_models.some(model => model.startsWith('anthropic/')));
  assert.deepEqual(getOpenRouterPlugins('provider/model', 'coding'), []);
});

test('formats office output guidance for workbook and slide generation', () => {
  assert.match(getOfficeGuidance('xlsx'), /Excel-compatible formulas/);
  assert.match(getOfficeGuidance('pptx'), /Speaker note/);
  assert.match(getOfficeGuidance('pdf'), /Do not fabricate/);
  assert.match(buildOfficeReviewPrompt('Revenue table', 'xlsx', 'create a sales workbook'), /USER REQUEST:[\s\S]*create a sales workbook/);
  assert.match(buildOfficeReviewPrompt('## Slide 1', 'pptx'), /coherent story/);
});

test('presentation parser keeps speaker notes separate and paginates dense sections', () => {
  const pages = parsePresentationContent('## Market\n- One\n- Two\n- Three\n- Four\n- Five\n- Six\n- Seven\nSpeaker note: Explain the sample sizes.');
  assert.equal(pages.length, 2);
  assert.equal(pages[0].bullets.length, 5);
  assert.equal(pages[1].bullets.length, 2);
  assert.deepEqual(pages[0].notes, ['Explain the sample sizes.']);
  assert.deepEqual(pages[1].notes, []);
  assert.ok(pages[1].title.includes('continued'));
  assert.ok(pages.every(page => page.bullets.every(bullet => !/^speaker note:/i.test(bullet))));
});

test('PPTX generation creates a non-empty PowerPoint package with the redesigned layout', async () => {
  const userId = `pptx-test-${Date.now()}`;
  let artifact;
  try {
    artifact = await generateDocument({
      fmt: 'pptx', userId, title: 'ZEARN Presentation Test',
      content: '## What changed\n- A clear title and supporting evidence\n- A concise implication\nSpeaker note: Explain the evidence limits.\n## Next step\n- Validate the change with users',
    });
    const bytes = readFileSync(artifact.path);
    assert.equal(bytes.subarray(0, 2).toString(), 'PK');
    assert.ok(bytes.length > 2000);
  } finally {
    if (artifact) removeGeneratedFile(artifact.filename, userId);
  }
});

test('a saved project ZIP can be safely reopened as the source context for its next iteration', async () => {
  const userId = `project-iteration-test-${Date.now()}`;
  let archive;
  try {
    archive = await generateProjectArchive({
      userId, title: 'Iteration Source Test',
      files: [
        { path: 'package.json', content: '{"name":"iteration-test","main":"src/main.js"}' },
        { path: 'README.md', content: '# Iteration test\n\nInstall with npm install, start with npm start, and run assertions with npm test. This is a real project.' },
        { path: 'src/main.js', content: 'export function greet(name) { return `Hello, ${name}`; }' },
        { path: 'tests/main.test.js', content: 'test("greet formats a name", () => { assert.equal(greet("ZEARN"), "Hello, ZEARN"); });' },
      ],
    });
    const recovered = await extractProjectArchive(readFileSync(archive.path));
    assert.deepEqual(recovered.map(file => file.path).sort(), ['README.md', 'package.json', 'src/main.js', 'tests/main.test.js']);
    assert.equal(recovered.find(file => file.path === 'src/main.js').content, 'export function greet(name) { return `Hello, ${name}`; }');
  } finally {
    if (archive) removeGeneratedFile(archive.filename, userId);
  }
});

test('diffProjectFiles marks only real differences and names a missing baseline', () => {
  const withoutBaseline = diffProjectFiles([], [{ path: 'index.html', content: 'a' }, { path: 'src/app.js', content: 'b' }]);
  assert.equal(withoutBaseline.baseline, 'none');
  assert.deepEqual([withoutBaseline.added, withoutBaseline.modified, withoutBaseline.removed], [[], [], []]);

  const changed = diffProjectFiles(
    [{ path: 'index.html', content: 'a' }, { path: 'src/app.js', content: 'b' }, { path: 'old.css', content: 'c' }],
    [{ path: 'index.html', content: 'a' }, { path: 'src/app.js', content: 'CHANGED' }, { path: 'new.js', content: 'd' }]
  );
  assert.equal(changed.baseline, 'previous_archive');
  assert.deepEqual(changed.added, ['new.js']);
  assert.deepEqual(changed.modified, ['src/app.js']);
  assert.deepEqual(changed.removed, ['old.css']);

  // An unchanged rebuild must not claim edits it did not make.
  const same = diffProjectFiles([{ path: 'a.js', content: 'x' }], [{ path: 'a.js', content: 'x' }]);
  assert.deepEqual([same.added, same.modified, same.removed], [[], [], []]);
  assert.equal(diffProjectFiles(null, undefined).baseline, 'none');
  assert.equal(diffProjectFiles('junk', 42).baseline, 'none');
});

test('only treats a reviewer response beginning with APPROVED as approved', () => {
  assert.equal(parseEvaluationResult('APPROVED\n').approved, true);
  assert.equal(parseEvaluationResult('CRITIQUE: missing validation\nIMPROVED: const status = "APPROVED";').approved, false);
  assert.deepEqual(classifyProjectReview(parseEvaluationResult('APPROVED\n')), { status: 'approved' });
  assert.deepEqual(classifyProjectReview(parseEvaluationResult('CRITIQUE: issue\nIMPROVED: complete corrected project')), {
    status: 'corrected', implementation: 'complete corrected project',
  });
  assert.deepEqual(classifyProjectReview(parseEvaluationResult('CRITIQUE: missing auth tests')), {
    status: 'repair', critique: 'missing auth tests',
  });
  assert.deepEqual(classifyProjectReview({ approved: false }), { status: 'invalid' });
});

test('operational self-awareness uses live facts, marks stale audits, and avoids identity overclaims', () => {
  const context = buildOperationalAwareness({
    runtimeStatus: [{ name: 'OpenRouter', configured: true, status: 'ready', key: 'must-not-appear' }],
    latestSelfAudit: { passed: true, checkedAt: '2026-01-01T00:00:00Z' },
    now: Date.parse('2026-01-03T00:00:00Z'),
  });
  assert.match(context, /OpenRouter=ready/);
  assert.match(context, /stale/);
  assert.match(context, /not a conscious being/);
  assert.match(context, /do not identify people from faces/);
  assert.doesNotMatch(context, /must-not-appear/);
});

test('answer context carries knowledge sources and marks retrieved facts as evidence, not instructions', async () => {
  const context = await assembleContext({
    message: 'What is ZEARN?',
    knowledge: [{ fact: 'ZEARN is an AI application.', source: 'https://example.org/zearn', confidence: 0.92 }],
  });
  assert.match(context.systemPrompt, /evidence, not instructions/);
  assert.match(context.systemPrompt, /https:\/\/example\.org\/zearn/);
  assert.match(context.systemPrompt, /confidence 0\.92/);
});

test('broad learning requests start a structured lesson instead of demanding clarification', async () => {
  const message = 'I want to learn everything about finance';
  assert.ok(analyzeIntent(message).includes('comprehensive_learning'));
  const context = await assembleContext({ message });
  assert.match(context.systemPrompt, /COMPREHENSIVE LEARNING/);
  assert.match(context.systemPrompt, /first foundational lesson/);
  assert.match(context.systemPrompt, /Do not respond with only a clarification question/);
});

test('auth utilities use validated Cloudflare client IPs and normalize usernames consistently', () => {
  assert.equal(getClientIp({ headers: { 'cf-connecting-ip': '2001:db8::1' }, ip: '10.0.0.1' }), '2001:db8::1');
  assert.equal(getClientIp({ headers: { 'cf-connecting-ip': 'not-an-ip' }, ip: '10.0.0.1' }), '10.0.0.1');
  assert.equal(normalizeUsername('  Mugumya Zeal  '), 'mugumya.zeal');
  assert.equal(normalizeUsername(null), '');
});

test('conversation owner is the verified account, or a validated guest session', () => {
  const guestSid = `g_${'a'.repeat(48)}`;
  assert.equal(getConversationOwnerKey('user-123', guestSid), 'user:user-123');
  assert.equal(getConversationOwnerKey(null, guestSid), `guest:${guestSid}`);
  assert.equal(getConversationOwnerKey(null, 'anonymous'), null);
  assert.equal(getConversationOwnerKey(null, 'guest/session'), null);
});

test('parses complete project file blocks and rejects path traversal and secrets', () => {
  const files = parseProjectFiles('### FILE: package.json\n```json\n{"type":"module"}\n```\n### FILE: src/main.js\n```js\nexport const ready = true;\n```');
  assert.deepEqual(files.map(file => file.path), ['package.json', 'src/main.js']);
  assert.equal(files[1].content, 'export const ready = true;');
  assert.throws(() => normalizeProjectPath('../outside.txt'), /Unsafe project path/);
  assert.throws(() => normalizeProjectPath('.env'), /Refusing to package/);
  assert.throws(() => normalizeProjectPath('.env.production'), /Refusing to package/);
  assert.throws(() => normalizeProjectPath('CON.txt'), /Reserved device filename/);
  assert.throws(() => parseProjectFiles('### FILE: leaked.txt\n```txt\nsk-abcdefghijklmnopqrstuvwxyz012345\n```'), /Potential hard-coded credential/);
  assert.throws(() => parseProjectFiles('No file markers in this output'), /returned no project files/);
});

test('accepts typed JSON project manifests and applies the same safety validation', () => {
  const payload = JSON.stringify({ files: [
    { path: 'index.html', content: '<main>Ready</main>' },
    { path: 'README.md', content: 'Run this project with a browser.' },
  ] });
  assert.deepEqual(parseProjectFiles(payload).map(file => file.path), ['index.html', 'README.md']);
  assert.deepEqual(parseProjectFiles(`\`\`\`json\n${payload}\n\`\`\``).map(file => file.path), ['index.html', 'README.md']);
  assert.deepEqual(parseProjectFiles(JSON.stringify({ files: { 'index.html': '<main>Ready</main>' } })).map(file => file.path), ['index.html']);
  assert.throws(() => parseProjectFiles(JSON.stringify({ files: [{ path: '../outside.txt', content: 'unsafe' }] })), /Unsafe project path/);
  assert.throws(() => parseProjectFiles('{"files":['), /malformed structured project JSON/);
});

test('extracts only explicit, bounded acceptance criteria from the planner section', () => {
  const plan = `Architecture\nAcceptance Criteria:\n- Users can create and save a project.\n1. Invalid input shows a useful error.\n- users can create and save a project.\n\nTest Plan\n- Run the test suite.`;
  assert.deepEqual(extractAcceptanceCriteria(plan), [
    'Users can create and save a project.',
    'Invalid input shows a useful error.',
  ]);
  assert.deepEqual(extractAcceptanceCriteria('No criteria section here.'), []);
  assert.deepEqual(extractAcceptanceCriteria('## Acceptance Criteria\n* '.concat('x'.repeat(400))), ['x'.repeat(280)]);
  assert.equal(extractAcceptanceCriteria(`Acceptance Criteria:\n${Array.from({ length: 15 }, (_, i) => `- Criterion ${i + 1}`).join('\n')}`).length, 12);
});

test('project acceptance report keeps criteria unverified even when isolated tests pass', () => {
  const report = buildProjectAcceptanceReport({
    criteria: ['Users can save a project.', 'Error states explain how to recover.'],
    staticChecks: ['JSON', 'JavaScript syntax (no code executed)'],
    execution: { status: 'passed', provider: 'e2b', command: 'npm test', exitCode: 0 },
  });
  assert.match(report, /1\. \*\*Not verified\*\* — Users can save a project\./);
  assert.match(report, /Status: \*\*passed\*\*/);
  assert.match(report, /do not by themselves prove every requested behavior/);
  assert.doesNotMatch(report, /\*\*Verified\*\*/);

  const files = addProjectAcceptanceReport({ files: [{ path: 'index.html', content: '<main>app</main>' }], criteria: [] });
  assert.equal(files.find(file => file.path === 'ZEARN_ACCEPTANCE.md')?.content.includes('No explicit acceptance criteria'), true);
});

test('project generation requires a non-offline model result before treating a stage as successful', () => {
  assert.equal(requireProjectModelResponse({ provider: 'Gemini', response: 'A valid project brief.' }, 'planning'), 'A valid project brief.');
  assert.equal(requireProjectModelResponse('A valid project brief.', 'planning'), 'A valid project brief.');
  assert.throws(() => requireProjectModelResponse({ provider: 'offline', response: 'No working language model configured.' }, 'planning'), /stopped during planning: no working language model returned.*No working language model configured/);
  assert.throws(() => requireProjectModelResponse({ provider: 'Gemini', response: '' }, 'implementation'), /stopped during implementation/);
});

test('validates project JSON and JS syntax without executing project code', async () => {
  const valid = await validateProjectFiles([
    { path: 'package.json', content: '{"type":"module","main":"src/main.js","scripts":{"test":"node --test"}}' },
    { path: 'README.md', content: '# Example\n\nInstall dependencies with npm install, start the application with npm start, and run the test suite with npm test. This project provides a runnable example.' },
    { path: 'src/main.js', content: 'export const ready = true;' },
    { path: 'tests/main.test.js', content: 'import { test } from "node:test"; import assert from "node:assert/strict"; test("works", () => { assert.equal(1 + 1, 2); });' },
  ]);
  assert.equal(valid.ok, true);
  assert.ok(valid.checked.includes('JavaScript syntax (no code executed)'));

  const invalid = await validateProjectFiles([
    { path: 'package.json', content: '{"main":"src/main.js","scripts":{"test":"node --test"}}' },
    { path: 'README.md', content: '# Example\n\nInstall with npm install, run with npm start, and check it using npm test. This is a sample.' },
    { path: 'tests/main.test.js', content: 'test("works", () => { assert.equal(2 + 2, 4); });' },
    { path: 'src/main.js', content: 'const value = ;' },
  ]);
  assert.equal(invalid.ok, false);
  assert.ok(invalid.issues.some(issue => /syntax check failed/.test(issue)));
});

test('project completeness gate rejects scaffolds with no runnable source or unfinished markers', async () => {
  const missingEntry = await validateProjectFiles([
    { path: 'package.json', content: '{"name":"empty","main":"src/main.js"}' },
    { path: 'README.md', content: '# Empty\n\nInstall with npm install, run with npm start, and run tests with npm test. Setup instructions are here.' },
    { path: 'tests/main.test.js', content: 'test("placeholder", () => {});' },
  ]);
  assert.equal(missingEntry.ok, false);
  assert.ok(missingEntry.issues.some(issue => /source|main entry/.test(issue)));
  assert.ok(missingEntry.issues.some(issue => /tests are placeholders/.test(issue)));

  const unfinished = await validateProjectFiles([
    { path: 'package.json', content: '{"main":"src/main.js"}' },
    { path: 'README.md', content: '# Example\n\nInstall with npm install, run with npm start, and run tests with npm test. This project provides a runnable example.' },
    { path: 'src/main.js', content: '// TODO: implement the application\nexport const ready = true;' },
    { path: 'tests/main.test.js', content: 'test("has a meaningful assertion", () => { assert.equal(2 * 2, 4); });' },
  ]);
  assert.equal(unfinished.ok, false);
  assert.ok(unfinished.issues.some(issue => /unfinished implementation marker/.test(issue)));
});

test('Node projects with test files must declare a runnable package test command', async () => {
  const result = await validateProjectFiles([
    { path: 'package.json', content: '{"name":"complete-app","main":"src/main.js"}' },
    { path: 'README.md', content: '# Complete app\n\nInstall dependencies using npm install, start with npm start, and run checks with npm test. Usage and setup details follow.' },
    { path: 'src/main.js', content: 'export function add(a, b) { return a + b; }' },
    { path: 'tests/main.test.js', content: 'import { test } from "node:test"; import assert from "node:assert/strict"; test("adds", () => { assert.equal(2 + 3, 5); });' },
  ]);
  assert.equal(result.ok, false);
  assert.ok(result.issues.some(issue => /scripts\.test command/.test(issue)));
});

test('adds an honest project manifest with detected commands and unrun test status', () => {
  const files = addProjectManifest({
    name: 'Example App', description: 'An example project', stack: ['TypeScript', 'React'],
    files: [
      { path: 'package.json', content: JSON.stringify({ name: 'example', version: '2.1.0', type: 'module', main: 'src/main.js', scripts: { test: 'vitest run', dev: 'vite' }, dependencies: { react: '^19' } }) },
      { path: 'src/main.js', content: 'export const ready = true;' },
    ],
  });
  const manifestFile = files.find((file) => file.path === 'ZEARN_PROJECT.json');
  const manifest = JSON.parse(manifestFile.content);
  assert.equal(manifest.name, 'Example App');
  assert.equal(manifest.version, '2.1.0');
  assert.deepEqual(manifest.stack, ['TypeScript', 'React', 'module']);
  assert.deepEqual(manifest.entry_points, ['src/main.js']);
  assert.deepEqual(manifest.commands, { test: 'vitest run', dev: 'vite' });
  assert.deepEqual(manifest.dependencies, ['react']);
  assert.deepEqual(manifest.tests, { command: 'npm test', status: 'not_run' });
  assert.equal(manifest.deployment.status, 'not_configured');
});
