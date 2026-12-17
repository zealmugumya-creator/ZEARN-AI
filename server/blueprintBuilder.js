/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * ZEARN's own project builder: complete, tested starter projects assembled from
 * blueprints stored in server/blueprints/. It needs no AI model and no API key,
 * so a build still finishes when every provider is rate-limited or unreachable.
 * Blueprints are real projects whose tests run in CI-style checks; this module
 * only picks one, fills in the name and text, and serialises the files.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'blueprints');

export const BLUEPRINTS = {
  'farm-marketplace': {
    label: 'Farmer marketplace',
    defaultName: 'Farmers Market',
    tagline: 'Fresh produce, straight from the farm.',
    summary: 'Accounts for farmers and buyers, product listings with stock, search, a basket, orders with stock control, and farmer order management. Node.js API with a JSON-file database and a responsive website.',
    criteria: [
      'Farmers and buyers can register and sign in; passwords are stored hashed',
      'Farmers can add, edit and remove only their own products',
      'Buyers can search products, build a basket and place an order',
      'Placing an order reduces stock and refuses to oversell',
      'Farmers can see orders for their produce and update their status',
      'Data survives a server restart',
    ],
  },
  'todo-app': {
    label: 'To-do app',
    defaultName: 'To-Do List',
    tagline: 'A simple to-do list.',
    summary: 'Add, complete, delete and filter tasks. Saves in the browser. Pure logic module with tests.',
    criteria: [
      'A task can be added from the input field',
      'A task can be marked done and un-done',
      'A task can be deleted',
      'Empty or whitespace-only input creates no task',
      'Tasks can be filtered All, Active and Completed',
      'Tasks persist across page refreshes',
    ],
  },
  'business-site': {
    label: 'Business website',
    defaultName: 'Our Business',
    tagline: 'Friendly, reliable service you can count on.',
    summary: 'Responsive single-page business website: hero, about, services and a validated contact form.',
    criteria: [
      'The page has hero, about, services and contact sections',
      'The layout adapts to phone, tablet and desktop widths',
      'The contact form validates name, email and message',
      'Valid enquiries are saved and the visitor sees a confirmation',
    ],
  },
};

/** Pure: which blueprint fits this request, or null when none does. */
export function selectBlueprint(task) {
  const t = String(task || '').toLowerCase();
  if (/\b(farm|farmer|farmers|agri\w*|produce|harvest|crop)\b/.test(t) && /\b(website|web ?site|web ?app|app|platform|market\w*|shop|store|backend|marketplace)\b/.test(t)) return 'farm-marketplace';
  if (/\b(marketplace|online (shop|store))\b/.test(t)) return 'farm-marketplace';
  if (/\bto-?do\b|\btask (list|manager|app)\b|\btodo\b/.test(t)) return 'todo-app';
  if (/\b(website|web ?site|landing page|portfolio|business site|home ?page)\b/.test(t)) return 'business-site';
  return null;
}

/** A safe display name: letters, digits, spaces and a few separators only. */
export function deriveName(task, fallback) {
  const quoted = String(task || '').match(/\b(?:called|named|name it)\s+["'“”]?([A-Za-z0-9][A-Za-z0-9 &'-]{1,38}?)["'“”]?(?=\s+(?:for|with|that|which|and|to|using|in|on)\b|[.,;:!?"'“”]|$)/i);
  const raw = quoted ? quoted[1] : fallback;
  return raw.replace(/[^A-Za-z0-9 &'-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40) || fallback;
}
const slugify = name => name.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'zearn-project';

function listFiles(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listFiles(full, base);
    return [path.relative(base, full).split(path.sep).join('/')];
  });
}

/**
 * Build the files for a request. Returns null when no blueprint fits.
 * `files` is [{ path, content }] ready for validateProjectFiles().
 */
export function buildBlueprintProject(task) {
  const id = selectBlueprint(task);
  if (!id) return null;
  const meta = BLUEPRINTS[id];
  const name = deriveName(task, meta.defaultName);
  const tokens = {
    NAME: name, SLUG: slugify(name), TAGLINE: meta.tagline,
    ABOUT: `${name} is a small team that cares about doing the work properly. Tell us what you need and we will reply with a clear plan and price.`,
    SERVICE_1: 'Consultation', SERVICE_2: 'Delivery', SERVICE_3: 'Support',
  };
  const dir = path.join(ROOT, id);
  const files = listFiles(dir).sort().map(rel => ({
    path: rel,
    content: fs.readFileSync(path.join(dir, rel), 'utf8').replace(/\{\{([A-Z0-9_]+)\}\}/g, (m, key) => tokens[key] ?? m),
  }));
  const brief = [
    `# ${name} - project brief`,
    '',
    `Built from ZEARN's "${meta.label}" blueprint, without an AI model or API key.`,
    '',
    `## What it does`,
    meta.summary,
    '',
    '## Files',
    ...files.map(f => `- ${f.path}`),
    '',
    '## Acceptance criteria',
    ...meta.criteria.map((c, i) => `${i + 1}. ${c}`),
  ].join('\n');
  return { id, label: meta.label, name, brief, criteria: meta.criteria, files };
}

/** Same ### FILE format the model path produces, so the rest of the pipeline is unchanged. */
export function serializeProjectFiles(files) {
  return files.map(f => `### FILE: ${f.path}\n\`\`\`\`\`\n${f.content.replace(/\n$/, '')}\n\`\`\`\`\`\n`).join('\n');
}
