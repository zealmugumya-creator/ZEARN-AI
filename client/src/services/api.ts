const configuredBase = (import.meta.env.VITE_API_URL || 'http://localhost:3001/api').trim();
export const API_BASE = configuredBase.replace(/\/+$/, '');

function getSessionId() {
  const key = 'zearn_session_id';
  let id = localStorage.getItem(key);
  if (!/^g_[a-f0-9]{48}$/.test(id || '')) {
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    id = `g_${Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')}`;
    localStorage.setItem(key, id);
  }
  return id;
}

function sessionHeaders() {
  const headers: Record<string, string> = { 'x-session-id': getSessionId() };
  const token = localStorage.getItem('z_token');
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  for (const [key, value] of Object.entries(sessionHeaders())) headers.set(key, value);
  if (init.body && !headers.has('content-type')) headers.set('content-type', 'application/json');
  const response = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    throw new Error(detail.error || `Request failed (${response.status})`);
  }
  return response.json() as Promise<T>;
}

function post<T>(path: string, body: unknown) {
  return request<T>(path, { method: 'POST', body: JSON.stringify(body) });
}

function adminHeaders() {
  let token = sessionStorage.getItem('zearn_admin_token') || '';
  if (!token) {
    token = window.prompt('Enter your ZEARN admin token for this browser tab:') || '';
    if (token) sessionStorage.setItem('zearn_admin_token', token);
  }
  return { 'x-admin-token': token };
}

export const api = {
  getConversations: () => request<any[]>('/conversations'),
  getConversation: (id: string) => request<any>(`/conversations/${encodeURIComponent(id)}`),
  createConversation: () => post<any>('/conversations', {}),
  deleteConversation: (id: string) => request(`/conversations/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  analyzeImage: async (image: string, mime: string, prompt?: string) => {
    const data = await post<any>('/vision/analyze', { image, mode: 'analysis', prompt, mime });
    return { description: typeof data.result === 'string' ? data.result : data.result?.description || data.result?.text || JSON.stringify(data.result) };
  },
  search: (query: string) => post<any>('/search/web', { query }),
  sendMessage: (conversationId: string, message: string, history: Array<{ role: string; content: string }>, temperature: number, topP: number) =>
    fetch(`${API_BASE}/chat/${encodeURIComponent(conversationId)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...sessionHeaders() },
      body: JSON.stringify({ message, history, temperature, topP }),
    }),
  buildProject: (task: string, language = 'auto', framework = '') =>
    fetch(`${API_BASE}/agent/build`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...sessionHeaders() },
      body: JSON.stringify({ task, language, framework }),
    }),
  // The backend currently has no feedback persistence endpoint; keep feedback local and honest.
  rateMessage: async (_messageId: string, _rating: 1 | -1, _conversationId: string) => ({ saved: false }),
  // There is deliberately no arbitrary code-execution endpoint exposed to this browser client.
  executeCode: async (_language: string, _source: string): Promise<{ error: string }> => {
    throw new Error('Code execution is disabled. Download the code and run it in a sandbox you control.');
  },
  admin: {
    getStats: () => request<any>('/admin/dashboard', { headers: adminHeaders() }),
    getKnowledge: () => request<any[]>('/admin/knowledge', { headers: adminHeaders() }),
    addFact: (fact: string, source: string, confidence: number, category: string) =>
      request('/knowledge', { method: 'POST', headers: adminHeaders(), body: JSON.stringify({ fact, source, confidence, category }) }),
    deleteFact: (id: string | number) => request(`/admin/knowledge/${encodeURIComponent(id)}`, { method: 'DELETE', headers: adminHeaders() }),
    updateFact: (id: string | number, fact: string, confidence: number) =>
      request(`/admin/knowledge/${encodeURIComponent(id)}`, { method: 'PUT', headers: adminHeaders(), body: JSON.stringify({ fact, confidence }) }),
    learnTopic: (topic: string) => request('/admin/learn', { method: 'POST', headers: adminHeaders(), body: JSON.stringify({ topic }) }),
    batchImport: (facts: unknown[]) =>
      request('/admin/knowledge/batch', { method: 'POST', headers: adminHeaders(), body: JSON.stringify({ facts }) }),
  },
};
