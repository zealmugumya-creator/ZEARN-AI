/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Stack detection and honest preview reporting for generated projects.
 * ZEARN has two preview runtimes: the in-process browser-file preview and the
 * isolated E2B build preview. Neither may claim support the other cannot give,
 * so both messages are composed here from declared configuration rather than a
 * fixed sentence about the weaker runtime.
 */

const PATHS = {
  nextConfig: /^next\.config\.(js|mjs|ts)$/,
  viteConfig: /^vite\.config\.(js|ts|mjs)$/,
  pythonManifest: /^(pyproject\.toml|requirements\.txt|pipfile|setup\.py|environment\.yml)$/,
  entryHtml: /^index\.html$/,
};

function rootPath(file) {
  return String(file?.path || '').replace(/\\/g, '/').replace(/^\.\//, '').toLowerCase();
}

function parseManifest(files) {
  const manifestFile = files.find(file => rootPath(file) === 'package.json');
  if (!manifestFile) return null;
  try { return JSON.parse(String(manifestFile.content)); } catch { return null; }
}

function dependenciesOf(manifest) {
  if (!manifest || typeof manifest !== 'object') return {};
  return { ...(manifest.dependencies || {}), ...(manifest.devDependencies || {}) };
}

/**
 * Classify generated files without executing anything. Order matters: a Vite
 * app usually also carries a start script, and a Next app usually carries a
 * vite dependency only transitively, so the most specific marker wins.
 */
export function detectProjectStack(files = []) {
  const list = Array.isArray(files) ? files.filter(file => typeof file?.path === 'string') : [];
  const paths = list.map(rootPath).filter(Boolean);
  const manifest = parseManifest(list);
  const deps = dependenciesOf(manifest);
  const has = name => Object.hasOwn(deps, name);
  const matches = pattern => paths.some(path => pattern.test(path));
  const declares = name => has(name) ? `package.json declares "${name}"` : null;

  if (has('next')) return stack('next', 'a Next.js application', [declares('next'), matches(PATHS.nextConfig) && 'next.config'].filter(Boolean));
  if (has('vite') || matches(PATHS.viteConfig)) {
    return stack('vite', 'a Vite project', [declares('vite'), matches(PATHS.viteConfig) && 'vite.config'].filter(Boolean));
  }
  if (matches(PATHS.pythonManifest) || paths.some(path => path.endsWith('.py'))) {
    return stack('python', 'a Python project', [paths.find(path => PATHS.pythonManifest.test(path)) || 'a .py source file'].filter(Boolean));
  }
  if (manifest) {
    return stack('node', 'a Node.js project', ['package.json without a supported build tool'].concat(manifest.scripts?.start ? ['scripts.start'] : []).filter(Boolean));
  }
  if (paths.includes('package.json')) {
    return stack('unrecognized', 'a project whose package.json is not valid JSON', ['package.json']);
  }
  if (matches(PATHS.entryHtml)) return stack('static', 'a browser-only static site', ['index.html', ...paths.filter(path => /\.(css|js|mjs)$/.test(path)).slice(0, 1)].filter(Boolean));
  return stack('unrecognized', 'an unidentified project layout', paths.slice(0, 2));
}

function stack(kind, label, evidence) {
  return { kind, label, evidence: Array.isArray(evidence) ? evidence.filter(Boolean) : [] };
}

function clip(value, max) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function sentence(value) {
  return clip(value, 260).replace(/\.+$/, '');
}

function isolatedRuntimeSentence(isolated, kind) {
  if (isolated?.available) {
    return kind === 'vite'
      ? `The isolated ${clip(isolated.provider || 'runtime', 24)} build runtime is configured and can build this project, but ZEARN never starts it automatically because it consumes paid provider seconds and publishes a temporary URL; run the interactive preview from the project's Preview pane to start one for ${Number(isolated.ttlSeconds) > 0 ? Math.round(isolated.ttlSeconds) : 'a bounded'} seconds.`
      : 'The isolated build runtime is configured, but it only builds Vite projects, so it cannot start this stack either.';
  }
  return `The isolated build runtime is not configured on this deployment: ${sentence(isolated?.reason || 'no reason was reported')}.`;
}

/**
 * Explain, in one sentence set, why no preview was issued and what would be
 * needed. `staticError` is the thrown limit breach; when absent the static
 * runtime simply declined the project as non-browser-only.
 */
export function describePreviewFailure({ stack: detected, staticError = null, isolated = null } = {}) {
  const info = detected && typeof detected.kind === 'string' ? detected : stack('unrecognized', 'an unidentified project layout', []);
  const evidence = info.evidence.length ? ` (${clip(info.evidence.slice(0, 2).join('; '), 120)})` : '';
  const detectedSentence = info.kind === 'unrecognized'
    ? 'ZEARN could not identify the project stack from the generated files.'
    : `ZEARN detected ${info.label}${evidence}.`;
  const staticSentence = staticError
    ? `The browser-only preview rejected it: ${sentence(staticError)}.`
    : 'The browser-only preview serves dependency-free files with a root index.html; it never installs packages or runs server code.';
  if (info.kind === 'static') return `${detectedSentence} ${staticSentence}`;
  return `${detectedSentence} ${staticSentence} ${isolatedRuntimeSentence(isolated, info.kind)}`;
}
