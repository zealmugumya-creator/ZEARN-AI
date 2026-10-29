/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

export function normalizeVisionResponse(result, mode, timestamp = new Date().toISOString()) {
  if (result && typeof result === 'object' && result.provider === 'offline') {
    return {
      error: result.response || 'No vision-capable provider could analyze this image',
      mode,
      provider: result.provider,
      actualModel: null,
    };
  }

  const raw = typeof result === 'string' ? result : result?.response;
  if (!raw) return { error: 'Vision model returned an empty response', mode };
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  const provider = typeof result === 'object' ? result.provider || null : null;
  if (!jsonMatch) return { description: raw, mode, parsed: false, provider };
  try {
    return { ...JSON.parse(jsonMatch[0]), mode, parsed: true, timestamp, provider };
  } catch {
    return { description: raw, mode, parsed: false, provider };
  }
}
