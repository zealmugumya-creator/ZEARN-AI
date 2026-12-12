/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Approval over stdio, for when the phone helper runs hidden inside the ZEARN desktop app.
 * The helper prints one line:  ZEARN_APPROVAL {"id":N,"description":"...","timeoutMs":60000}
 * The desktop app (Rust) shows a NATIVE Windows dialog and answers on stdin:  {"id":N,"approved":true}
 * Only a strict `approved: true` for an id this process issued approves anything. Wrong ids, bad JSON, extra
 * lines, a closed pipe or a timeout all mean "refused", so nothing can approve an action it was not shown for.
 */
import { createInterface } from 'node:readline';

export const APPROVAL_PREFIX = 'ZEARN_APPROVAL ';

export function createStdioConfirm({ input = process.stdin, output = process.stdout, timeoutMs = 60000 } = {}) {
  const rl = createInterface({ input });
  const pending = new Map();
  let seq = 0;
  rl.on('line', (line) => {
    let msg; try { msg = JSON.parse(line); } catch { return; }
    if (!msg || typeof msg.id !== 'number') return;
    const p = pending.get(msg.id);
    if (!p) return;
    pending.delete(msg.id); clearTimeout(p.timer);
    p.resolve(msg.approved === true);
  });
  rl.on('close', () => { for (const [, p] of pending) { clearTimeout(p.timer); p.resolve(false); } pending.clear(); });

  const confirm = (description) => new Promise((resolve) => {
    const id = ++seq;
    const timer = setTimeout(() => { pending.delete(id); resolve(false); }, timeoutMs);
    pending.set(id, { resolve, timer });
    output.write(`${APPROVAL_PREFIX}${JSON.stringify({ id, description: String(description).slice(0, 1000), timeoutMs })}\n`);
  });
  confirm.close = () => rl.close();
  return confirm;
}
