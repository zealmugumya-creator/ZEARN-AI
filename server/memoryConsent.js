/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

const EXPLICIT_MEMORY_REQUEST = /\b(remember this|remember that|please remember|for this test,? remember|keep this in mind|keep that in mind|save this to memory|store this in memory)\b/i;

export function explicitlyRequestsMemory(message) {
  return typeof message === 'string' && EXPLICIT_MEMORY_REQUEST.test(message);
}
