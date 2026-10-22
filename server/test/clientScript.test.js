/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

test('the main inline browser script remains a single valid HTML script block', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  const opening = html.indexOf('<script>');
  const closing = html.lastIndexOf('</script>');
  assert.notEqual(opening, -1, 'main script start exists');
  assert.ok(closing > opening, 'main script closing tag exists after its start');
  const script = html.slice(opening + '<script>'.length, closing);
  assert.doesNotThrow(() => new Function(script));
  assert.match(script, /retryButton\.onclick=\(\)=>sendText\(text,\{body:submittedBody,requestUrl:submittedUrl\}\)/,
    'chat retry reuses the original payload and request URL so the server can replay its idempotency key');
  assert.match(script, /requestId:crypto\.randomUUID\(\)/,
    'new chat sends create a fresh idempotency key');
  assert.match(script, /const headers=H\(\);delete headers\['Content-Type'\];[\s\S]*?body:form/,
    'file uploads let the browser add the multipart content type and boundary');
  const sendTextStart = script.indexOf('async function sendText(');
  const earlyProgress = script.indexOf('Saving conversation...', sendTextStart);
  const createConversationRequest = script.indexOf("fetch(API+'/api/conversations'", sendTextStart);
  assert.ok(earlyProgress >= 0 && earlyProgress < createConversationRequest,
    'a visible progress indicator is rendered before saving a new conversation');
  assert.match(script, /AbortSignal\.timeout\(20000\)/,
    'a stalled conversation-save request times out instead of leaving the composer locked');
  assert.match(script, /if\(p\.text\)\{\s*mountResponse\(\);/,
    'the thinking state remains mounted until the server sends the first response text');
  assert.match(script, /recoverPendingConversation\(id,generation,active\.map\(turn=>turn\.request_id\)\)/,
    'reopening a conversation resumes visible progress for an active saved turn');
  assert.match(script, /pendingRecovery=true;document\.getElementById\('send-btn'\)\.disabled=true/,
    'the composer cannot create conflicting turns while a recovered turn is active');
  assert.match(script, /snapshot\.messages\|\|\[\]/,
    'recovered conversations refresh from canonical server messages');
  assert.match(script, /renderModelAttribution\(row,m\.model_calls\)/,
    'saved assistant messages display persisted provider/model provenance');
  assert.match(script, /label\.textContent='AI model · '\+calls\.slice\(0,8\)/,
    'provider metadata is rendered as text, not interpreted HTML');
  assert.match(script, /AI model · /,
    'provider/model provenance is clearly labeled as model metadata, not a source citation');
  assert.match(script, /fetch\(API\+'\/api\/projects'/,
    'the workspace loads owner-scoped projects from the backend');
  assert.match(script, /projectId:activeProjectId/,
    'new conversations are attached to the selected project');
  assert.match(script, /encodeURIComponent\(projectId\)\+'\/tasks'/,
    'the selected project loads its persisted task list');
  assert.match(script, /async function createProjectTask\(\)/,
    'users can create project tasks from the sidebar');
  assert.match(script, /async function advanceProjectTask\(taskId,status\)/,
    'users can update task status from the project task list');
  assert.match(script, /projectId:activeProjectId/,
    'project builds are associated with the selected project');
  assert.match(html, /id="project-build-topbar"[\s\S]*?Build project/,
    'project building is a persistent top-bar action, not hidden in the horizontally scrolling mode strip');
  assert.match(script, /topbarButton\.textContent=buildMode\?'✓ Project mode on':'✦ Build project'/,
    'the top-bar action gives clear feedback when project-building mode is active');
  assert.match(script, /function isProjectBuildRequest\(text\)[\s\S]*?return action&&deliverable/,
    'complete app and website requests are routed through the project builder automatically');
  assert.match(script, /const action=\/.*?complete\|create\|develop\|finish\|generate\|implement.*?write/,
    'common implementation and completion verbs route application-sized work into the builder');
  assert.match(script, /if\(!buildMode&&\(isProjectBuildRequest\(text\)\|\|isProjectChangeRequest\(text\)\)\)toggleProjectBuild\(\)/,
    'app requests and code edits in an active project enter the project builder automatically');
  assert.match(script, /function startProjectBuild\(promptText\)/,
    'the welcome project starter activates the project workspace before sending');
  assert.match(script, /function continueProjectBuild\(projectId,projectName\)[\s\S]*?Describe the next change to/,
    'project artifacts provide a direct path into iterative project building');
  assert.match(script, /function isProjectChangeRequest\(text\)[\s\S]*?activeMode==='code'/,
    'code-mode edits in the selected project reuse the project builder and its saved source');
  assert.match(script, /p\.project_files/,
    'generated project cards show a bounded file manifest instead of only a ZIP link');
  assert.match(script, /acceptance criteria unverified.*ZEARN_ACCEPTANCE\.md/,
    'generated project cards expose pending acceptance verification and link users to the checklist in the ZIP');
  assert.match(script, /function openProjectSourceWorkspace\(projectId,projectName\)/,
    'generated applications open in a navigable in-app source workspace');
  assert.match(script, /\/api\/projects\/.*\/source/,
    'the source workspace fetches only the active project source endpoint');
  assert.match(script, /code\.textContent=String\(file\.content\?\?''\)/,
    'project source is displayed as text rather than interpreted HTML');
  assert.match(script, /sourceButton\.textContent='Open source workspace'/,
    'project artifact cards provide an explicit source-workspace action');
  assert.match(script, /p\.format==='pptx'&&Array\.isArray\(p\.presentation_outline\)/,
    'PowerPoint downloads show a slide-by-slide outline preview and speaker-note counts');
  assert.match(script, /presentation-slide-points/,
    'presentation preview renders all slide points as safe text in a large readable slide');
  assert.match(script, /previous\.onclick=\(\)=>\{if\(slideIndex>0\)/,
    'presentation preview supports moving to the previous slide');
  assert.match(script, /next\.onclick=\(\)=>\{if\(slideIndex<outline\.length-1\)/,
    'presentation preview supports moving through every slide, not just the first twelve');
  assert.match(script, /presentation-counter/,
    'presentation preview announces current slide position');
  assert.match(script, /const requestIsProjectBuild=retryState\?\.requestUrl\?\.includes\('\/api\/agent\/build'\)\|\|buildMode/,
    'project retry and streaming behavior remains tied to the request even if the mode changes');
  assert.match(script, /if\(typeof p\.project_id==='string'&&p\.project_id\)\{\s*activeProjectId=p\.project_id/,
    'a generated project becomes the active workspace so its tasks and artifacts load immediately');
  assert.match(script, /fetch\(API\+'\/api\/artifacts'\+query/,
    'the sidebar retrieves saved artifacts from the backend');
  assert.match(script, /saved to ZEARN/,
    'persisted artifact cards do not claim temporary expiry');
  assert.doesNotMatch(script, /body2\.appendChild\(bubble\);wrap\.appendChild\(aiDot\);wrap\.appendChild\(body2\);\s*tw\.replaceWith\(wrap\);/,
    'opening the stream alone does not replace the thinking state with a blank assistant bubble');
  const serverSource = await readFile(path.resolve(testDir, '../index.js'), 'utf8');
  assert.match(serverSource, /\[MODE: CODE\].*?app-sized requests through ZEARN Project Builder/s,
    'Code mode routes app-sized requests to the project builder instead of demanding every file in chat');
  assert.doesNotMatch(serverSource, /Output every single file needed|write ALL pages completely|Always provide the full corrected file/,
    'chat code and debug modes no longer force bulky full-project or full-file dumps');
  assert.match(serverSource, /\[PROFESSIONAL ENGINEERING\].*?use Project Builder for application-sized deliverables/s,
    'the shared implementation guidance preserves the boundary between focused patches and complete projects');
});

test('generated static previews use a restrictive iframe and provide owner-scoped stop controls', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  const script = scripts.map(([, source]) => source).join('\n');
  assert.ok(scripts.length > 0, 'main application script exists');
  for (const [, script] of scripts) assert.doesNotThrow(() => new Function(script));
  assert.match(html, /frame\.setAttribute\('sandbox','allow-scripts allow-forms'\)/,
    'the generated preview can run scripts and submit forms without same-origin privileges');
  assert.doesNotMatch(html, /frame\.setAttribute\('sandbox','[^']*allow-same-origin/,
    'the generated app never receives same-origin access');
  assert.match(html, /\/api\/project-previews\/'\+encodeURIComponent\(p\.preview_id\)/,
    'stop controls call the authenticated preview lifecycle endpoint');
  assert.match(html, /Dependency-free static web preview only/,
    'the UI states that packages, backend code and tests are not executed');
  assert.match(script, /interactivePreview\.onclick=\(\)=>startProjectInteractivePreview\(p\.project_id,card,interactivePreview\)/,
    'a saved project exposes an explicit action to build and run an interactive preview');
  assert.match(script, /\/interactive-preview/,
    'the preview action asks the authenticated backend to use the saved source archive');
  assert.match(script, /temporary and may be accessible to anyone who has it/,
    'the E2B public preview URL is explicitly described as a temporary bearer link');
});

test('project builder checks require an explicit opt-in and a live supported sandbox adapter', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  for (const [, script] of scripts) assert.doesNotThrow(() => new Function(script));
  assert.match(html, /id="project-execute-checks" type="checkbox" disabled/,
    'sandbox checks begin disabled until the backend confirms provider readiness');
  assert.match(html, /sends the generated source files to the selected provider; usage may incur charges/,
    'the opt-in discloses source transfer and possible provider charges');
  assert.match(html, /fetch\(API\+'\/api\/project-runtime\/status'/,
    'the UI reads real backend runtime readiness');
  assert.match(html, /executeChecks:projectRuntimeReady&&!!document\.getElementById\('project-execute-checks'\)\?\.checked/,
    'only the checked opt-in submits a sandbox execution request');
  assert.match(html, /p\.phase==='Execution'&&p\.checks/,
    'actual runtime status and output are rendered in the project build transcript');
});

test('Vision chat restores owner-scoped persisted context and retains bounded follow-up context', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/vision-panel.html'), 'utf8');
  const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length > 0, 'Vision page has an inline script');
  for (const [, script] of scripts) assert.doesNotThrow(() => new Function(script));
  assert.match(html, /loadSavedVisionConversation\(\)/,
    'Vision restores its saved text transcript on page load');
  assert.match(html, /conversationId:\s*visionConversationId/,
    'Vision sends its persisted conversation ID so the server loads canonical history');
  assert.doesNotMatch(html, /history:\s*visionChatHistory\.slice\(-8\)/,
    'the browser does not supply authoritative follow-up history');
  assert.match(html, /visionChatHistory\.push\(\{ role: 'user', content: q \}, \{ role: 'assistant', content: answer \}\)/,
    'successful user and assistant turns are retained for follow-up questions');
  assert.match(html, /visionChatHistory\.length > 8/,
    'the in-page context stays bounded');
  assert.match(html, /mobile-menu-btn/,
    'mobile users have an explicit control for opening Vision modes and camera sources');
  assert.match(html, /#sidebar\.mobile-open\{transform:translateX\(0\)\}/,
    'the Vision source/mode sidebar opens as a mobile drawer');
  assert.match(html, /id="src-upload"/,
    'upload image remains available from the responsive source drawer');
});

test('admin provider diagnostics inline script parses as JavaScript', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/admin.html'), 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length > 0, 'admin page script exists');
  for (const [, script] of scripts) assert.doesNotThrow(() => new Function(script));
  assert.match(html, /\/api\/admin\/ai\/diagnostics/);
  assert.match(html, /\/api\/admin\/ai\/test/);
  assert.match(html, /Render[\s\S]*ADMIN_TOKEN[\s\S]*Never send the token to me/,
    'admin diagnostics explain where to find the token and warn users not to disclose it');
  assert.match(html, /h\['x-admin-token'\]=token/,
    'admin-only dashboard requests use the entered token');
  assert.doesNotMatch(html, /localStorage\.setItem\(['"]admin-token/,
    'the admin token is not stored in browser local storage');
});

test('home dashboard does not present synthetic device, security, or resource telemetry as real', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/zearn-home.html'), 'utf8');
  assert.match(html, /LIVE SERVICE STATUS/);
  assert.match(html, /No live security scan data/);
  assert.match(html, /does not have a live device inventory/);
  assert.doesNotMatch(html, /6 Connected|No Threats Detected|You have 3 tasks pending|id="m-cpu">18%/);
});

test('console provider status treats configured as unverified and tested-ok as healthy', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/zearn-console.html'), 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length > 0, 'console page script exists');
  for (const [, script] of scripts) assert.doesNotThrow(() => new Function(script));
  assert.match(html, /s === 'configured'.*s === 'cooldown'/);
  assert.match(html, /x\.status === 'tested-ok'/);
});

test('learning trigger browser scripts parse and rely on response acceptance rather than claiming completion', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  for (const file of ['index.html', 'zearn-home.html', 'zearn-monitor.html', 'zearn-console.html']) {
    const html = await readFile(path.resolve(testDir, `../../client/${file}`), 'utf8');
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    assert.ok(scripts.length > 0, `${file} contains inline JavaScript`);
    for (const [, script] of scripts) assert.doesNotThrow(() => new Function(script), `${file} script parses`);
  }

  const home = await readFile(path.resolve(testDir, '../../client/zearn-home.html'), 'utf8');
  assert.match(home, /j\.message\|\|j\.status\|\|'Research accepted'/);
  const monitor = await readFile(path.resolve(testDir, '../../client/zearn-monitor.html'), 'utf8');
  assert.match(monitor, /d\.accepted === false/);
  const console = await readFile(path.resolve(testDir, '../../client/zearn-console.html'), 'utf8');
  assert.doesNotMatch(console, /JSON\.stringify\(\{ key: t \}\)/);
});
