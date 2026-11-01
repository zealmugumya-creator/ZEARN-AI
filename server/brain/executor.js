/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN brain: executor. Runs exactly one validated step and records the REAL result in state.
 * Nothing here decides success; that is the verifier's job.
 */
import { classifyCommand, commandKind, validateStepArguments } from './tools.js';
import { nextSeq, tail } from './state.js';

export function createExecutor({ sandbox, approve = null }) {
  return {
    /** → { ok, skipped?, needsApproval?, blocked?, kind?, ...result } */
    async execute(state, step) {
      step.attempts = (step.attempts || 0) + 1;
      let args;
      try { args = validateStepArguments(step.tool, step.arguments); }
      catch (e) { return fail(state, step, `Invalid arguments: ${e.message}`); }

      try {
        if (step.tool === 'read_file') {
          const content = await sandbox.readFile(args.path);
          state.read.set(args.path, { content, seq: nextSeq(state) });
          return ok(step, { stdout: tail(content, state.limits.outputTailChars), path: args.path });
        }
        if (step.tool === 'write_file') {
          await sandbox.writeFile(args.path, args.content);
          state.written.set(args.path, { content: args.content, seq: nextSeq(state) });
          return ok(step, { path: args.path, bytes: Buffer.byteLength(args.content) });
        }
        if (step.tool === 'list_files') {
          const files = await sandbox.listFiles(args.path);
          return ok(step, { files, stdout: files.join('\n') });
        }
        if (step.tool === 'run_command') {
          const policy = classifyCommand(args.command);
          if (policy.decision === 'block') {
            step.status = 'blocked';
            state.errors.push(`Blocked command (${policy.reason}): ${args.command.slice(0, 120)}`);
            return { ok: false, blocked: true, reason: policy.reason, exitCode: 1, stderr: `Blocked: ${policy.reason}` };
          }
          if (policy.decision === 'approve') {
            const approved = approve ? await approve({ command: args.command, reason: policy.reason, runId: state.runId }) : false;
            if (!approved) {
              step.status = 'awaiting_approval';
              return { ok: false, needsApproval: true, reason: policy.reason, exitCode: 1, stderr: `Needs approval: ${policy.reason}` };
            }
          }
          const r = await sandbox.run(args.command, { timeoutS: args.timeout_s ?? state.limits.commandTimeoutS });
          const record = {
            command: args.command, kind: commandKind(args.command), exitCode: r.exitCode, timedOut: !!r.timedOut,
            stdout: tail(r.stdout, state.limits.outputTailChars), stderr: tail(r.stderr, state.limits.outputTailChars),
            seq: nextSeq(state),
          };
          state.commands.push(record);
          step.status = r.exitCode === 0 && !r.timedOut ? 'done' : 'failed';
          step.result = { exitCode: r.exitCode };
          if (step.status === 'failed') state.errors.push(`\`${args.command}\` exited ${r.exitCode}${r.timedOut ? ' (timed out)' : ''}: ${record.stderr.slice(-400) || record.stdout.slice(-400)}`);
          return { ok: step.status === 'done', kind: record.kind, ...record };
        }
        return fail(state, step, `Unknown tool: ${step.tool}`);
      } catch (e) {
        return fail(state, step, e.message);
      }
    },
  };
}

function ok(step, extra) { step.status = 'done'; step.result = { ok: true }; return { ok: true, exitCode: 0, ...extra }; }
function fail(state, step, message) {
  step.status = 'failed'; step.result = { ok: false, error: message };
  state.errors.push(`Step ${step.id} (${step.tool}) failed: ${message}`);
  return { ok: false, exitCode: 1, stderr: message };
}
