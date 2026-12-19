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
    'project building is one tap away in the composer + menu (and starts by itself when a request describes an app)');
  assert.match(script, /topbarButton\.textContent=buildMode\?'✓ Project mode on':'✦ Build project'/,
    'the top-bar action gives clear feedback when project-building mode is active');
  assert.match(script, /function isProjectBuildRequest\(text\)[\s\S]*?return action&&deliverable/,
    'complete app and website requests are routed through the project builder automatically');
  assert.match(script, /const action=\/.*?complete\|create\|develop\|finish\|generate\|implement.*?write/,
    'common implementation and completion verbs route application-sized work into the builder');
  assert.match(script, /const wantsBuild=!isDocumentRequest\(text\)&&!isQuestionNotBuild\(text\)&&\(isProjectBuildRequest\(text\)\|\|isProjectChangeRequest\(text\)\);\s*if\(wantsBuild&&!buildMode\)\{toggleProjectBuild\(\);buildAuto=true;\}/,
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
  assert.match(script, /function openArtifact\(data\)[\s\S]*?openBuild\(item,'preview'\)/,
    'generated applications open in the one workspace panel rather than a second surface');
  assert.match(script, /\/api\/projects\/.*\/source/,
    'the panel reads project source only from the active project source endpoint');
  assert.match(script, /code\.textContent=String\(\(file&&file\.content\)\|\|''\)/,
    'project source is displayed as text rather than interpreted HTML');
  assert.match(script, /textContent='Open saved source in the panel'/,
    'project artifact cards carry one action that loads the saved source into the panel');
  // The Claude-style panel absorbed a slide-over drawer and a source modal. If either
  // comes back, the workspace has two places to look at the same build again.
  for (const retired of ['openProjectSourceWorkspace', 'apSetContent', 'artifactDownload', '<aside id="ap"']) {
    assert.ok(!html.includes(retired), `the retired ${retired} surface did not come back`);
  }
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
  assert.match(html, /<div id="app" data-view="workspace" data-pane="progress" data-density="advanced" data-nav="expanded">/,
    'the shell declares its default route and an expanded sidebar in markup, so a page whose script never runs still shows the workspace and its navigation');
  assert.match(html, /#screen\{flex:1;display:none[\s\S]*?#app:not\(\[data-view="workspace"\]\) #screen\{display:flex\}/,
    'destination screens are hidden while the workspace is routed and shown for every other view');
  assert.match(html, /#app\[data-pane="ask"\] #pane-split,#app\[data-pane="ask"\] #workpane\{display:none\}/,
    'the Ask pane reclaims the full width without unmounting the workpane');

  // One sidebar is the whole navigation. A second surface creeping back in — the
  // icon rail this replaced — would put two permanent columns beside the chat.
  const css = html.slice(html.indexOf('<style>') + '<style>'.length, html.indexOf('</style>'));
  assert.doesNotMatch(html, /id="nav-rail"|class="rail-btn"/,
    'no second navigation surface survives the merge into the sidebar');
  assert.doesNotMatch(css, /#app:not\(\[data-view="workspace"\]\) #sidebar\{display:none\}/,
    'the sidebar is not hidden on any destination, so history and navigation never disappear mid-task');
  assert.doesNotMatch(css, /#app\[data-view="projects"\] #sidebar/,
    'the destinations no longer need their own rule to bring the sidebar back');

  // Every sidebar control must route somewhere that exists, and every destination
  // in the router must have a control. A dead icon fails this test.
  const navButtons = [...html.matchAll(/class="sb-nav-btn" data-view="([a-z]+)" onclick="go\('([a-z]+)'\)" aria-label="([^"]*)"/g)];
  assert.deepEqual(navButtons.map(([, view]) => view),
    ['home', 'workspace', 'projects', 'artifacts', 'agents', 'knowledge', 'models', 'tools', 'settings'],
    'the sidebar holds the nine destinations the brief names, in order, and nothing that routes nowhere');
  assert.deepEqual(navButtons.map(([, , , label]) => label),
    ['Home', 'Chats', 'Projects', 'Your library', 'Agents', 'Knowledge', 'Models',
      'Plugins', 'Settings'],
    'each destination is announced by a plain-language name');
  for (const [, attribute, handler, label] of navButtons) {
    assert.equal(attribute, handler, `the ${label} button's data-view and its go() target agree`);
    assert.match(script, new RegExp(`const VIEWS=\\[[^\\]]*?'${attribute}'`),
      `${attribute} is a routed view`);
    if (attribute !== 'workspace') {
      assert.match(script, new RegExp(`${attribute}\\(body\\)|async ${attribute}\\(body\\)`),
        `${attribute} has a screen builder, not an empty panel`);
    }
  }
  assert.match(html, /<nav class="sb-nav" id="sb-nav"[\s\S]*?aria-current="page"/,
    'the active destination is announced, not only coloured');
  // Artifacts is a destination because GET /api/artifacts is a real endpoint, not
  // because the brief asked for a word in the list.
  assert.match(script, /async artifacts\(body\)\{[\s\S]{0,600}\/api\/artifacts/,
    'the Artifacts screen reads the artifact endpoint rather than local state');
  assert.match(script, /async artifacts\(body\)\{[\s\S]*?miniAction\('Download',\(\)=>zearnDownload\(apiUrl\('\/api\/artifacts\/'/,
    'the Artifacts screen downloads the stored ZIP through the same path the card uses');
  assert.match(script, /async artifacts\(body\)\{[\s\S]*?miniAction\('Delete',\(\)=>deleteProjectArtifact\(String\(a\.id\)\)\)/,
    'the Artifacts screen deletes through the one delete function, not a second copy');

  // Collapse is a control with a state, not an animation: it must be announced,
  // remembered, and reversible from the collapsed sidebar itself.
  assert.match(html, /id="nav-collapse" type="button" onclick="toggleNav\(\)" aria-expanded="true" aria-controls="sidebar"/,
    'the collapse control names what it controls and reports its state');
  assert.match(script, /const collapsed=navCollapsed&&window\.innerWidth>NAV_DRAWER_MAX;/,
    'a drawer is never rendered collapsed, so its labels stay readable at phone widths');
  assert.match(script, /window\.addEventListener\('resize',applyNavState\);/,
    'rotating or resizing the window re-checks the drawer boundary');
  assert.match(script, /function bindSidebarKeys\(\)\{[\s\S]*?ArrowDown[\s\S]*?buttons\[next\]\.focus\(\);/,
    'arrow keys walk the destination list, as §2 requires of the sidebar');
  assert.match(script, /function toggleNav\(\)\{[\s\S]*?localStorage\.setItem\('z_nav'/,
    'the chosen navigation width survives a reload');
  assert.match(script, /navCollapsed=localStorage\.getItem\('z_nav'\)==='collapsed';\s*\n\s*applyNavState\(\);/,
    'boot reads the remembered state and applies it before the first paint settles');
  assert.match(css, /#app\[data-nav="collapsed"\] #sidebar\{width:var\(--nav-collapsed-w\);flex-basis:var\(--nav-collapsed-w\)\}/,
    'collapsed really narrows the sidebar instead of only restyling it');
  assert.match(css, /#app\[data-nav="collapsed"\] \.sb-logo,[\s\S]*?\.sb-uname\{display:none\}/,
    'collapsed drops the text that cannot fit, and nothing else');
  assert.match(css, /#app\[data-nav="collapsed"\] \.sb-nav-btn\{justify-content:center;padding:7px 0;min-height:44px\}/,
    'the collapsed icons stay at the 44px touch floor');

  // Search and the three conversation actions have to reach the server. A menu
  // that only looks like a menu is the thing this test exists to catch.
  assert.match(html, /id="conv-search" type="search" placeholder="Search" aria-label="Search conversations" oninput="filterConvs\(this\.value\)"/,
    'the sidebar search filters the conversation list as it is typed');
  assert.match(script, /\.filter\(c=>!convFilter\|\|String\(c\.title\|\|''\)\.toLowerCase\(\)\.includes\(convFilter\)\)/,
    'the filter compares titles, not markup');
  assert.match(script, /item\('Rename',\(\)=>renameConversation\(c\.id,title\)\);[\s\S]*?item\(c\.archived\?'Restore':'Archive',\(\)=>archiveConversation\(c\.id,!c\.archived\)\);[\s\S]*?item\('Delete',\(\)=>deleteConversation\(c\.id,title\),true\);/,
    'every conversation row offers rename, archive or restore, and delete');
  assert.match(script, /async function renameConversation\(id,current\)\{[\s\S]*?patchConversation\(id,\{title:title\}\)/,
    'rename sends the new title to the server');
  assert.match(script, /async function archiveConversation\(id,archived\)\{[\s\S]*?patchConversation\(id,\{archived:archived\}\)/,
    'archive sends the flag rather than hiding the row locally');
  assert.match(script, /function convFail\(message\)\{convNotice=message;renderConvs\(\);addMsg\('assistant',message\)\}/,
    'a failed conversation action is reported in the sidebar the user is looking at, not only in the chat column');
  assert.match(script, /async function patchConversation\(id,body\)\{[\s\S]*?method:'PATCH'[\s\S]*?encodeURIComponent\(id\)/,
    'the PATCH path is id-scoped and uses the method the server actually registers');
  assert.match(script, /if\(document\.getElementById\('sidebar'\)\.classList\.contains\('open'\)\)\{closeSidebar\(\);return\}/,
    'Escape closes the open drawer and nothing else claims that same press');

  const tabs = html.slice(html.indexOf('class="wp-tabs"'), html.indexOf('</div>', html.indexOf('class="wp-tabs"')));
  for (const pane of ['progress', 'files', 'brain']) {
    assert.match(tabs, new RegExp(`id="tab-${pane}" aria-selected="(?:true|false)" aria-controls="[a-z-]+" onclick="selectPane\\('${pane}'\\)`),
      `the ${pane} tab selects a real pane`);
  }
  // Ask and Preview are not tabs any more: the panel closes back to the conversation
  // and tapping an artifact opens the preview. Each still needs a control to press.
  assert.match(html, /id="wp-close" aria-label="[^"]+" title="[^"]+" onclick="selectPane\('ask'\)"/,
    'the panel close button returns the workspace to the conversation');
  assert.match(script, /function setBuildMode\(mode\)[\s\S]*?else selectPane\('preview'\)/,
    'opening an artifact lands on the preview pane instead of leaving the conversation');
  for (const mode of ['preview', 'code']) {
    assert.match(html, new RegExp(`id="wp-mode-${mode}" aria-pressed="false" aria-label="[^"]+" title="[^"]+" onclick="setBuildMode\\('${mode}'\\)`),
      `the ${mode} control is a real toggle in the panel header`);
  }
  // §6 fixes the toolbar order. A reordered header is the kind of change that quietly
  // puts the close button under a thumb or splits copy away from what it names.
  const head = html.slice(html.indexOf('<div class="wp-head">'), html.indexOf('<div class="wp-tabs"'));
  const headOrder = ['wp-mode-preview', 'wp-mode-code', 'wp-title', 'wp-copy', 'wp-copy-menu', 'wp-expand', 'wp-close'];
  const headAt = headOrder.map((id) => head.indexOf(`id="${id}"`));
  assert.equal(headAt.every((n) => n >= 0), true, 'every §6 control exists in the panel header');
  assert.equal([...headAt].sort((a, b) => a - b).join() === headAt.join(), true,
    'the header keeps the §6 order: preview, code, name, copy with its menu, expand, close');

  // The copy control chooses between several real things, and never claims a copy
  // the clipboard did not accept.
  assert.match(script, /function panelCopyOptions\(\)\{[\s\S]*?return out\.filter\(o=>String\(o\.text\|\|''\)\.trim\(\)\);/,
    'a copy choice is offered only when it actually holds text');
  assert.match(script, /async function writePanelCopy\(text,button\)\{[\s\S]*?await navigator\.clipboard\.writeText\(text\);\s*flashPanelButton\(button,'Copied',false\)/,
    'the copied label appears only after the clipboard write resolves');
  assert.match(script, /async function copyPanelContent\(\)\{[\s\S]*?if\(!options\.length\)\{flashPanelButton\(button,'Nothing to copy',true\);return\}/,
    'copy says there is nothing to copy instead of reporting a copy');
  assert.match(script, /function toggleCopyMenu\(\)\{[\s\S]*?item\.onclick=async\(\)=>\{closeConvMenu\(\);await writePanelCopy\(option\.text,button\)\};/,
    'each menu item copies the text it names, not the first one');
  assert.match(script, /const owner=open\.closest\('\.conv-row'\)\|\|open\.parentElement;/,
    'a press inside the panel copy menu keeps it open long enough for the click to land');
  assert.doesNotMatch(script, /panelCopyText/, 'one function decides what copy can offer');
  assert.match(script, /setToolLabel\(expand,panelWide\?'Shrink':'Expand'\)/,
    'relabelling the expand control does not erase its glyph');
  // Generated markdown runs through md(), which leaves raw HTML in place, so a README
  // carrying markup would gain this site's origin if it were painted into this document.
  // It renders in a scriptless, cross-origin frame instead.
  const mdStart = script.indexOf('function renderBuildMarkdown(host){');
  const mdBody = script.slice(mdStart, script.indexOf('\nfunction ', mdStart));
  assert.ok(mdBody.length > 40, 'renderBuildMarkdown body is readable');
  assert.doesNotMatch(mdBody, /innerHTML/, 'generated markdown is never painted into this document');
  assert.match(mdBody, /setAttribute\('sandbox','allow-forms'\)/, 'the markdown frame runs no scripts');
  assert.match(mdBody, /frame\.srcdoc=/, 'the markdown frame renders the file, not this origin');

  // The header has to name what the pane actually shows, so it asks the same kind test.
  const headStart = script.indexOf('function panelHeadInfo(){');
  const headBody = script.slice(headStart, script.indexOf('\nfunction ', headStart));
  assert.match(headBody, /buildKind\(file\.path\)/, 'the panel header reuses the pane own kind test');
  assert.match(headBody, /'Source of'/, 'a file with no visual reading is called Source, not a static render');
  assert.match(headBody, /const verb=kind==='html'\?'Static render of':kind==='md'\?'Formatted render of':/,
    'the header chooses its wording from the file kind, not from the mode alone');

  // Byte counts must not round away: one decimal printed "0.0 KB" for a 45-byte file.
  assert.match(script, /function artSize\(bytes\)[\s\S]*?return n\+' B';/, 'sizes under 1 KB are counted in bytes');
  assert.doesNotMatch(script, /\/1024\)\.toFixed\(1\)\+' k[Bb]'/, 'no byte count rounds to one decimal KB');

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

test('Home is the conversation and the diagnostics it lost are still reachable', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  const script = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
  const home = script.slice(script.indexOf('async home(body){'), script.indexOf('async projects(body){'));
  assert.ok(home.length > 900, 'the Home screen builder is present and substantial');

  // §3 of the brief forbids these on the landing surface.
  assert.doesNotMatch(home, /\/health/, 'Home does not read the API health endpoint');
  assert.doesNotMatch(home, /uptime|revision|facts in store|evidence\.length/,
    'Home shows no runtime, database or evidence telemetry');
  assert.doesNotMatch(home, /What ZEARN can prove|active pane/,
    'agent and pane internals are not described on Home');

  // What it must show instead, wired to functions that already exist.
  assert.match(home, /home-composer/, 'Home carries its own composer');
  assert.match(script, /function homeSend\(\)\{[\s\S]*?go\('workspace'\)[\s\S]*?inp\.value=text[\s\S]*?sendMsg\(\)/,
    'the Home composer sends through the same workspace path, not a second request builder');
  assert.match(home, /triggerImg\(\)/, 'attachment on Home opens the real file input');
  assert.match(home, /toggleVoiceInput\(\)/, 'voice on Home starts the real capture');
  assert.match(home, /HOME_TASKS/, 'the four primary actions are declared data');
  assert.match(script, /const HOME_TASKS=\[[\s\S]*?Build software[\s\S]*?Design something[\s\S]*?Research and learn[\s\S]*?Automate work/,
    'the four actions the brief names, in order');
  assert.match(script, /async function homeRecents\(host\)\{[\s\S]*?\/api\/projects[\s\S]*?\/api\/conversations/,
    'recent projects and conversations come from the two registered list endpoints');
  assert.match(script, /async function homeInProgress\(host\)\{[\s\S]*?if\(!busy&&!pending\)return/,
    'the progress strip appears only while a request is running or an approval is pending');
  assert.match(script, /const namedInUrl=[\s\S]*?if\(!VIEWS\.includes\(namedInUrl\)\)go\('home'\)/,
    'a visit with no destination in the URL lands on Home, decided before the router rewrites the hash');

  // The demoted destinations moved into Settings → Advanced rather than vanishing.
  assert.doesNotMatch(script, /const VIEWS=\[[^\]]*'deployments'/, 'deployments is no longer a routed destination');
  assert.match(script, /advSection\('System status','GET \/health',host=>systemStatusSection\(host\)\)/,
    'the health panel Settings used to lack is one fold away');
  assert.match(script, /advSection\('Model providers'[\s\S]*?providerStatusSection\(host\)\)/,
    'provider key detail moved to the advanced area');
  assert.match(script, /advSection\('Deployments and releases'[\s\S]*?deploymentLinksSection\(host\)\)/,
    'the release links survived the rail change');
  assert.match(script, /function systemStatusSection\(host\)\{[\s\S]*?API\+'\/health'/,
    'the system status section reads the same endpoint Home used to');

  // The top bar overflow is a disclosure over the same handlers, not new chrome.
  const menuMatch = html.match(/\n      <div id="tb-more-menu"[\s\S]*?\n      <\/div>/);
  assert.ok(menuMatch, 'the overflow panel exists as its own block');
  const menu = menuMatch[0];
  const names = new Set([...script.matchAll(/(?:function |async function )([A-Za-z0-9_]+)/g)].map((m) => m[1]));
  const called = [...menu.matchAll(/onclick="closeMoreMenu\(\);([A-Za-z]+)\(/g)].map((m) => m[1]);
  assert.equal(called.length, 11, 'every overflow item is listed (the memory pause switch, the theme switch, Ultron HUD with Vision inside it, ZEARN Labs, Floating companion, Devices and the merged Control Center)');
  for (const name of called) assert.ok(names.has(name), `overflow item calls ${name}, which the script does not define`);
  assert.doesNotMatch(html, /\.tb-actions \.tb-btn:not\(#talk-btn\):not\(#tb-more\)\{display:none\}/,
    'no mobile rule hides the Share, Progress and panel controls any more');
  assert.match(html, /<button class="sb-user-btn"|<button type="button" class="sb-user-btn" id="tb-more"/,
    'the overflow tools open from the account row at the bottom of the sidebar');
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
    ["API+'/api/conversations'", 'app.get(\'/api/conversations\''],
  ];
  const serverText = [serverSource, sourceRoutes, serverPatches].join('\n');
  for (const [needle, route] of registered) {
    assert.ok(shell.includes(needle), 'the shell calls ' + needle);
    assert.ok(serverText.includes(route), needle + ' is not registered on the server: ' + route);
  }

  // Rename, archive and delete live in an earlier stage block than the shell, but
  // they are the routes §2's conversation menu actually depends on. A menu that
  // PATCHes a route nobody registered is exactly the fake this test exists to catch.
  const conversationWrites = [
    ["API+'/api/conversations/'+encodeURIComponent(id),{method:'PATCH'",
      'app.patch(\'/api/conversations/:id\''],
    ["API+'/api/conversations/'+encodeURIComponent(id),{method:'DELETE'",
      'app.delete(\'/api/conversations/:id\''],
  ];
  for (const [needle, route] of conversationWrites) {
    assert.ok(script.includes(needle), 'the page calls ' + needle);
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

test('F-16: opening a saved conversation does not break sending or a new chat', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  const script = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));

  // openConv()/renderConversationMessages() clear #chat, which removes #welcome
  // with it. Until this fix every later reader assumed the node still existed,
  // so sending after opening a conversation threw before the request was made
  // and the typed text was discarded with nothing on screen to say so.
  assert.doesNotMatch(script, /getElementById\('welcome'\)\.style/,
    'no code may touch #welcome without a null check');
  assert.doesNotMatch(script, /<div id="welcome">' \+ document\.getElementById\('welcome'\)\.innerHTML/,
    'the welcome block is not rebuilt from the live node it just destroyed');
  assert.match(script, /const WELCOME_MARKUP=/, 'the welcome markup is snapshotted once at boot');
  assert.match(script, /function hideWelcome\(\)\{const w=document\.getElementById\('welcome'\);if\(w\)/,
    'hideWelcome() tolerates the node being absent');
  assert.match(script, /function showWelcome\(\)\{[\s\S]*?WELCOME_MARKUP[\s\S]*?paintWelcomeGreeting\(\);/,
    'a new chat restores the snapshot and re-applies the signed-in greeting');
  assert.match(script, /if\(!retryState\)hideWelcome\(\);/, 'the send path hides the welcome only when it is there');
  assert.match(script, /function newChat\(\)\{[\s\S]*?showWelcome\(\);/, 'newChat rebuilds from the snapshot');
  assert.doesNotMatch(script, /getElementById\('wlc-q'\)\.textContent/,
    'the greeting is written through the null-safe painter, not a direct lookup');
});

test('the theme tokens keep text legible and the mobile shell is one drawer, not two columns', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  const css = html.slice(html.indexOf('<style>') + '<style>'.length, html.indexOf('</style>'));

  // --code-fg is a near-white meant for the always-dark code surface. On the
  // artifact header it measured 1.15:1 against the light theme's chrome, so
  // text that sits on theme-aware surfaces must use the text tokens.
  for (const sel of ['.art-name', '.art-meta', '.wp-title', '.wp-sub', '.file-card-name']) {
    const rule = css.match(new RegExp('\\' + sel + '\\s*\\{[^}]*\\}'));
    assert.ok(rule, sel + ' is still styled');
    assert.doesNotMatch(rule[0], /color:\s*var\(--code-fg\)/,
      sel + ' does not paint chrome text with the code-surface token');
  }

  // Translucent accent read as a grey wash (1.8-2.6:1) wherever it was used as a
  // text colour; borders and fills may use it, glyphs may not.
  assert.equal(css.match(/[{;\s]color:\s*rgb\(var\(--[a-z0-9-]+-rgb\)\s*\//g), null,
    'no text colour is a translucent token');

  // :where() carries zero specificity, so #inp and .auth-field input kept their
  // outline:none and keyboard users saw nothing. The ring has to outrank them.
  assert.match(css, /:where\([^)]*\):focus-visible\{[^}]*outline:2px solid var\(--focus\)!important/,
    'the keyboard focus ring outranks the per-control outline:none resets');

  // One sidebar is the whole interface below 900px: a slide-out drawer, not a
  // second permanent column beside the chat and not a bottom bar that hides the
  // destinations behind a horizontal scroll.
  assert.doesNotMatch(css, /#nav-rail|\.rail-btn|--rail-w|\.rail-foot|\.rail-brand/,
    'no trace of the second navigation column survives at any breakpoint');
  assert.match(css, /@media\(max-width:900px\)\{[\s\S]{0,240}#sidebar\{position:fixed;top:0;left:0;bottom:0;transform:translateX\(-100%\)\}/,
    'the sidebar leaves the shell row and becomes an off-canvas drawer below 900px');
  assert.match(css, /#sidebar\.open\{transform:none\}/, 'opening the drawer actually brings it on screen');
  assert.match(css, /#sidebar-overlay\.show\{display:block\}/, 'the drawer has a scrim, so a tap outside dismisses it');
  // Two breakpoints both moving the drawer off-canvas meant the second one owned the
  // phone and the first was dead code; one rule, one width source.
  assert.equal(css.match(/transform:translateX\(-100%\)/g).length, 1,
    'exactly one rule pushes the drawer off-canvas');
  assert.match(css, /@media\(max-width:900px\)\{[\s\S]*?#app\{--nav-w:min\(80vw,280px\)\}/,
    'the drawer takes its width from the nav variable, so the desktop shell rule cannot outrank it');
  assert.match(css, /@media\(max-width:900px\)\{[\s\S]*?#sidebar\{padding-top:env\(safe-area-inset-top,0px\);padding-bottom:env\(safe-area-inset-bottom,0px\);z-index:130\}/,
    'the drawer is above the full-screen panel and clears the notch and the home bar');

  const nineLater = css.lastIndexOf('@media(max-width:900px)');
  const nineBlock = css.slice(nineLater, css.indexOf('@media(max-width:700px)', nineLater));
  assert.ok(nineLater > 0 && nineBlock.length > 40, 'the mobile shell block is readable');
  assert.match(nineBlock, /#nav-collapse\{display:none\}/,
    'a drawer is never shown collapsed to icons — the collapse control steps aside');
  assert.match(nineBlock, /\.sb-icon\.sb-close\{display:flex\}/, 'the drawer carries a close control');
  assert.match(nineBlock, /\.sb-nav-btn\{min-height:44px\}/,
    'every destination inside the drawer meets the 44px touch floor');
  assert.doesNotMatch(nineBlock, /bottom:0;top:auto|height:var\(--rail-h\)/,
    'no bottom-bar geometry remains at the mobile breakpoint');
  assert.match(css, /\.wp-menu\{display:none;flex:0 0 auto;min-width:44px;min-height:44px/,
    'the panel carries a 44px route back to the sidebar while the rail is out of the layout');
});

test('the Tools screen shows the §4 declaration for every capability, once', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  const script = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
  const start = script.indexOf('async tools(body){');
  assert.ok(start > 0, 'the Tools destination exists');
  const body = script.slice(start, script.indexOf('async settings(body){', start));

  // A registry row that only prints a label is decoration: each §4 field has to reach the
  // screen *bound to the value the server declared*, so label and source are matched together.
  for (const [label, binding] of [
    ['id', /'id',String\(t\.id/],
    ['what it does', /'what it does',String\(t\.description/],
    ['provider', /'provider',String\(t\.provider[\s\S]{0,120}?\?' v'\+t\.version:' — no version declared'/],
    ['cost', /'cost',String\(\(t\.cost&&t\.cost\.kind\)/],
    ['permissions', /'permissions',listOf\(t\.requiredPermissions\)/],
    ['depends on', /'depends on',listOf\(t\.dependencies\)/],
    ['platforms', /'platforms',listOf\(t\.platforms\)/],
    ['timeout', /'timeout',Number\.isFinite\(t\.timeoutMs\)/],
    ['cancellation', /'cancellation',t\.cancellation===true/],
    ['audit', /'audit',t\.audit&&t\.audit\.required\?'required: '\+listOf\(t\.audit\.events\)/],
    ['side effects', /'side effects',effectsOf\(t\.can\)/],
    ['health', /'health',String\(av\.health/],
    ['checked', /'checked',String\(av\.checkedAt/],
  ]) {
    assert.match(body, binding, `the registry row renders the declared ${label}, not just a label`);
  }
  assert.match(body, /\['cancellation',t\.cancellation===true\?'supported[^:]*:'not supported/,
    'cancellation support and its absence are both stated, so an unsupported tool is not hidden');
  assert.match(body, /effectsOf[\s\S]{0,400}no writes, no spending, no network/,
    'a capability that declares no side effects says so instead of leaving the reader to assume');
  assert.ok(body.includes("['why not'"), 'an unavailable capability has to say why');
  assert.ok(!body.includes('see the list above'),
    'no row may answer a declared field with a pointer to something that is not there');

  // Availability is measured, so a registry read that silently produced zero rows would
  // look like an empty installation rather than the server fault it is.
  assert.match(body, /registry could not be read/i, 'a failed registry read is named as one');
  assert.match(body, /returned no capabilities at all/, 'an empty registry is not presented as normal');

  // The registry is read before the server list, which bails out early when no MCP server
  // is registered — otherwise the seven built-in capabilities would vanish with the server.
  const registryRead = body.indexOf("fetchJson(API+'/api/tools/registry')");
  const serverRead = body.indexOf("fetchJson(API+'/api/mcp/servers')");
  assert.ok(registryRead > 0 && registryRead < serverRead,
    'the registry is read before the MCP server list can short-circuit the screen');

  // MCP tools arrive inside the registry, so the live tool list is kept as a cross-check
  // and must not render the same capability a second time under a second label.
  assert.match(body, /all appear in the registry above/, 'agreement is what gets reported');
  assert.match(body, /are not declared in the registry/, 'disagreement is reported, not swallowed');
  assert.ok(!/list\.append\(statBlock\(String\(t\.server\)/.test(body),
    'advertised tools are not re-rendered as a second card grid beside the registry');
});

test('a deep link reaches the destination it names', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  const script = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));

  // The pane default writes state and the hash, so it must run after the route is read
  // or a deep link like #/tools is rewritten to the workspace default on arrival.
  const boot = script.slice(script.indexOf('function bootShell(){'), script.indexOf('if(document.readyState'));
  assert.ok(boot.length > 40, 'bootShell body is readable');
  const apply = boot.indexOf('applyRoute();');
  const defaultPane = boot.indexOf("activePane='ask';app.dataset.pane='ask'");
  assert.ok(apply > 0 && defaultPane > apply, 'the URL is applied before any pane default is written');
  assert.match(boot, /route\.view==='workspace'&&\(!route\.pane\|\|\(route\.pane==='progress'&&window\.innerWidth<=900\)\)/,
    'with no pane in the URL the chat gets the full width; an explicit Progress link yields only on narrow screens');
  assert.ok(!boot.slice(apply).includes("selectPane('ask')"),
    'the boot default does not call selectPane(), whose focus() would raise the keyboard');
  assert.match(boot, /addEventListener\('hashchange',\(\)=>\{applyRoute\(\)\}\)/,
    'later hash changes still route');
});

test('the Progress pane unifies live evidence, approvals and persisted runs under a strict state ladder', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  const script = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));

  const pane = html.slice(html.indexOf('id="pane-progress"'), html.indexOf('id="pane-files"'));
  assert.match(pane, /id="evi-cols"/, 'the live evidence columns stay in the Progress pane');
  assert.match(pane, /id="evi-approvals"/, 'the approval queue stays in the Progress pane');
  assert.match(pane, /id="evi-runs"/, 'persisted run history joins the same surface instead of a ninth destination');
  assert.match(script, /paintProgressNote\(\);\s*renderApprovals\(\);\s*renderRunHistory\(\);/,
    'a Progress paint renders live evidence, approvals and run history together');

  assert.match(script, /fetchJson\(API\+'\/api\/projects\/'\+encodeURIComponent\(projectId\)\+'\/runs'\)/,
    'run history reads the registered owner-scoped run list endpoint');
  for (const field of ['request_summary', 'failure_summary', 'updated_at', 'created_at',
    'acceptance_criteria_count', 'acceptance_criteria_status', 'preview_expires_at']) {
    assert.ok(script.includes(field), `run history renders the ${field} column the API returns`);
  }
  assert.match(script, /refresh\.onclick=\(\)=>renderRunHistory\(true\)/,
    'Refresh re-reads the endpoint instead of being a decoration');
  assert.match(script, /refresh\.disabled=runHistory\.loading/, 'the refresh control reports its own state');
  assert.match(script, /if\(runHistory\.loading\)return;[\s\S]{0,120}if\(runHistory\.loaded&&!force\)\{paintRunHistory/,
    'evidence repaints reuse the recorded runs instead of refetching on every stream event');
  assert.match(script, /if\(p\.phase==='Planning'\)\{invalidateRunHistory\(\);/,
    'a new build invalidates the cached history');
  assert.match(script, /if\(p\.phase==='Complete'\|\|p\.done\|\|p\.cancelled\|\|p\.paused\|\|p\.error\)invalidateRunHistory\(\);/,
    'a terminal event refreshes the recorded run once');
  assert.match(script, /if\(activeProjectId!==projectId\)return;[\s\S]{0,80}runHistory\.runs=/,
    'a response for a project that is no longer open is discarded');
  assert.match(script, /if\(!host\|\|activeProjectId!==projectId\)return;/,
    'a pane detached by navigation is not painted');
  assert.match(script, /note\.hidden=evidence\.length>0\|\|runHistory\.runs\.length>0;/,
    'the idle note disappears once live evidence or a recorded run exists');
  assert.match(script, /runs\.slice\(0,8\)/, 'the pane bounds how many runs it renders');

  const source = script.slice(script.indexOf('const RUN_STATE_LABELS='), script.indexOf('function invalidateRunHistory'));
  assert.ok(source.length > 500, 'the state ladder is readable in isolation');
  const { runStateOf, RUN_STATE_LABELS } = new Function(source + '\nreturn { runStateOf, RUN_STATE_LABELS };')();
  const run = (status, checkpoint) => ({ id: 'run-1', status, request_summary: 'Build a dashboard', checkpoint });

  assert.equal(runStateOf(run('queued', { phase: 'queued' })).state, 'planned');
  assert.equal(runStateOf(run('running', { phase: 'building' })).state, 'executing');
  assert.equal(runStateOf(run('paused', { phase: 'building' })).state, 'awaiting');
  assert.equal(runStateOf(run('blocked', { phase: 'review' })).state, 'awaiting');
  assert.equal(runStateOf(run('cancelled', { phase: 'packaging' })).state, 'cancelled');
  assert.equal(runStateOf(run('failed', { phase: 'failed' })).state, 'failed');

  // No executed check means the package is implemented, never tested.
  assert.equal(runStateOf(run('completed', { phase: 'completed', review: { status: 'approved' } })).state, 'implemented');

  // A passed check without an approved independent review is test evidence only.
  const passed = { status: 'passed', provider: 'e2b', command: 'npm test', exit_code: 0 };
  const reviewed = { status: 'approved' };
  const unavailable = runStateOf(run('completed', {
    phase: 'completed', checks: passed, review: { status: 'unavailable' },
    acceptance_criteria_status: 'unverified', acceptance_criteria_count: 3,
  }));
  assert.equal(unavailable.state, 'tested');
  assert.match(unavailable.why, /not verification/, 'the label says a passed check alone is not verification');

  // Verified criteria are still not verification when the independent review is missing.
  assert.equal(runStateOf(run('completed', {
    phase: 'completed', checks: passed, review: { status: 'unavailable' },
    acceptance_criteria_status: 'verified', acceptance_criteria_count: 3,
  })).state, 'tested');

  // Approved review plus a passed check still cannot claim Verified while criteria are unverified.
  const partial = runStateOf(run('completed', {
    phase: 'completed', checks: passed, review: reviewed,
    acceptance_criteria_status: 'unverified', acceptance_criteria_count: 3,
  }));
  assert.notEqual(partial.state, 'verified');
  assert.equal(partial.state, 'completed');
  assert.match(partial.why, /Verified only when the criteria/);

  // Only three server-recorded facts reach Verified.
  const verified = runStateOf(run('completed', {
    phase: 'completed', checks: passed, review: reviewed,
    acceptance_criteria_status: 'verified', acceptance_criteria_count: 3,
  }));
  assert.equal(verified.state, 'verified');
  assert.equal(verified.tone, 'ok');
  assert.match(source, /reviewStatus==='approved'&&criteria==='verified'/,
    'Verified requires server-recorded review approval and verified criteria');

  // A failed check outranks a completed run, even when review and criteria claim success.
  const failedCheck = runStateOf(run('completed', {
    phase: 'completed', checks: { status: 'failed', exit_code: 2 }, review: reviewed,
    acceptance_criteria_status: 'verified', acceptance_criteria_count: 3,
  }));
  assert.equal(failedCheck.state, 'failed');

  for (const label of ['Planned', 'Executing', 'Implemented', 'Tested', 'Verified', 'Failed',
    'Awaiting approval', 'Completed', 'Cancelled']) {
    assert.ok(Object.values(RUN_STATE_LABELS).includes(label), `${label} is a declared state label`);
  }
  assert.match(script, /summary\.append\(mk\('span','pill '\+state\.tone,RUN_STATE_LABELS\[state\.state\]\|\|state\.state\)\)/,
    'each run states its ladder position in words, next to a tone');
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

test('the mobile shell keeps the composer above the keyboard and never floats an empty pane over it', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  assert.match(html, /<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content"\/>/,
    'the viewport opts into safe-area insets and keyboard-driven resizing');
  assert.match(html, /#app\{position:fixed;inset:0;height:var\(--app-h,100dvh\)/,
    'the shell is sized by --app-h instead of the layout viewport');
  assert.match(html, /function syncAppViewport\(\)/,
    'the visual viewport is mirrored into --app-h');
  assert.match(html, /window\.visualViewport\.addEventListener\('resize',syncAppViewport\)/,
    'opening and closing the keyboard resizes the shell');
  assert.match(html, /keyboardOpen=!!vv&&window\.innerHeight-height>120/,
    'a keyboard-sized viewport change is recognised');
  assert.match(html, /if\(height>0&&height<window\.innerHeight-1\)document\.documentElement\.style\.setProperty\('--app-h',height\+'px'\);\s*else document\.documentElement\.style\.removeProperty\('--app-h'\);/,
    'a height is pinned only while the keyboard is up, so a missed resize leaves 100dvh in charge instead of a stale snapshot');
  assert.match(html, /#workpane\{position:fixed;inset:0;width:auto;flex:none;height:auto/,
    'a data pane fills the canvas instead of leaving a dead band for a bottom bar');
  assert.doesNotMatch(html, /inset:0 0 var\(--rail-h\) 0/,
    'the pane no longer reserves height for a bottom navigation bar');
  assert.match(html, /route\.view==='workspace'&&\(!route\.pane\|\|\(route\.pane==='progress'&&window\.innerWidth<=900\)\)/,
    'a phone opens on the conversation even when Progress is the desktop default in the URL');
  assert.doesNotMatch(html, /#app\[data-pane="ask"\] \.wp-body\{display:none\}/,
    'Ask no longer mounts an empty pane body');
  assert.doesNotMatch(html, /min\(62%,480px\)/,
    'the old floating 62% sheet is removed');
  assert.match(html, /class="wp-menu"/,
    'the full-screen pane carries its own navigation button');
  assert.match(html, /@media \(pointer:coarse\)\{[\s\S]*?\.wp-tab\{min-height:44px\}/,
    'touch targets have a 44px floor');
});

/* §9 asks the file surface to browse, search, copy and show what actually changed.
   Each of those is a separate claim, so each is pinned to the code that earns it —
   and a change marker is only allowed when the server really compared two archives. */
test('the Files pane searches, groups, copies and marks only real changes', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  const serverSource = await readFile(path.resolve(testDir, '../index.js'), 'utf8');
  const builder = await readFile(path.resolve(testDir, '../projectBuilder.js'), 'utf8');
  const css = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));
  const script = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
  const shell = script.slice(script.indexOf('STAGE B/C/F/G'));

  // Search is a live filter on the path, and an empty result says how many files
  // exist rather than pretending the archive is empty.
  assert.match(shell, /search\.id='file-search';[\s\S]*?setAttribute\('aria-label','Search files by path'\)/,
    'the file search is a labelled input, not a decorative box');
  assert.match(shell, /search\.oninput=\(\)=>paint\(search\.value\.trim\(\)\.toLowerCase\(\)\)/,
    'typing in the search re-renders the list immediately');
  assert.match(shell, /No file path contains "'\+clipText\(search\.value\.trim\(\),48\)\+'"\. '\+files\.length\+' file\(s\) are in the saved archive\./,
    'a search with no match names the query and the real archive size');
  assert.match(shell, /count\.textContent=needle/,
    'the count pill reports how many of the files matched');

  // Structure: paths group under their directory instead of one flat column.
  assert.match(shell, /const dir=path\.includes\(\'\/\'\)\?path\.slice\(0,path\.lastIndexOf\(\'\/\'\)\):'\(root\)'/,
    'files group by their directory');
  assert.match(shell, /mk\('div','files-dir',dir\+' · '/,
    'each directory prints its own heading');

  // Copy is per file and rides the same honest clipboard writer as the panel header.
  assert.match(shell, /copy\.onclick=async\(\)=>\{[\s\S]*?if\(!text\.trim\(\)\)\{flashPanelButton\(copy,'Nothing to copy',true\);return\}[\s\S]*?await writePanelCopy\(text,copy\);/,
    'a file copy reports Copied only after the clipboard write resolved, and says so when there is nothing to copy');
  assert.doesNotMatch(shell, /mk\('button','files-row'\)/,
    'a row is a container, so the copy control is not a button nested inside a button');

  // Modified tracking is only honest against a recorded baseline.
  assert.match(shell, /function changeMark\(path,changed\)\{[\s\S]*?if\(!changed\|\|changed\.baseline!=='previous_archive'\)return null;/,
    'nothing is marked new or changed unless the server compared two archives');
  assert.match(shell, /function filesForChanges\(\)\{[\s\S]*?buildChanges\.projectId===activeProjectId/,
    "one project's change record cannot mark another project's files");
  assert.match(shell, /No file is marked as changed: this build had no earlier saved archive/,
    'the first build of a project says there is nothing to compare against');
  assert.match(shell, /const name=mk\('button','files-open'\);name\.type='button';name\.disabled=true;/,
    'a file the build removed is listed but cannot be opened as if it still existed');
  assert.match(shell, /ZEARN has no file-write endpoint yet, so edits are not possible here/,
    'editing stays explicitly unsupported rather than silently missing');

  // The diff is computed from the two archives, not from what the UI wishes were true.
  assert.match(serverSource, /archive\.changed_files = diffProjectFiles\(previousProjectFiles, projectFiles\);/,
    'the build reports which paths differ from the archive it replaced');
  assert.match(builder, /if \(!before\.size\) return \{ baseline: 'none', added: \[\], modified: \[\], removed: \[\] \};/,
    'a build with no previous archive reports no additions instead of calling every file new');
  assert.match(builder, /else if \(before\.get\(filePath\) !== content\) modified\.push\(filePath\);/,
    'a path is modified only when its bytes actually differ');

  // Touch geometry: a file row and its copy control stay pressable on a phone.
  assert.match(css, /\.files-row\{[^}]*min-height:40px/, 'file rows keep a pressable height');
  assert.match(css, /\.files-copy\{[^}]*min-height:28px/, 'the per-file copy control is not a hairline target');
  assert.match(css, /\.files-search\{[^}]*height:34px/, 'the file search matches the sidebar search height');
  assert.match(css, /\.files-path\{min-width:0;overflow:hidden;text-overflow:ellipsis/,
    'a long path is ellipsised instead of pushing the pane sideways');
});

test('the client build stamps a fresh service worker version', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const config = await readFile(path.resolve(testDir, '../../client/vite.config.js'), 'utf8');
  assert.match(config, /zearn-v\d+-\$\{Date\.now\(\)\.toString\(36\)\}/,
    'the version is generated inside the client build');
  assert.match(config, /writeFileSync\(resolve\(outDir, 'sw\.js'\), sw\)/,
    'the stamped service worker is what lands in dist');
  assert.doesNotMatch(config, /\['manifest\.json', 'sw\.js', '_headers', '_redirects'\]/,
    'sw.js is no longer copied verbatim next to the stamped copy');

  // A committed client/sw.js is still shipped when Pages publishes the folder
  // directly, so it must be a real version, not an unstamped template.
  const sw = await readFile(path.resolve(testDir, '../../client/sw.js'), 'utf8');
  assert.match(sw, /const SW_VERSION = 'zearn-v\d+-[^']+'/, 'the committed worker has a concrete version');
  assert.doesNotMatch(sw, /__BUILD__/, 'the committed worker is not a template the static host cannot stamp');
});

test('the Tools screen reports an audit failure as a failure, never as a clean boundary', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  const serverSource = await readFile(path.resolve(testDir, '../index.js'), 'utf8');

  // A thrown fetch must carry the HTTP status, or the caller cannot tell 403
  // (may not see this) apart from 500 (cannot answer this).
  assert.match(html, /const err=new Error\([^\n]*\);err\.status=r\.status;throw err/,
    'fetchJson keeps the status code on the error it throws');

  // The endpoint answers with the writer counters as well as the rows.
  const routeAt = serverSource.indexOf("app.get('/api/mcp/audit'");
  assert.ok(routeAt > -1, 'the audit route is still registered');
  assert.match(serverSource.slice(routeAt, routeAt + 400), /audit: mcpAuditStatus\(\)/,
    'GET /api/mcp/audit carries the audit writer status alongside the rows');

  const fnAt = html.indexOf('async function executionAuditNotice(host){');
  const auditBlock = html.slice(fnAt, html.indexOf('const SCREENS={', fnAt));
  assert.ok(fnAt > -1 && auditBlock.length > 200, 'the execution-audit notice is present to guard');
  assert.ok(html.indexOf('await executionAuditNotice(body);') < html.indexOf("loadLine('Reading GET /api/mcp/servers…')"),
    'the notice runs before the server list, whose early returns would otherwise hide it');
  assert.match(auditBlock, /const st=d\.audit\|\|\{\},writer=st\.writer\|\|\{\},schema=st\.schema\|\|\{\}/,
    'the notice reads the writer status, not only the rows');
  assert.match(auditBlock, /if\(failed\)\{[\s\S]*?audit\.className='notice warn'/,
    'a failed audit write is shown as a warning, not as a healthy line');
  assert.match(auditBlock, /left no record/, 'lost writes are named as missing records');
  assert.match(auditBlock, /has attempted no audit write, so an empty log here does not prove nothing ran/,
    'a zero-write process cannot present an empty log as evidence of an idle system');
  assert.match(auditBlock, /if\(error\.status===401\|\|error\.status===403\)/,
    'only an authorisation status is called a permission boundary');
  assert.match(auditBlock, /it is not an empty log and not a permission boundary/,
    'a 500 says plainly that the claim is unverified');
  assert.match(auditBlock, /if\(error\.status===401\|\|error\.status===403\)[\s\S]*?is administrator-only[\s\S]*?else\{[\s\S]*?could not be answered/,
    'the boundary wording sits behind the status test and the failure wording is in its else');
  assert.equal((auditBlock.match(/permission boundary/g) || []).length, 2,
    'the phrase appears once for a real boundary and once to deny that a failure is one');
});

test('a finished project summary only states what the build result actually proves', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  const script = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
  const start = script.indexOf('const EXT_NAMES=');
  const end = script.indexOf('function openArtifact(data)');
  assert.ok(start > 0 && end > start, 'the summary helper is readable in isolation');
  const fileExt = (p) => { const m = /\.([A-Za-z0-9]+)$/.exec(String(p || '')); return m ? m[1].toLowerCase() : ''; };
  const { projectSummaryLines } = new Function('fileExt', script.slice(start, end) + '\nreturn { projectSummaryLines };')(fileExt);
  const lines = Object.fromEntries(projectSummaryLines({
    project_files: ['index.html', 'style.css', 'app.js'], execution_checks: { status: 'skipped' }, acceptance_criteria: ['a', 'b'],
  }));
  assert.match(lines.Built, /^3 files/);
  assert.equal(lines['Starts at'], 'index.html');
  assert.match(lines.Checked, /Static validation only/, 'unrun code is never reported as tested');
  assert.match(lines['Not yet verified'], /^2 acceptance criteria/);
  const passed = Object.fromEntries(projectSummaryLines({ project_files: ['a.js'], execution_checks: { status: 'passed' } }));
  assert.match(passed.Checked, /passed/);
  assert.ok(!('Not yet verified' in passed), 'no unverified line when there are no criteria');
});

test('live work steps are driven only by the phase events the server sends', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  const script = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
  const start = script.indexOf('const STEP_LABELS=');
  const end = script.indexOf('function paintWorkSteps');
  assert.ok(start > 0 && end > start, 'the step reducer is readable in isolation');
  const { stepsReduce, stepsFinished } = new Function(script.slice(start, end) + '\nreturn { stepsReduce, stepsFinished };')();
  let s = [];
  s = stepsReduce(s, { phase: 'Planning' }, 1);
  assert.deepEqual(s.map((x) => x.state), ['run']);
  s = stepsReduce(s, { phase: 'Building' }, 2);
  assert.deepEqual(s.map((x) => x.state), ['done', 'run'], 'a new phase closes the previous one');
  s = stepsReduce(s, { phase: 'Execution', checks: { status: 'failed' } }, 3);
  assert.equal(s[2].state, 'fail');
  assert.equal(s[2].detail, 'Checks failed', 'a failed sandbox run is never shown as passed');
  s = stepsReduce(s, { phase: 'Complete' }, 4);
  assert.ok(!s.some((x) => x.state === 'run'), 'nothing is left spinning after Complete');
  assert.equal(stepsReduce([], { phase: 'Run', run_id: 'r1' }, 1).length, 0, 'unknown phases create no step');
  const stopped = stepsReduce(stepsReduce([], { phase: 'Building' }, 1), { cancelled: true, error: 'x' }, 2);
  assert.equal(stopped[0].state, 'stop');
  assert.ok(stepsFinished({ done: true }) && !stepsFinished({ phase: 'Building' }));
});

test('website preview inlines only the build\'s own CSS and JS and leaves external URLs alone', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  const script = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
  const start = script.indexOf('function normBuildPath');
  const end = script.indexOf('let pvDevice=');
  assert.ok(start > 0 && end > start, 'the inliner is readable in isolation');
  const { inlineBuildAssets } = new Function(script.slice(start, end) + '\nreturn { inlineBuildAssets };')();
  const files = [
    { path: 'site/index.html', content: '' },
    { path: 'site/css/style.css', content: 'h1{color:red}</style><b>' },
    { path: 'site/js/app.js', content: 'var a=1;</script><i>' },
  ];
  const src = '<link rel="stylesheet" href="css/style.css"><link rel="stylesheet" href="https://cdn.example/x.css">'
    + '<script src="js/app.js"></script><script src="//evil.example/y.js"></script><script src="missing.js"></script>';
  const out = inlineBuildAssets(src, files, 'site/index.html');
  assert.deepEqual(out.inlined, ['css/style.css', 'js/app.js']);
  assert.ok(out.html.includes('https://cdn.example/x.css'), 'external stylesheets are untouched');
  assert.ok(out.html.includes('//evil.example/y.js') && out.html.includes('missing.js'), 'unknown and external scripts are untouched');
  assert.ok(!/<\/style><b>/.test(out.html) && !/<\/script><i>/.test(out.html), 'file content cannot close its own tag early');
});

test('inline file cards show a type badge, and only offer Open when there is something to open', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  const script = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
  const start = script.indexOf('function artifactCard(spec){');
  const body = script.slice(start, script.indexOf('\n}\n', start));
  assert.match(body, /mk\('span','art-badge',spec\.badge\|\|extBadge\(spec\.name\)\)/, 'every card carries a type badge');
  assert.match(body, /if\(canOpen\)\{[\s\S]{0,80}mk\('button','art-act','Open'\)/, 'the Open button exists only when the file can be opened');
  assert.match(body, /if\(typeof spec\.download==='function'\)/, 'Download exists only when a download is provided');
  assert.ok(!/art-dl[^}]*opacity:0/.test(html), 'Download is visible without hovering, so it works on touch screens');
});

test('ZEARN picks its own mode: the mode strip is gone, auto is the default, and only unmistakable wording changes it', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  const script = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
  assert.doesNotMatch(html, /<div id="modebar"/, 'no row of mode buttons sits above the chat');
  assert.doesNotMatch(html, /class="mode-btn"/, 'no Chat, Code, Debug, Security, Research or Web buttons remain in the markup');
  assert.match(script, /activeMode='auto',autoSpeak=false/, 'a fresh session starts in auto, which is what the server expects');
  assert.match(script, /mode:documentRequest&&buildMode\?'auto':modeFor\(text\)/, 'the request body carries the inferred mode');
  const start = script.indexOf('const MODE_LABELS=');
  const end = script.indexOf('function setMode(m)');
  assert.ok(start > 0 && end > start, 'the inference helper is readable in isolation');
  const make = (mode) => new Function('activeMode', script.slice(start, end) + '\nreturn modeFor;')(mode);
  const auto = make('auto');
  assert.equal(auto('hello there'), 'auto');
  assert.equal(auto('What is the capital of Uganda?'), 'auto', 'a plain question stays auto');
  assert.equal(auto('Run a security review of my login code'), 'security');
  assert.equal(auto('Why does my app keep crashing? TypeError: x is undefined'), 'debug');
  assert.equal(auto('Refactor this function\n```js\nfoo()\n```'), 'code');
  assert.equal(auto('Do deep research on East Africa fintech'), 'research');
  assert.equal(make('code')('hello'), 'code', 'a mode the person picked is never overridden');
});

test('the phone layout follows the Claude app: round top buttons, four bottom icons, a pill composer, and a guest is told to sign in', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  const script = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
  assert.match(html, /<header id="m-top">[\s\S]*?openSidebar\(\)[\s\S]*?mobileSearch\(\)[\s\S]*?mobileNew\(\)/, 'menu, search and new-chat buttons sit on top');
  const nav = html.match(/<nav id="m-nav"[\s\S]*?<\/nav>/);
  assert.ok(nav, 'the bottom icon bar exists');
  assert.equal((nav[0].match(/<button/g) || []).length, 4, 'four icons, like the Claude app');
  assert.match(html, /@media\(max-width:700px\)\{\s*#m-top\{position:fixed/, 'the bar only exists on phone widths');
  assert.match(html, /\.input-row:not\(\.has-text\) \.send-btn\{display:none\}/, 'an empty composer offers voice, a typed one offers send');
  assert.match(script, /if\(!authToken\)\{\s*const guest=mk\('div','home-guest'\)/, 'a guest sees a Sign in prompt instead of "Login required"');
  assert.match(script, /async function homeRecents\(host\)\{\s*if\(!authToken\)return;/, 'a guest never triggers the failing chat request');
});

test('the sidebar is the Claude drawer: New chat, Search, Projects, Your library, Pinned, Recents and a folded More', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  const script = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
  const sidebar = /<div id="sidebar"[\s\S]*?<div class="sb-user"/.exec(html)?.[0] ?? '';
  assert.match(sidebar, /<span class="sb-label">New chat<\/span>/, 'the first action is New chat');
  assert.match(sidebar, /<details class="sb-more" id="sb-more"><summary><span>More<\/span><\/summary>[\s\S]*?data-view="agents"[\s\S]*?data-view="tools"[\s\S]*?<\/details>/, 'Agents, Knowledge, Models and Plugins sit under More');
  assert.match(sidebar, /id="pinned-section"[\s\S]*?Pinned[\s\S]*?id="pinned-list"/, 'there is a Pinned group');
  assert.match(sidebar, />Recents </, 'the history is called Recents');
  assert.doesNotMatch(sidebar, /Customize|Chats and tasks|All conversations/, 'the old section names are gone');
  assert.doesNotMatch(sidebar, /id="theme-btn"/, 'the theme switch lives in the account menu, not the sidebar');
  assert.match(script, /const RECENTS_FIRST=8;/, 'Recents shows eight chats and a Show more button');
  assert.match(script, /pinList\.replaceChildren\(\.\.\.pinned\.map\(c=>convRow\(c,pins\)\)\)/, 'pinned chats are listed in their own group');
});

test('sent pictures are shown fitted in the chat and audio errors name their reason', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.join(testDir, '../../client/index.html'), 'utf8');
  assert.match(html, /function addUserPhoto\(src\)/);
  assert.match(html, /if\(imgData&&!retryState\)addUserPhoto\(/);
  assert.match(html, /\.msg-wrap\.user \.msg-photo\{[^}]*max-width:min\(100%,320px\)[^}]*object-fit:contain/);
  assert.match(html, /Audio playback failed'\+\(ev&&ev\.error/);
});

test('Speak tries the cloud voice first and falls back to the browser voice', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.join(testDir, '../../client/index.html'), 'utf8');
  assert.match(html, /async function zearnCloudSpeak\(text\)/);
  assert.match(html, /fetch\(API\+'\/api\/voice\/speak'/);
  assert.match(html, /zearnCloudSpeak\(t\)\.then\(played=>\{if\(!played\)speakTextBrowser\(t\)\}\)/);
  assert.ok(!/GEMINI|x-goog-api-key/i.test(html), 'no provider keys or headers in the client');
});

test('one chat decides per message between building and chatting', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  const grab = name => html.match(new RegExp(`function ${name}\\([^)]*\\)\\{[\\s\\S]*?\\n\\}`))[0];
  const src = ['isProjectBuildRequest', 'isQuestionNotBuild'].map(grab).join('\n');
  const { build, question } = new Function(`${src}; return { build: isProjectBuildRequest, question: isQuestionNotBuild };`)();
  const wants = t => build(t) && !question(t);
  assert.equal(wants('Build a to-do web app with local storage'), true);
  assert.equal(wants('can you build me a landing page for my shop?'), true);
  assert.equal(wants('how do I build a website?'), false);
  assert.equal(wants('what is a REST api?'), false);
  assert.equal(wants('explain how to create a web app'), false);
  assert.equal(wants('thanks, that was helpful'), false);
  // auto-enabled project mode switches itself off again; a manual toggle pins it
  assert.match(html, /else if\(!wantsBuild&&buildMode&&buildAuto&&text\)\{toggleProjectBuild\(\);\}/);
  assert.match(html, /buildMode=!buildMode;buildAuto=false;/);
  assert.equal(await readFile(path.resolve(testDir, '../index.html'), 'utf8'), html);
});

test('project builds are saved into the chat they were asked in', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  const server = await readFile(path.resolve(testDir, '../index.js'), 'utf8');
  assert.match(html, /task:text,language:'auto',projectId:activeProjectId,conversationId:convId\|\|undefined,/);
  assert.match(server, /buildConversationId/);
  assert.match(server, /SELECT 1 FROM conversations WHERE id=\$1 AND session_id=\$2/, 'only the owner of the conversation can append to it');
  assert.match(server, /INSERT INTO conversation_messages \(conversation_id, role, content\) VALUES \(\$1,'assistant',\$2\)/);
});

test('an attachment alone makes the send arrow appear, and the + menu offers camera, photos and files', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  assert.match(html, /function syncComposerState\(\)\{[^}]*toggle\('has-text',!!t\.value\.trim\(\)\|\|hasAttachment\(\)\)/);
  assert.match(html, /function hasAttachment\(\)\{return !!\(imgData\|\|attachmentText\|\|attachmentFileIds\.length\)\}/);
  assert.match(html, /syncComposerState\(\);\n\}/, 'attaching refreshes the composer state');
  assert.match(html, /id="cam-file" accept="image\/\*" capture="environment"/);
  assert.match(html, /id="photo-file" accept="image\/\*"/);
  assert.match(html, /document\.addEventListener\('paste'/);
  assert.equal(await readFile(path.resolve(testDir, '../index.html'), 'utf8'), html);
});

test('memory is controllable: forget one, forget all, pause', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  const server = await readFile(path.resolve(testDir, '../index.js'), 'utf8');
  const mem = await readFile(path.resolve(testDir, '../memorySystem.js'), 'utf8');
  assert.match(html, /\.\.\.\(memoryEnabled\(\)\?\{\}:\{memory:false\}\)/, 'paused memory is sent with each chat request');
  assert.match(html, /function toggleMemory\(\)/);
  assert.match(html, /method: 'DELETE'/);
  assert.match(server, /req\.body\?\.memory === false\) throw/, 'paused memory is not read into the prompt');
  assert.match(server, /if \(req\.body\?\.memory !== false\) await extractMemoriesFromConversation/, 'paused memory is not written');
  assert.match(server, /app\.delete\('\/api\/memory\/item\/:id', resolveConversationIdentity/);
  assert.match(server, /app\.delete\('\/api\/memory', resolveConversationIdentity/);
  assert.match(mem, /DELETE FROM user_memory WHERE id=\$1 AND session_id=\$2/, 'a memory can only be forgotten by its owner');
  assert.match(mem, /DELETE FROM user_memory WHERE session_id=\$1/);
  assert.equal(await readFile(path.resolve(testDir, '../index.html'), 'utf8'), html);
});

test('a built project opens on its real front page, not on a server script', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  const fn = html.match(/function pickEntryPath\(files\)\{[\s\S]*?\n\}/)[0];
  const pick = new Function(`${fn}; return pickEntryPath;`)();
  const of = (...p) => pick(p.map(x => ({ path: x })));
  assert.equal(of('server.js', 'public/index.html', 'public/app.js', 'package.json'), 'public/index.html');
  assert.equal(of('index.html', 'server.js'), 'index.html');
  assert.equal(of('src/App.jsx', 'web/site/index.html', 'tests/index.html'), 'web/site/index.html');
  assert.equal(of('tests/index.html', 'server.js'), 'server.js', 'test fixtures are never the entry page');
  assert.equal(of('server.js', 'README.md'), 'server.js');
  assert.equal(of(), '');
  assert.match(html, /This project also has a backend \(/, 'the preview says plainly when a backend is not running');
  assert.match(html, /'Download · '\+clipText/, 'the panel menu can download the open file');
  assert.equal(html, await readFile(path.resolve(testDir, '../index.html'), 'utf8'), 'client and server copies match');
});

test('the panel menu can share and print the open file without running anything in it', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  assert.match(html, /async function shareTextFile/);
  assert.match(html, /navigator\.canShare&&navigator\.canShare\(\{files:\[file\]\}\)/, 'share uses the phone share sheet and falls back to a download');
  const print = html.match(/function printTextFile[\s\S]*?\n\}/)[0];
  assert.match(print, /pre\.textContent=text/, 'printed text is inserted as text, never as HTML');
  assert.ok(!/innerHTML/.test(print));
  assert.match(html, /'Print \/ Save as PDF'/);
  assert.match(html, /'Share…'/);
});

test('a dropped connection during a build reconnects to the saved run instead of failing', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  assert.match(html, /try\{chunk=await reader\.read\(\)\}/, 'a cut stream is caught while reading');
  assert.match(html, /recoverBuildRun\(activeRun/, 'the build flow reconnects to the run');
  const fn = html.match(/async function recoverBuildRun\(run,onTick\)\{[\s\S]*?\n\}\nasync function fetchJson/)[0].replace(/async function fetchJson$/, '');
  const run = (responses) => {
    const calls = [];
    const fakeFetch = async (url) => {
      calls.push(url);
      const next = responses.shift();
      if (next === 'throw') throw new TypeError('network error');
      return { status: next.status || 200, ok: (next.status || 200) < 400, json: async () => next.body };
    };
    const real = globalThis.setTimeout;
    const make = new Function('API', 'H', 'fetch', 'setTimeout', `${fn}; return recoverBuildRun;`);
    const timers = (cb) => real(cb, 0);
    return { fn: make('https://x', () => ({}), fakeFetch, timers), calls };
  };
  const t = run(['throw', { body: { status: 'running' } }, { body: { status: 'completed', checkpoint: { phase: 'completed' } } }]);
  const done = await t.fn({ projectId: 'p1', runId: 'r1' }, () => {});
  assert.equal(done.status, 'completed', 'keeps polling through a network blip until the run finishes');
  assert.equal(t.calls[0], 'https://x/api/projects/p1/runs/r1');
  assert.equal((await run([{ body: { status: 'failed', failure_summary: 'boom' } }]).fn({ projectId: 'p', runId: 'r' })).failure_summary, 'boom');
  assert.equal((await run([{ status: 404, body: {} }]).fn({ projectId: 'p', runId: 'r' })).status, 'missing');
  assert.equal((await run([{ status: 401, body: {} }]).fn({ projectId: 'p', runId: 'r' })).status, 'auth');
});
