/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

// Train the neural task router from a JSONL dataset of {"task","expert"} rows.
// Usage: node scripts/train-router.mjs [dataset.jsonl] [out.json]
// Prints held-out accuracy next to a majority-class and keyword baseline. Writes a JSON artifact.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseJsonl, trainRouter } from '../neural/train.js';

const [dataset = 'neural/data/router-seed.jsonl', out = 'neural/data/router-model.json'] = process.argv.slice(2);
const { metrics, artifact } = trainRouter(parseJsonl(readFileSync(dataset, 'utf8')));
console.log(JSON.stringify(metrics, null, 2));
writeFileSync(out, JSON.stringify(artifact));
console.log(`Saved ${out}`);
