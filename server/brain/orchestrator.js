/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN brain: bounded plan → execute → verify → repair loop.
 *
 *  - Emits events as an async generator (the API streams them over SSE).
 *  - "completed" is emitted ONLY when verifier.verify() passes on fresh evidence. There is no other path.
 *  - Every loop is bounded: total steps, repair attempts, wall-clock deadline, and no-progress detection.
 *  - Risky commands need a human approval callback; without one they are not run.
 */
import { createState, Phase, changedFiles, tail } from './state.js';
import { createPlanner, parsePlan, fallbackPlan } from './planner.js';
import { createExecutor } from './executor.js';
import { verify, failureSignature } from './verifier.js';

const CHECK_KINDS = new Set(['install', 'build', 'test']);

export function createBrain({ llmCall, sandbox, approve = null, memory = null, limits = {}, seedFiles = [], onOutcome = null } = {}) {
  if (typeof llmCall !== 'function') throw new TypeError('llmCall is required.');
  if (!sandbox) throw new TypeError('sandbox is required.');

  async function* run(task, { signal, routing = null } = {}) {
    const state = createState({ task, limits });
    state.routing = routing;
    const llm = async (prompt, meta = {}) => {
      const r = await llmCall(prompt, meta);
      const text = typeof r === 'string' ? r : r.text;
      state.llmCalls.push({ purpose: meta.purpose || 'general', provider: typeof r === 'string' ? 'unknown' : r.provider });
      return text;
    };
    const planner = createPlanner({ llmCall: llm, maxSteps: state.limits.maxPlanSteps });
    const executor = createExecutor({ sandbox, approve });
    const cancelled = () => signal?.aborted === true;
    const overDeadline = () => Date.now() - state.startedAt > state.limits.deadlineMs;
    const emit = (event, data = {}) => ({ event, runId: state.runId, phase: state.phase, ...data });

    try {
      await sandbox.start();
      yield emit('started', { task: state.task });

      for (const f of seedFiles) await sandbox.writeFile(f.path, f.content);
      const listing = await sandbox.listFiles('.');
      state.memoryHints = memory ? memory.hints(state.task) : [];
      yield emit('understood', { files: listing.length, memoryHints: state.memoryHints });

      state.phase = Phase.PLAN;
      const planned = await planner.plan({ task: state.task, listing, hints: state.memoryHints });
      state.plan = planned.steps;
      yield emit('planned', { source: planned.source, reason: planned.reason, rejected: planned.rejected, steps: state.plan.map(s => ({ id: s.id, description: s.description, tool: s.tool })) });

      state.phase = Phase.EXECUTE;
      yield* runSteps(state.plan, 'step');

      state.phase = Phase.VERIFY;
      let evidence = verify(state);
      state.evidence = evidence;
      yield emit('verified', { evidence });

      let lastSig = null;
      while (!evidence.passed && !cancelled() && !overDeadline()) {
        if (state.repairAttempts >= state.limits.maxRepairAttempts) break;
        const sig = failureSignature(evidence);
        if (sig === lastSig) { yield emit('no_progress', { signature: sig }); break; }
        lastSig = sig;

        state.repairAttempts += 1;
        state.phase = Phase.DEBUG;
        yield emit('repair_started', { attempt: state.repairAttempts, failures: evidence.failures });

        const repair = await repairPlan(state, evidence, llm);
        yield emit('repair_planned', { source: repair.source, steps: repair.steps.map(s => ({ id: s.id, description: s.description, tool: s.tool })) });
        yield* runSteps(repair.steps, 'repair_step');

        state.phase = Phase.VERIFY;
        evidence = verify(state);
        state.evidence = evidence;
        yield emit('reverified', { evidence, attempt: state.repairAttempts });
      }

      if (cancelled()) { state.phase = Phase.CANCELLED; yield emit('cancelled'); }
      else if (evidence.passed) {
        state.phase = Phase.DONE;
        state.report = buildReport(state);
        memory?.record({ task: state.task, outcome: 'passed', repairs: state.repairAttempts });
        onOutcome?.({ success: true, repairs: state.repairAttempts });
        yield emit('completed', { report: state.report, changedFiles: changedFiles(state), routing: state.routing, llmCalls: state.llmCalls });
      } else {
        state.phase = Phase.FAILED;
        memory?.record({ task: state.task, outcome: 'failed', failure: evidence.failures[0], repairs: state.repairAttempts });
        onOutcome?.({ success: false, repairs: state.repairAttempts });
        yield emit('failed', {
          reason: overDeadline() ? 'deadline exceeded' : state.repairAttempts >= state.limits.maxRepairAttempts ? 'repair budget exhausted' : 'unrecoverable verification failure',
          failures: evidence.failures, changedFiles: changedFiles(state), llmCalls: state.llmCalls,
        });
      }
    } catch (error) {
      state.phase = Phase.FAILED;
      yield emit('failed', { reason: `internal error: ${error.message}`, failures: [error.message], changedFiles: changedFiles(state) });
    } finally {
      try { await sandbox.stop(); } catch { /* sandbox TTL is the fallback */ }
    }

    // Local generator: shares closure state; yields step events; stops a plan at the first failed check.
    async function* runSteps(steps, eventName) {
      for (const step of steps) {
        if (cancelled() || overDeadline()) return;
        if (state.stepsExecuted >= state.limits.maxTotalSteps) { state.errors.push('Total step budget exhausted.'); return; }
        state.stepsExecuted += 1;
        yield emit(`${eventName}_start`, { step: { id: step.id, description: step.description, tool: step.tool } });
        const r = await executor.execute(state, step);
        yield emit(`${eventName}_done`, {
          stepId: step.id, status: step.status, ok: r.ok, exitCode: r.exitCode,
          needsApproval: !!r.needsApproval, blocked: !!r.blocked,
          stdoutPreview: String(r.stdout ?? '').slice(0, 400), stderrPreview: String(r.stderr ?? '').slice(0, 400),
        });
        if (r.needsApproval) { state.phase = Phase.WAITING_FOR_APPROVAL; yield emit('waiting_for_approval', { command: step.arguments.command, reason: r.reason }); state.phase = Phase.EXECUTE; }
        if (!r.ok && step.tool === 'run_command' && CHECK_KINDS.has(r.kind)) return; // stop at first failed install/build/test
      }
    }
  }

  return { run };
}

async function repairPlan(state, evidence, llm) {
  const written = [...state.written.entries()].slice(-6).map(([p, v]) => `--- ${p}\n${tail(v.content, 1500)}`).join('\n');
  const prompt = `Verification failed. Fix ONLY these failures; do not rewrite unrelated files.
Failures:
${evidence.failures.join('\n\n')}

Files you wrote (latest):
${written || '(none)'}

Return ONLY a JSON array of steps: [{"description","tool","arguments"}] using read_file, write_file, list_files, run_command.
Read a file before editing it. End with the build/test command that failed so the result is re-checked.`;
  try {
    const { steps, rejected } = parsePlan(await llm(prompt, { purpose: 'repair' }), { maxSteps: state.limits.maxPlanSteps });
    if (steps.length) return { steps, source: 'model', rejected };
  } catch { /* fall through to deterministic re-check */ }
  const rerun = [...state.commands].reverse().find(c => c.kind === 'build' || c.kind === 'test');
  const steps = rerun
    ? parsePlan(JSON.stringify([{ description: `Re-run \`${rerun.command}\``, tool: 'run_command', arguments: { command: rerun.command } }])).steps
    : fallbackPlan([]);
  return { steps, source: 'fallback' };
}

export function buildReport(state) {
  const e = state.evidence;
  const lines = [
    `# Completion report — ${state.runId}`, '',
    `**Task:** ${state.task}`,
    `**Result:** verified (${Object.entries(e.checks).filter(([, c]) => c.ran).map(([k, c]) => `${k}: ${c.passed ? 'pass' : 'fail'}`).join(', ')})`,
    `**Repair attempts:** ${state.repairAttempts}`,
    `**Models used:** ${[...new Set(state.llmCalls.map(c => c.provider))].join(', ') || 'none'}`, '',
    '## Commands executed',
    ...state.commands.map(c => `- \`${c.command}\` → exit ${c.exitCode}${c.timedOut ? ' (timed out)' : ''}`), '',
    '## Files written',
    ...(changedFiles(state).map(f => `- ${f}`)),
  ];
  return lines.join('\n');
}
