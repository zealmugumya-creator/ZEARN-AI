/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Polls the owner-scoped durable run record so cancellation works across
 * application instances, not only inside the process that received the POST.
 */
export function monitorProjectRunCancellation({
  query, ownerKey, projectId, runId, controller, intervalMs = 1000,
  onError = () => {},
}) {
  let stopped = false;
  let checking = false;
  const check = async () => {
    if (stopped || checking || controller.signal.aborted) return;
    checking = true;
    try {
      const result = await query(
        `UPDATE zearn_project_runs
         SET lease_expires_at=NOW() + INTERVAL '45 seconds'
         WHERE id=$1 AND owner_key=$2 AND project_id=$3 AND status='running'
         RETURNING status`,
        [runId, ownerKey, projectId]
      );
      if (result.rows[0]?.status === 'running') return;
      const current = await query(
        `SELECT status FROM zearn_project_runs WHERE id=$1 AND owner_key=$2 AND project_id=$3`,
        [runId, ownerKey, projectId]
      );
      if (current.rows[0]?.status === 'cancelled') {
        controller.abort(new DOMException('Project build cancelled by user', 'AbortError'));
        stop();
      } else if (current.rows[0]?.status === 'paused') {
        controller.abort(new DOMException('Project build paused by user', 'AbortError'));
        stop();
      } else if (!current.rows[0]) {
        controller.abort(new DOMException('Project run record no longer exists', 'AbortError'));
        stop();
      }
    } catch (error) {
      onError(error);
    } finally {
      checking = false;
    }
  };
  const timer = setInterval(check, Math.max(250, intervalMs));
  timer.unref?.();
  function stop() {
    if (stopped) return;
    stopped = true;
    clearInterval(timer);
  }
  void check();
  return stop;
}
