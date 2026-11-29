/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

const ACTIONS = new Set(['mcp', 'sandbox', 'device']);

export class ActionPolicyError extends Error {
  constructor(code, message, status = 503) {
    super(message);
    this.name = 'ActionPolicyError';
    this.code = code;
    this.status = status;
  }
}

/** Read the shared switch immediately before an action. Missing storage fails closed. */
export async function assertActionAllowed(query, action) {
  if (typeof query !== 'function') throw new TypeError('The action policy needs a database query function.');
  if (!ACTIONS.has(action)) throw new TypeError('Unsupported action policy category.');
  let result;
  try {
    result = await query("SELECT actions_paused, pause_reason FROM zearn_action_policy WHERE policy_key='global' LIMIT 1");
  } catch {
    throw new ActionPolicyError('policy_unavailable', 'ZEARN action controls are unavailable.', 503);
  }
  const row = result.rows?.[0];
  if (!row) throw new ActionPolicyError('policy_unavailable', 'ZEARN action controls are not initialized.', 503);
  if (row.actions_paused === true) {
    throw new ActionPolicyError('actions_paused', `ZEARN ${action} actions are paused.`, 423);
  }
  return { allowed: true, action };
}

export function createActionPolicyMiddleware(query, action) {
  return async function actionPolicyMiddleware(_req, res, next) {
    try {
      await assertActionAllowed(query, action);
      return next();
    } catch (error) {
      const status = error instanceof ActionPolicyError ? error.status : 503;
      return res.status(status).json({
        error: error instanceof ActionPolicyError ? error.message : 'ZEARN action controls are unavailable.',
        code: error.code || 'policy_unavailable',
      });
    }
  };
}

export async function setGlobalActionPause(query, { paused, updatedBy, reason = null } = {}) {
  if (typeof query !== 'function') throw new TypeError('The action policy needs a database query function.');
  if (typeof paused !== 'boolean') throw new TypeError('paused must be a boolean.');
  if (typeof updatedBy !== 'string' || !updatedBy.trim() || updatedBy.length > 240) throw new TypeError('A verified operator is required.');
  const pauseReason = paused && typeof reason === 'string' && /^[a-z0-9_-]{1,48}$/i.test(reason) ? reason : null;
  const result = await query(
    `UPDATE zearn_action_policy
     SET actions_paused=$1, pause_reason=$2, updated_by=$3, updated_at=NOW()
     WHERE policy_key='global'
     RETURNING policy_key, actions_paused, pause_reason, updated_by, updated_at`,
    [paused, pauseReason, updatedBy.trim()],
  );
  if (!result.rows?.[0]) throw new ActionPolicyError('policy_unavailable', 'ZEARN action controls are not initialized.', 503);
  return result.rows[0];
}

export async function getGlobalActionPause(query) {
  if (typeof query !== 'function') throw new TypeError('The action policy needs a database query function.');
  try {
    const result = await query(
      `SELECT policy_key, actions_paused, pause_reason, updated_by, updated_at
       FROM zearn_action_policy WHERE policy_key='global' LIMIT 1`,
    );
    if (!result.rows?.[0]) throw new ActionPolicyError('policy_unavailable', 'ZEARN action controls are not initialized.', 503);
    return result.rows[0];
  } catch (error) {
    if (error instanceof ActionPolicyError) throw error;
    throw new ActionPolicyError('policy_unavailable', 'ZEARN action controls are unavailable.', 503);
  }
}
