/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import { createInterface } from 'node:readline';
import { randomInt } from 'node:crypto';

// One long-lived reader for the whole helper run (opening and closing a reader per prompt can leave a Windows
// console not accepting keystrokes, and lets a stray Enter answer the next prompt). Lines typed while no prompt is
// waiting are ignored, so an old Enter can never approve or refuse something it was never meant for.
export function createConsoleConfirm({ input = process.stdin, output = process.stdout, timeoutMs = 60000, makeCode = () => String(randomInt(1000, 10000)) } = {}) {
  const rl = createInterface({ input, output, terminal: Boolean(input.isTTY) });
  let waiting = null;
  rl.on('line', (line) => {
    if (!waiting) return;
    const w = waiting; waiting = null;
    clearTimeout(w.timer);
    const answer = line.trim();
    if (answer === w.code) { output.write('Approved.\n'); w.resolve(true); }
    else { output.write(answer ? 'Wrong code: refused.\n' : 'Refused.\n'); w.resolve(false); }
  });
  rl.on('close', () => { if (waiting) { clearTimeout(waiting.timer); waiting.resolve(false); waiting = null; } });

  const confirm = (description) => new Promise((resolve) => {
    const code = makeCode();
    output.write(`\n=== APPROVAL NEEDED ===\n${description}\nClick this window, type ${code} and press Enter to allow. Press Enter alone to refuse. (${Math.round(timeoutMs / 1000)}s)\n`);
    const timer = setTimeout(() => { waiting = null; output.write('Timed out: refused.\n'); resolve(false); }, timeoutMs);
    waiting = { code, resolve, timer };
    rl.setPrompt('> '); rl.prompt();
  });
  confirm.close = () => rl.close();
  return confirm;
}
