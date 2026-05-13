/// <reference types="vite/client" />
// All communication with the backend goes through here
const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';
const ADMIN_TOKEN = import.meta.env.VITE_ADMIN_TOKEN || '';
async function request(path: string, options: RequestInit = {}) {
  const res = await fetch(`${API}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Network error' }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}
async function adminRequest(path: string, options: RequestInit = {}) {
  return request(path, {
    ...options,
    headers: { 'x-admin-token': ADMIN_TOKEN, ...((options.headers as Record<string, string>) || {}) },
  });
}
// ── Conversations ──────────────────────────────────────────────────────────
export const api = {
  // Get all conversations
  getConversations: () => request('/conversations'),
  // Get one conversation with its messages
  getConversation: (id: string) => request(`/conversations/${id}`),
  // Create a new conversation
  createConversation: (title?: string) =>
    request('/conversations', { method: 'POST', body: JSON.stringify({ title }) }),
  // Rename a conversation
  renameConversation: (id: string, title: string) =>
    request(`/conversations/${id}`, { method: 'PATCH', body: JSON.stringify({ title }) }),
  // Delete a conversation
  deleteConversation: (id: string) =>
    request(`/conversations/${id}`, { method: 'DELETE' }),
  // ── Chat (returns a streaming response) ────────────────────────────────
  sendMessage: (
    conversationId: string,
    message: string,
    history: { role: string; content: string }[],
    temperature = 0.7,
    topP = 0.95
  ) =>
    fetch(`${API}/chat/${conversationId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, history, temperature, topP }),
    }),
  // ── Rate a message ─────────────────────────────────────────────────────
  rateMessage: (messageId: string, rating: 1 | -1, conversationId: string) =>
    request(`/messages/${messageId}/rate`, {
      method: 'PATCH',
      body: JSON.stringify({ rating, conversationId }),
    }),
  // ── Vision ────────────────────────────────────────────────────────────
  analyzeImage: (image: string, mimeType: string, prompt?: string) =>
    request('/vision/analyze', { method: 'POST', body: JSON.stringify({ image, mimeType, prompt }) }),
  // ── Code execution ────────────────────────────────────────────────────
  executeCode: (language: string, code: string) =>
    request('/execute', { method: 'POST', body: JSON.stringify({ language, code }) }),
  // ── Web search ────────────────────────────────────────────────────────
  search: (query: string) =>
    request('/search', { method: 'POST', body: JSON.stringify({ query }) }),
  // ── Admin ─────────────────────────────────────────────────────────────
  admin: {
    getStats: () => adminRequest('/admin/stats'),
    getKnowledge: () => adminRequest('/admin/knowledge'),
    addFact: (fact: string, source: string, confidence: number, category: string) =>
      adminRequest('/admin/knowledge', {
        method: 'POST',
        body: JSON.stringify({ fact, source, confidence, category }),
      }),
    updateFact: (id: number, fact: string, confidence: number) =>
      adminRequest(`/admin/knowledge/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ fact, confidence }),
      }),
    deleteFact: (id: number) =>
      adminRequest(`/admin/knowledge/${id}`, { method: 'DELETE' }),
    batchImport: (facts: any[]) =>
      adminRequest('/admin/knowledge/batch', {
        method: 'POST',
        body: JSON.stringify({ facts }),
      }),
    learnTopic: (topic: string) =>
      adminRequest('/admin/learn', {
        method: 'POST',
        body: JSON.stringify({ topic }),
      }),
  },
};
