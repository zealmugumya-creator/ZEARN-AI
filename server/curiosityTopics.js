/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Keep model-generated research topics bounded and deduplicated before they
 * enter ZEARN's autonomous research queue.
 */
export function mergeCuriosityQuestions(queue, candidates, { maxAdd = 2, maxQueue = 50 } = {}) {
  const safeMaxAdd = Math.max(0, Math.min(8, Math.floor(Number(maxAdd) || 0)));
  const safeMaxQueue = Math.max(1, Math.min(50, Math.floor(Number(maxQueue) || 50)));
  const current = (Array.isArray(queue) ? queue : [])
    .filter(item => typeof item === 'string')
    .map(item => item.trim().replace(/\s+/g, ' '))
    .filter(item => item.length >= 3 && item.length <= 200);
  const seen = new Set(current.map(item => item.toLocaleLowerCase()));
  const additions = [];

  for (const candidate of Array.isArray(candidates) ? candidates : []) {
    if (additions.length >= safeMaxAdd) break;
    if (typeof candidate !== 'string' || /[\u0000-\u001f\u007f]/.test(candidate)) continue;
    const topic = candidate.trim().replace(/\s+/g, ' ');
    if (topic.length < 3 || topic.length > 200) continue;
    const key = topic.toLocaleLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    additions.push(topic);
  }

  return [...current, ...additions].slice(-safeMaxQueue);
}
