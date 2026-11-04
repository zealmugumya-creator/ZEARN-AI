/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

export const REQUIRED_DATABASE_SCHEMA = Object.freeze({
  tables: Object.freeze([
    'conversations',
    'conversation_messages',
    'chat_turns',
    'zearn_projects',
    'zearn_tasks',
    'zearn_project_runs',
    'zearn_artifacts',
    'zearn_files',
    'zearn_file_associations',
    'zearn_file_extractions',
  ]),
  columns: Object.freeze({
    conversations: Object.freeze([
      'id', 'session_id', 'project_id', 'title', 'created_at', 'updated_at',
    ]),
    conversation_messages: Object.freeze([
      'id', 'conversation_id', 'role', 'content', 'created_at', 'request_id',
    ]),
    chat_turns: Object.freeze([
      'request_id', 'conversation_id', 'session_id', 'payload_hash', 'status',
      'user_content', 'assistant_content', 'model_calls', 'attempts', 'created_at', 'updated_at',
    ]),
    zearn_projects: Object.freeze([
      'id', 'owner_key', 'name', 'description', 'created_at', 'updated_at',
    ]),
    zearn_tasks: Object.freeze([
      'id', 'owner_key', 'project_id', 'title', 'description', 'status', 'priority', 'created_at', 'updated_at',
    ]),
    zearn_project_runs: Object.freeze([
      'id', 'owner_key', 'project_id', 'request_summary', 'specification', 'runtime_profile',
      'status', 'checkpoint', 'failure_summary', 'version', 'started_at', 'finished_at', 'lease_expires_at', 'created_at', 'updated_at',
    ]),
    zearn_artifacts: Object.freeze([
      'id', 'owner_key', 'project_id', 'filename', 'format', 'size_bytes', 'content', 'created_at',
    ]),
    zearn_files: Object.freeze([
      'id', 'owner_key', 'sha256', 'original_name', 'detected_kind', 'media_type', 'size_bytes',
      'content', 'processing_status', 'processing_metadata', 'created_at', 'expires_at',
    ]),
    zearn_file_associations: Object.freeze([
      'id', 'file_id', 'owner_key', 'context_type', 'context_id', 'relative_path', 'purpose', 'created_at',
    ]),
    zearn_file_extractions: Object.freeze([
      'id', 'file_id', 'owner_key', 'processor', 'status', 'extracted_text', 'metadata', 'created_at',
    ]),
  }),
  indexes: Object.freeze([
    'idx_convmsgs_request_role',
    'idx_chat_turns_conversation',
    'idx_conversations_session_updated',
    'idx_convmsgs_conversation',
    'idx_zearn_projects_owner_updated',
    'idx_conversations_project_updated',
    'idx_zearn_tasks_project_status',
    'idx_zearn_project_runs_owner_project_created',
    'idx_zearn_project_runs_lease_expiry',
    'idx_zearn_artifacts_owner_project_created',
    'idx_zearn_files_owner_created',
    'idx_zearn_file_associations_context',
    'idx_zearn_file_extractions_owner_file',
  ]),
});

export function compareDatabaseSchema({ tables = [], columns = [], indexes = [] } = {}) {
  const tableNames = new Set(tables.map((row) => row.table_name));
  const columnNames = new Set(columns.map((row) => `${row.table_name}.${row.column_name}`));
  const indexNames = new Set(indexes.map((row) => row.indexname));

  const missingTables = REQUIRED_DATABASE_SCHEMA.tables.filter((name) => !tableNames.has(name));
  const missingColumns = Object.fromEntries(
    Object.entries(REQUIRED_DATABASE_SCHEMA.columns)
      .map(([table, required]) => [table, required.filter((name) => !columnNames.has(`${table}.${name}`))])
      .filter(([, missing]) => missing.length > 0)
  );
  const missingIndexes = REQUIRED_DATABASE_SCHEMA.indexes.filter((name) => !indexNames.has(name));

  return {
    ok: missingTables.length === 0 && Object.keys(missingColumns).length === 0 && missingIndexes.length === 0,
    missingTables,
    missingColumns,
    missingIndexes,
  };
}
