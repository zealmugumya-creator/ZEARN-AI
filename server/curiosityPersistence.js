/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

export async function recordCuriosityAttempt(queryFn, {
  question,
  answer = '',
  factsLearned = 0,
  sources = [],
  status = 'completed',
  error = '',
  extractionMode = 'not_run',
  providerReported = '',
  durationMs = 0,
  sourceCount = sources.length,
  factsExtracted = 0,
}) {
  await queryFn(
    `INSERT INTO curiosity_log
       (question, answer, facts_learned, source, status, error_message,
        extraction_mode, provider_reported, duration_ms, source_count, facts_extracted)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      String(question).slice(0, 500),
      String(answer).slice(0, 500),
      Math.max(0, Number(factsLearned) || 0),
      sources.map(source => source.url).filter(Boolean).join('\n').slice(0, 2000),
      status,
      String(error).slice(0, 500) || null,
      ['model', 'extractive', 'not_run'].includes(extractionMode) ? extractionMode : 'not_run',
      String(providerReported).replace(/[^a-zA-Z0-9 _().:-]/g, '').slice(0, 80) || null,
      Math.min(24 * 60 * 60 * 1000, Math.max(0, Math.floor(Number(durationMs) || 0))),
      Math.min(5, Math.max(0, Math.floor(Number(sourceCount) || 0))),
      Math.min(10000, Math.max(0, Math.floor(Number(factsExtracted) || 0))),
    ]
  );
}

export function getCuriosityPersistenceStatus({ extractionMode, saved, persistenceFailures }) {
  if (persistenceFailures > 0) return saved > 0 ? 'partial_persistence' : 'persistence_error';
  return extractionMode === 'extractive' ? 'completed_extractive' : 'completed';
}
