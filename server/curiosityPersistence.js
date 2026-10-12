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
}) {
  await queryFn(
    `INSERT INTO curiosity_log (question, answer, facts_learned, source, status, error_message)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      String(question).slice(0, 500),
      String(answer).slice(0, 500),
      Math.max(0, Number(factsLearned) || 0),
      sources.map(source => source.url).filter(Boolean).join('\n').slice(0, 2000),
      status,
      String(error).slice(0, 500) || null,
    ]
  );
}
