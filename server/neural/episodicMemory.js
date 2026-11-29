/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Episodic run memory: remembers how earlier similar tasks ended and turns that into short planner hints
 * ("a similar task failed at X"). It is plain embedding similarity over stored episodes — no pretend
 * neural compression. A learned sequence model is only worth adding once there is a training signal
 * (logged run outcomes) to train it on.
 *
 * Stores task text locally (by default in memory only). Never store secrets or user identifiers here.
 */
import { createHashingEncoder, cosine } from './encoder.js';

export function createEpisodicMemory({ encoder = createHashingEncoder(), capacity = 500, minSimilarity = 0.35 } = {}) {
  const episodes = [];
  return {
    record({ task, outcome, failure = '', repairs = 0 }) {
      episodes.push({ task: String(task).slice(0, 500), outcome, failure: String(failure).split('\n')[0].slice(0, 300), repairs, vec: encoder.encode(task), at: Date.now() });
      if (episodes.length > capacity) episodes.shift();
    },
    recall(task, k = 3) {
      const q = encoder.encode(task);
      return episodes.map(e => ({ e, s: cosine(q, e.vec) })).filter(x => x.s >= minSimilarity).sort((a, b) => b.s - a.s).slice(0, k).map(x => ({ ...x.e, similarity: x.s, vec: undefined }));
    },
    hints(task, k = 3) {
      return this.recall(task, k).map(e => e.outcome === 'failed'
        ? `A similar task ("${e.task.slice(0, 80)}") failed: ${e.failure || 'verification did not pass'}. Avoid repeating that approach.`
        : `A similar task ("${e.task.slice(0, 80)}") passed after ${e.repairs} repair(s).`);
    },
    get size() { return episodes.length; },
    toJSON() { return episodes.map(({ vec, ...rest }) => rest); },
  };
}
