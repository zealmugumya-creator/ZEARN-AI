/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Append-only record of what ZEARN attempted and what verifiably happened. This is the ground truth the rest
 * of the self-knowledge layer learns from. `success` must come from the verifier (real exit codes), never from
 * a model's opinion. `forecast` is ZEARN's own predicted success probability, recorded BEFORE the attempt.
 */
export function createOutcomeLog({ capacity = 5000 } = {}) {
  const rows = [];
  return {
    record({ capability, expert = null, task = '', success, forecast = null, repairs = 0, at = Date.now() }) {
      if (typeof capability !== 'string' || !capability) throw new TypeError('capability is required.');
      if (typeof success !== 'boolean') throw new TypeError('success must be a boolean from the verifier.');
      if (forecast !== null && !(forecast >= 0 && forecast <= 1)) throw new RangeError('forecast must be in [0,1].');
      rows.push({ capability, expert, task: String(task).slice(0, 500), success, forecast, repairs, at });
      if (rows.length > capacity) rows.shift();
    },
    all() { return rows.slice(); },
    get size() { return rows.length; },
  };
}
