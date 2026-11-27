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
  assert.match(script, /if\(!buildMode&&!isDocumentRequest\(text\)&&\(isProjectBuildRequest\(text\)\|\|isProjectChangeRequest\(text\)\)\)toggleProjectBuild\(\)/,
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
  assert.match(script, /const requestIsProjectBuild=!documentRequest&&\(retryState\?\.requestUrl\?\.includes\('\/api\/agent\/build'\)\|\|buildMode\)/,
    'project retry and streaming behavior remains tied to the request even if the mode changes');
  assert.match(script, /const documentRequest=!retryState&&isDocumentRequest\(text\)/,
    'a new document-conversion request is routed to the chat path even while Project mode is on');
  assert.match(script, /else if\(requestIsProjectBuild&&!rejected\)/,
    'a rejected build request does not also claim that a duplicate build may be running');

  // Behaviour of the client-side document predicate, executed in isolation.
  const predicateStart = script.indexOf('function isDocumentRequest(');
  assert.ok(predicateStart >= 0, 'isDocumentRequest is defined');
  let depth = 0;
  let predicateEnd = -1;
  for (let i = script.indexOf('{', predicateStart); i < script.length; i++) {
    if (script[i] === '{') depth++;
    else if (script[i] === '}' && --depth === 0) { predicateEnd = i + 1; break; }
  }
  assert.ok(predicateEnd > predicateStart, 'isDocumentRequest is self-contained');
  const isDocumentRequest = new Function(script.slice(predicateStart, predicateEnd) + '\nreturn isDocumentRequest;')();
  assert.equal(isDocumentRequest('turn this architecture note into a document'), true);
  assert.equal(isDocumentRequest('Convert the meeting notes to PDF'), true);
  assert.equal(isDocumentRequest(`The service keeps three stores.\nEach turn is claimed first.\nturn this into a document`), true);
  assert.equal(isDocumentRequest('build a document generator app'), false);
  assert.equal(isDocumentRequest('build a sales dashboard with a login page'), false);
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

test('the workspace shell routes to real screens and never renders a status the API did not return', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  const opening = html.indexOf('<script>');
  const script = html.slice(opening + '<script>'.length, html.lastIndexOf('</script>'));

  // The CSS hides #main unless #app carries data-view="workspace". Without the
  // attribute in the markup itself, a page whose script never runs shows nothing.
  assert.match(html, /<div id="app" data-view="workspace" data-pane="progress" data-density="advanced">/,
    'the shell declares its default route in markup so the legacy workspace is visible before any script runs');
  assert.match(html, /#screen\{flex:1;display:none[\s\S]*?#app:not\(\[data-view="workspace"\]\) #screen\{display:flex\}/,
    'destination screens are hidden while the workspace is routed and shown for every other view');
  assert.match(html, /#app\[data-pane="ask"\] #pane-split,#app\[data-pane="ask"\] #workpane\{display:none\}/,
    'the Ask pane reclaims the full width without unmounting the workpane');

  // Every rail control must route somewhere that exists, and every destination
  // in the router must have a control. A dead icon fails this test.
  const rail = html.slice(html.indexOf('<nav id="nav-rail"'), html.indexOf('</nav>', html.indexOf('<nav id="nav-rail"')));
  const railViews = [...rail.matchAll(/data-view="([a-z]+)" onclick="go\('([a-z]+)'\)" aria-label="([^"]+)"/g)];
  assert.equal(railViews.length, 10, 'the rail exposes ten destinations');
  for (const [, attribute, handler, label] of railViews) {
    assert.equal(attribute, handler, `the ${label} button's data-view and its go() target agree`);
    assert.match(script, new RegExp(`const VIEWS=\\[[^\\]]*?'${attribute}'`),
      `${attribute} is a routed view`);
    if (attribute !== 'workspace') {
      assert.match(script, new RegExp(`${attribute}\\(body\\)|async ${attribute}\\(body\\)`),
        `${attribute} has a screen builder, not an empty panel`);
    }
  }
  assert.match(rail, /aria-current="page"/, 'the active destination is announced, not only coloured');

  const tabs = html.slice(html.indexOf('class="wp-tabs"'), html.indexOf('</div>', html.indexOf('class="wp-tabs"')));
  for (const pane of ['ask', 'progress', 'files', 'preview']) {
    assert.match(tabs, new RegExp(`id="tab-${pane}" aria-selected="(?:true|false)" aria-controls="[a-z-]+" onclick="selectPane\\('${pane}'\\)`),
      `the ${pane} tab selects a real pane`);
  }
  assert.equal([...tabs.matchAll(/aria-controls="([^"]+)"/g)].filter(([, id]) => id !== 'main')
    .every(([, id]) => html.includes(`id="${id}"`)), true,
    'every tab references a pane element that exists');

  // The evidence ledger is driven only by parsed stream payloads.
  assert.match(script, /const p=JSON\.parse\(raw\);\s*recordEvidence\(p\);/,
    'every server-sent event is offered to the evidence ledger');
  assert.doesNotMatch(script, /addEvidence\('(?!planned|implemented|tested|verified)/,
    'evidence rows only land in the four declared columns');
  assert.match(script, /Model self-report — ZEARN did not independently confirm it\./,
    'a model describing its own review is labelled as a self-report, not as verification');
  assert.match(script, /if\(p\.phase==='Execution'&&p\.checks\)/,
    'the Tested column only fills from a sandbox check result the server sent');

  // Panel resizing is real: pointer drag, keyboard, and a persisted width.
  assert.match(html, /id="pane-split" aria-label="[^"]+" aria-orientation="vertical" role="separator" tabindex="0" onpointerdown="beginSplitDrag\(event\)" onkeydown="splitKey\(event\)"/,
    'the divider is an operable separator for pointer and keyboard');
  assert.match(script, /localStorage\.setItem\('z_workpane_w'/, 'the pane width survives a reload');
});

test('the redesign reads only endpoints the server actually registers', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  const serverSource = await readFile(path.resolve(testDir, '../index.js'), 'utf8');
  const sourceRoutes = await readFile(path.resolve(testDir, '../projectSourceRoutes.js'), 'utf8');
  const serverPatches = await readFile(path.resolve(testDir, '../serverPatch.js'), 'utf8');
  const script = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
  const shell = script.slice(script.indexOf('STAGE B/C/F/G'));
  assert.ok(shell.length > 2000, 'the workspace shell block is present');

  const registered = [
    ["API+'/health'", 'app.get(\'/health\''],
    ["API+'/api/mcp/approvals'", 'app.get(\'/api/mcp/approvals\''],
    ["+'/resolve'", 'app.post(\'/api/mcp/approvals/:id/resolve\''],
    ["+'/source'", 'app.get(\'/api/projects/:projectId/source\''],
    ["+'/interactive-preview'", 'app.post(\'/api/projects/:projectId/interactive-preview\''],
    ["+'/simulation-checks'", 'app.post(\'/api/projects/:projectId/simulation-checks\''],
    ["+'/simulation-checks'", 'app.get(\'/api/projects/:projectId/simulation-checks\''],
    ["'/api/project-previews/'", 'app.delete(\'/api/project-previews/:id\''],
    ["API+'/api/projects'", 'app.get(\'/api/projects\''],
    ["+'/runs'", 'app.get(\'/api/projects/:projectId/runs\''],
    ["'/api/knowledge/stats'", 'app.get(\'/api/knowledge/stats\''],
    ["'/api/providers'", 'app.get(\'/api/providers\''],
    ["'/api/mcp/servers'", 'app.get(\'/api/mcp/servers\''],
    ["+'/toggle'", 'app.patch(\'/api/mcp/servers/:name/toggle\''],
    ["'/api/mcp/tools'", 'app.get(\'/api/mcp/tools\''],
    ["/api/mcp/audit?limit=", 'app.get(\'/api/mcp/audit\''],
    ["'/api/me'", 'app.get(\'/api/me\''],
  ];
  const serverText = [serverSource, sourceRoutes, serverPatches].join('\n');
  for (const [needle, route] of registered) {
    assert.ok(shell.includes(needle), 'the shell calls ' + needle);
    assert.ok(serverText.includes(route), needle + ' is not registered on the server: ' + route);
  }

  // Nothing claims a deployment, a file write, or a model change it cannot do.
  assert.match(shell, /ZEARN has no deployment endpoint/,
    'Deployments states the missing endpoint instead of showing a status');
  assert.match(shell, /ZEARN has no file-write endpoint/,
    'Files is explicitly read-only');
  assert.match(shell, /Read-only\. GET \/api\/providers/,
    'Models states that no provider can be changed from this interface');
  assert.match(shell, /administrator-only and this session is not authorised/,
    'the audit log reports a permission boundary rather than an empty result');
  assert.doesNotMatch(shell, /API\+'\/api\/(deploy|deployment|releases|git|files\/write)/,
    'the shell never requests a route the backend does not have');

  // Approval controls use the documented row columns and the real resolve route.
  assert.match(shell, /a\.tool_name/, 'approvals show the tool column the server returns');
  assert.ok(shell.includes("API+'/api/mcp/approvals/'+encodeURIComponent(a.id)+'/resolve'"),
    'approving posts to the resolve sub-route, not to the approval id alone');
});

test('the build step cannot copy a stale page over the redesigned one', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const pairs = [['index.html', 'utf8'], ['manifest.json', 'utf8']];
  for (const [name, encoding] of pairs) {
    const served = await readFile(path.resolve(testDir, '../../client', name), encoding);
    const source = await readFile(path.resolve(testDir, '../../server', name), encoding);
    assert.equal(served, source,
      `fix.cjs copies server/${name} over client/${name} on every deploy, so the two must be identical or the deploy silently reverts the UI`);
  }
});
