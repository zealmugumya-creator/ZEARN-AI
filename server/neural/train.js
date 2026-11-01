/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Router training + honest evaluation. Labels are expert NAMES (not indices) so reordering the registry
 * cannot silently corrupt a dataset. Reports held-out accuracy next to two baselines (majority class and a
 * keyword heuristic) so "the neural net helped" is something you can check, not assume.
 */
import { MLP, mulberry32 } from './mlp.js';
import { createHashingEncoder } from './encoder.js';
import { DEFAULT_EXPERTS } from './router.js';

export function parseJsonl(text) {
  const rows = [];
  for (const [i, line] of text.split('\n').entries()) {
    if (!line.trim()) continue;
    let row;
    try { row = JSON.parse(line); } catch { throw new Error(`Invalid JSON on line ${i + 1}`); }
    if (typeof row.task !== 'string' || typeof row.expert !== 'string') throw new Error(`Line ${i + 1} needs string "task" and "expert".`);
    rows.push({ task: row.task, expert: row.expert });
  }
  return rows;
}

/** Stratified split so every expert appears in validation. */
export function stratifiedSplit(rows, valFraction = 0.25, seed = 11) {
  const r = mulberry32(seed), by = new Map();
  for (const row of rows) { if (!by.has(row.expert)) by.set(row.expert, []); by.get(row.expert).push(row); }
  const train = [], val = [];
  for (const group of by.values()) {
    const g = [...group]; for (let i = g.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [g[i], g[j]] = [g[j], g[i]]; }
    const nVal = group.length >= 4 ? Math.max(1, Math.round(g.length * valFraction)) : 0;
    val.push(...g.slice(0, nVal)); train.push(...g.slice(nVal));
  }
  return { train, val };
}

const KEYWORDS = {
  code: /\b(code|bug|debug|function|class|api|refactor|test|build|react|python|javascript|typescript|sql|compile|stack trace|repo)\b/i,
  research: /\b(research|latest|news|sources?|cite|compare|find|search|look up|current|trend)\b/i,
  reasoning: /\b(prove|derive|plan|strategy|why|trade-?offs?|analy[sz]e|optimi[sz]e|calculate|solve|architecture)\b/i,
};
export function keywordBaseline(task, experts) {
  for (const name of experts) if (KEYWORDS[name]?.test(task)) return name;
  return experts.includes('fast') ? 'fast' : experts[0];
}

export function trainRouter(rows, { experts = DEFAULT_EXPERTS, encoder = createHashingEncoder(), hiddenDim = 64, epochs = 120, lr = 0.01, seed = 1337, valFraction = 0.25, testFraction = 0 } = {}) {
  const names = experts.map(e => e.name);
  const unknown = [...new Set(rows.map(r => r.expert))].filter(n => !names.includes(n));
  if (unknown.length) throw new Error(`Dataset has unknown experts: ${unknown.join(', ')}`);
  if (rows.length < names.length * 4) throw new Error('Too few training examples (need at least 4 per expert).');

  // Optional untouched test set: early stopping selects on `val`, so only `test` gives an unbiased estimate.
  const outer = testFraction > 0 ? stratifiedSplit(rows, testFraction, seed + 1) : { train: rows, val: [] };
  const test = outer.val;
  const { train, val } = stratifiedSplit(outer.train, valFraction);
  const enc = set => set.map(r => encoder.encode(r.task));
  const lab = set => set.map(r => names.indexOf(r.expert));
  const model = new MLP({ inputDim: encoder.dim, hiddenDim, outputDim: names.length, seed });
  const fit = model.fit(enc(train), lab(train), { valX: enc(val), valY: lab(val), epochs, lr, seed });

  const counts = new Map(); for (const r of train) counts.set(r.expert, (counts.get(r.expert) || 0) + 1);
  const majority = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const acc = (set, f) => set.length ? set.filter(r => f(r.task) === r.expert).length / set.length : null;
  const metrics = {
    trainSize: train.length, valSize: val.length,
    trainAccuracy: model.accuracy(enc(train), lab(train)),
    valAccuracy: model.accuracy(enc(val), lab(val)),
    baselines: { majorityClass: acc(val, () => majority), keywordHeuristic: acc(val, t => keywordBaseline(t, names)) },
    epochsRun: fit.history.length,
  };
  if (test.length) {
    const correct = test.filter(r => names[argmax(model.predict(encoder.encode(r.task)))] === r.expert).length;
    metrics.test = { size: test.length, correct, accuracy: correct / test.length, majorityClass: acc(test, () => majority), keywordHeuristic: acc(test, t => keywordBaseline(t, names)) };
  }
  return { model, metrics, artifact: { version: 1, encoder: encoder.name, experts: names, trainedAt: new Date().toISOString(), metrics, model: model.toJSON() } };
}

function argmax(p) { let a = 0; for (let k = 1; k < p.length; k++) if (p[k] > p[a]) a = k; return a; }
