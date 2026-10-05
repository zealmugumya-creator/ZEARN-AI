/// <reference types="vite/client" />
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Send, PanelLeftClose, PanelLeftOpen, Settings, Mic,
  MicOff, Plus, Trash2, Image, Download, ThumbsUp,
  ThumbsDown, MessageSquare, X, Database, Search,
  AlertCircle, Wifi, WifiOff, Code2
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { api, API_BASE } from './services/api';
import { readStream } from './services/stream';
import { CodeBlock } from './components/CodeBlock';
import { AdminPanel } from './components/AdminPanel';
import type { Message, Conversation, AppSettings } from './types';
// ── Utility ─────────────────────────────────────────────────────────────────
function cn(...classes: (string | boolean | undefined)[]) {
  return classes.filter(Boolean).join(' ');
}
function useLocalStorage<T>(key: string, defaultValue: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const s = localStorage.getItem(key);
      return s ? JSON.parse(s) : defaultValue;
    } catch { return defaultValue; }
  });
  const set = useCallback((v: T | ((prev: T) => T)) => {
    setValue(prev => {
      const next = typeof v === 'function' ? (v as (p: T) => T)(prev) : v;
      try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
      return next;
    });
  }, [key]);
  return [value, set] as const;
}
const DEFAULT_SETTINGS: AppSettings = { temperature: 0.7, topP: 0.95, systemContext: '' };
const EXAMPLES = [
  'Build a REST API endpoint for creating farmers in AgriBridge Uganda',
  'Write a PostgreSQL query to find top-selling crops by district',
  'Explain how JWT authentication works with a code example',
  'Debug: TypeError: Cannot read properties of undefined reading map',
];
// ── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentId, setCurrentId] = useLocalStorage<string | null>('zearn_current_id', null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useLocalStorage('zearn_sidebar', true);
  const [showSettings, setShowSettings] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [settings, setSettings] = useLocalStorage<AppSettings>('zearn_settings', DEFAULT_SETTINGS);
  const [isListening, setIsListening] = useState(false);
  const [pendingImage, setPendingImage] = useState<{ base64: string; mime: string; url: string } | null>(null);
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [searchMode, setSearchMode] = useState(false);
  const [buildMode, setBuildMode] = useState(false);
  const [notification, setNotification] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // ── Check backend health ─────────────────────────────────────────────────
  useEffect(() => {
    const check = async () => {
      try {
        const healthUrl = `${API_BASE.replace(/\/api\/?$/, '')}/health`;
        const res = await fetch(healthUrl);
        setBackendOnline(res.ok);
      } catch {
        setBackendOnline(false);
      }
    };
    check();
    const interval = setInterval(check, 30000);
    return () => clearInterval(interval);
  }, []);
  // ── Load conversations on mount ──────────────────────────────────────────
  useEffect(() => {
    if (backendOnline) loadConversations();
  }, [backendOnline]);
  // ── Load messages when current conversation changes ──────────────────────
  useEffect(() => {
    if (currentId && backendOnline) {
      loadConversationMessages(currentId);
    } else if (!currentId) {
      setMessages([]);
    }
  }, [currentId]);
  // ── Auto-scroll ──────────────────────────────────────────────────────────
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);
  // ── Auto-resize textarea ─────────────────────────────────────────────────
  useEffect(() => {
    const ta = textareaRef.current;
    if (ta) { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 240) + 'px'; }
  }, [input]);
  const notify = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(''), 3000);
  };
  const loadConversations = async () => {
    try {
      const data = await api.getConversations();
      setConversations(data);
    } catch { /* silent fail */ }
  };
  const loadConversationMessages = async (id: string) => {
    try {
      const data = await api.getConversation(id);
      setMessages(data.messages || []);
    } catch { /* silent fail */ }
  };
  // ── Create new conversation ──────────────────────────────────────────────
  const createConversation = useCallback(async () => {
    try {
      const conv = await api.createConversation();
      setConversations(prev => [conv, ...prev]);
      setCurrentId(conv.id);
      setMessages([]);
      return conv;
    } catch {
      // Fallback: create a temporary local conversation
      const id = `local_${Date.now()}`;
      const conv: Conversation = { id, title: 'New conversation', created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
      setConversations(prev => [conv, ...prev]);
      setCurrentId(id);
      setMessages([]);
      return conv;
    }
  }, [setCurrentId]);
  // ── Delete conversation ──────────────────────────────────────────────────
  const deleteConversation = useCallback(async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.deleteConversation(id);
    } catch { /* still remove from UI */ }
    setConversations(prev => prev.filter(c => c.id !== id));
    if (currentId === id) { setCurrentId(null); setMessages([]); }
  }, [currentId, setCurrentId]);
  // ── Handle image upload ──────────────────────────────────────────────────
  const handleImageUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 15 * 1024 * 1024) {
      notify(!file.type.startsWith('image/') ? 'Choose an image file.' : 'Images must be 15 MB or smaller.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => notify('Could not read that image. Please try another file.');
    reader.onload = () => {
      const photo = new Image();
      photo.onerror = () => notify('Could not open that image. Try JPEG, PNG, or WebP.');
      photo.onload = () => {
        const scale = Math.min(1, 1600 / Math.max(photo.naturalWidth, photo.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(photo.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(photo.naturalHeight * scale));
        canvas.getContext('2d')?.drawImage(photo, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        setPendingImage({ base64: dataUrl.split(',')[1], mime: 'image/jpeg', url: dataUrl });
      };
      photo.src = reader.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }, []);
  // ── Send message ─────────────────────────────────────────────────────────
  const handleSend = useCallback(async () => {
    if ((!input.trim() && !pendingImage) || isLoading) return;
    let convId: string = currentId as string;
    if (!convId) {
      const conv = await createConversation();
      convId = conv.id as string;
    }
    let userContent = input.trim();
    let imageUrl: string | undefined;
    let visionError = '';
    // If image pending, analyze it
    if (pendingImage) {
      imageUrl = pendingImage.url;
      if (backendOnline) {
        try {
          const { description } = await api.analyzeImage(pendingImage.base64, pendingImage.mime, userContent || undefined);
          userContent = userContent
            ? `${userContent}\n\n[Image analysis: ${description}]`
            : `Analyze this image: ${description}`;
        } catch (error: any) { visionError = error?.message || 'Image analysis failed. Please retry.'; }
      } else visionError = 'Image analysis is unavailable because the ZEARN backend is offline.';
      setPendingImage(null);
    }
    // If search mode, prepend search results
    if (searchMode && userContent && backendOnline) {
      try {
        const { results } = await api.search(userContent);
        if (results?.length > 0) {
          const searchContext = results.map((r: any) => `- ${r.title}: ${r.snippet}`).join('\n');
          userContent = `${userContent}\n\n[Web search results:\n${searchContext}]`;
        }
      } catch { /* search optional */ }
    }
    // Optimistically add user message to UI
    const tempUserMsg: Message = {
      id: `temp_u_${Date.now()}`,
      conversation_id: convId,
      role: 'user',
      content: input.trim() || '[Image]',
      image_url: imageUrl,
      created_at: new Date().toISOString(),
    };
    const tempModelMsg: Message = {
      id: `temp_m_${Date.now()}`,
      conversation_id: convId,
      role: 'model',
      content: '',
      created_at: new Date().toISOString(),
    };
    setMessages(prev => [...prev, tempUserMsg, tempModelMsg]);
    setInput('');
    setIsLoading(true);
    try {
      if (visionError) throw new Error(visionError);
      const history = messages.map(m => ({ role: m.role, content: m.content }));
      const response = buildMode
        ? await api.buildProject(userContent)
        : await api.sendMessage(convId, userContent, history, settings.temperature, settings.topP);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      let accumulated = '';
      for await (const chunk of readStream(response)) {
        if (chunk.error) throw new Error(chunk.error);
        if (chunk.type === 'file_generated' && chunk.download_url) {
          const downloadUrl = new URL(chunk.download_url, `${API_BASE.replace(/\/api\/?$/, '')}/`).toString();
          accumulated += `\n\n[Download validated project ZIP (${chunk.file_count || 'all'} files)](${downloadUrl})\n\n`;
          setMessages(prev => prev.map(m => m.id === tempModelMsg.id ? { ...m, content: accumulated } : m));
        }
        if (chunk.text) {
          accumulated += chunk.text;
          setMessages(prev =>
            prev.map(m => m.id === tempModelMsg.id ? { ...m, content: accumulated } : m)
          );
        }
        if (chunk.title) {
          setConversations(prev => prev.map(c => c.id === convId ? { ...c, title: chunk.title as string } : c));
        }
      }
      // Reload full conversation to get real IDs from DB
      await loadConversationMessages(convId);
    } catch (error: any) {
      setMessages(prev =>
        prev.map(m =>
          m.id === tempModelMsg.id
            ? { ...m, content: `**Error:** ${error.message}\n\nCheck that the backend is available and a vision-capable provider is configured (for example, `CUSTOM_LLM_MODEL_VISION` with a multimodal model).` }
            : m
        )
      );
    } finally {
      setIsLoading(false);
    }
  }, [input, pendingImage, isLoading, currentId, createConversation, messages, settings, backendOnline, searchMode, buildMode, loadConversationMessages]);
  // ── Voice input ──────────────────────────────────────────────────────────
  const startVoice = useCallback(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { notify('Voice input requires Chrome browser'); return; }
    const recognition = new SR();
    recognition.lang = 'en-US';
    recognition.onresult = (e: any) => setInput(e.results[0][0].transcript);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);
    recognition.start();
    setIsListening(true);
  }, []);
  // ── Rate message ─────────────────────────────────────────────────────────
  const rateMessage = useCallback(async (msgId: string, rating: 1 | -1) => {
    setMessages(prev => prev.map(m => m.id === msgId ? { ...m, rating } : m));
    try {
      await api.rateMessage(msgId, rating, currentId!);
      if (rating === -1) notify('Feedback marked in this conversation; it is not yet used for model training.');
    } catch { /* silent */ }
  }, [currentId]);
  // ── Export conversation ──────────────────────────────────────────────────
  const exportChat = useCallback(() => {
    if (!messages.length) return;
    const text = messages.map(m => `[${m.role.toUpperCase()} - ${new Date(m.created_at).toLocaleString()}]\n${m.content}`).join('\n\n---\n\n');
    const blob = new Blob([text], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `zearn_chat_${Date.now()}.txt`;
    a.click();
  }, [messages]);
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };
  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="flex h-screen bg-[#0a0a0a] text-zinc-100 overflow-hidden" style={{ fontFamily: "'Inter', sans-serif" }}>
      {/* ── Sidebar ── */}
      <motion.aside
        animate={{ width: isSidebarOpen ? 260 : 0, opacity: isSidebarOpen ? 1 : 0 }}
        transition={{ type: 'spring', damping: 30, stiffness: 300 }}
        className="bg-zinc-900 border-r border-zinc-800 flex flex-col overflow-hidden shrink-0"
      >
        <div className="p-3 border-b border-zinc-800 shrink-0">
          <div className="text-[10px] font-mono text-emerald-400 tracking-widest mb-2 uppercase">Zearn AI</div>
          <button
            onClick={createConversation}
            className="w-full flex items-center justify-center gap-2 bg-emerald-500 text-black py-2 rounded-lg text-sm font-semibold hover:bg-emerald-400 transition-colors"
          >
            <Plus size={14} /> New chat
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {conversations.length === 0 && (
            <div className="text-zinc-600 text-xs p-4 text-center leading-relaxed">
              {backendOnline === false ? 'Backend offline — start your server' : 'No conversations yet. Start chatting!'}
            </div>
          )}
          {conversations.map(conv => (
            <div
              key={conv.id}
              onClick={() => { setCurrentId(conv.id); loadConversationMessages(conv.id); }}
              className={cn(
                'flex items-center justify-between px-2 py-2 rounded-lg cursor-pointer group text-sm transition-colors',
                conv.id === currentId ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:bg-zinc-800 hover:text-white'
              )}
            >
              <div className="flex items-center gap-2 truncate min-w-0">
                <MessageSquare size={12} className="shrink-0 text-zinc-600" />
                <span className="truncate text-xs">{conv.title}</span>
              </div>
              <button
                onClick={e => deleteConversation(conv.id, e)}
                className="shrink-0 opacity-0 group-hover:opacity-100 text-zinc-600 hover:text-red-400 transition-all p-0.5"
              >
                <Trash2 size={11} />
              </button>
            </div>
          ))}
        </div>
        {/* Sidebar footer */}
        <div className="p-3 border-t border-zinc-800 shrink-0">
          <div className="flex items-center gap-2">
            <div className={cn('w-2 h-2 rounded-full', backendOnline === true ? 'bg-emerald-400' : backendOnline === false ? 'bg-red-400' : 'bg-yellow-400')} />
            <span className="text-xs text-zinc-500">
              {backendOnline === true ? 'Backend connected' : backendOnline === false ? 'Backend offline' : 'Checking...'}
            </span>
          </div>
        </div>
      </motion.aside>
      {/* ── Main ── */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="px-4 py-3 flex items-center justify-between border-b border-zinc-800 bg-[#0a0a0a] shrink-0">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-2 hover:bg-zinc-800 rounded-lg transition-colors text-zinc-500 hover:text-white"
            >
              {isSidebarOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
            </button>
            <div>
              <div className="font-black text-base tracking-tight">ZEARN</div>
              <div className="text-[10px] text-emerald-400 font-mono leading-none truncate max-w-[200px]">
                {conversations.find(c => c.id === currentId)?.title || 'Ready to help'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {messages.length > 0 && (
              <button onClick={exportChat} className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-500 hover:text-white transition-colors" title="Export chat">
                <Download size={15} />
              </button>
            )}
            <button onClick={() => setShowAdmin(true)} className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-500 hover:text-white transition-colors" title="Admin panel">
              <Database size={15} />
            </button>
            <button onClick={() => setShowSettings(true)} className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-500 hover:text-white transition-colors" title="Settings">
              <Settings size={15} />
            </button>
          </div>
        </header>
        {/* Notification banner */}
        <AnimatePresence>
          {notification && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-emerald-900/30 border-b border-emerald-800 px-4 py-2 text-sm text-emerald-300 shrink-0"
            >
              {notification}
            </motion.div>
          )}
        </AnimatePresence>
        {/* Backend offline warning */}
        {backendOnline === false && (
          <div className="bg-red-900/20 border-b border-red-900 px-4 py-2 text-xs text-red-400 shrink-0 flex items-center gap-2">
            <WifiOff size={12} />
            Backend server is not running. Start it with: <code className="bg-red-900/30 px-1 rounded">cd server && npm install && npm run dev</code>
          </div>
        )}
        {/* Messages */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-3xl mx-auto px-4 py-8">
            {/* Welcome screen */}
            {messages.length === 0 && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                <div className="text-center mb-12">
                  <div className="text-6xl font-black tracking-tight mb-3 bg-gradient-to-r from-white to-zinc-400 bg-clip-text text-transparent">
                    ZEARN
                  </div>
                  <div className="text-zinc-400 text-sm">Elite AI coding assistant. Ask anything.</div>
                  {backendOnline === false && (
                    <div className="mt-3 text-xs text-red-400 flex items-center justify-center gap-1">
                      <AlertCircle size={12} />
                      Backend offline — conversations won't be saved until server starts
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {EXAMPLES.map((ex, i) => (
                    <button
                      key={i}
                      onClick={() => setInput(ex)}
                      className="text-left p-4 bg-zinc-900 border border-zinc-800 rounded-xl hover:border-emerald-500/40 hover:bg-zinc-800 transition-all text-xs text-zinc-400 hover:text-white leading-relaxed"
                    >
                      {ex}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
            {/* Messages list */}
            <div className="space-y-8">
              <AnimatePresence>
                {messages.map(msg => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="group"
                  >
                    {/* Role label */}
                    <div className="flex items-center gap-2 mb-2">
                      <span className={cn(
                        'text-[10px] font-mono font-bold tracking-widest uppercase',
                        msg.role === 'user' ? 'text-zinc-500' : 'text-emerald-400'
                      )}>
                        {msg.role === 'user' ? 'You' : 'Zearn'}
                      </span>
                      <span className="text-[10px] text-zinc-700">
                        {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    {/* Image preview */}
                    {msg.image_url && (
                      <img src={msg.image_url} alt="uploaded" className="max-w-[200px] rounded-lg border border-zinc-800 mb-2" />
                    )}
                    {/* Message content */}
                    {msg.role === 'model' ? (
                      <div className="prose prose-invert prose-sm max-w-none text-zinc-200">
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm]}
                          components={{
                            code({ node, inline, className, children, ...props }: any) {
                              const match = /language-(\w+)/.exec(className || '');
                              return !inline && match ? (
                                <CodeBlock language={match[1]} value={String(children).replace(/\n$/, '')} />
                              ) : (
                                <code className="bg-zinc-800 px-1.5 py-0.5 rounded text-emerald-300 text-xs font-mono" {...props}>
                                  {children}
                                </code>
                              );
                            },
                            p: ({ children }) => <p className="mb-3 last:mb-0 leading-7">{children}</p>,
                            ul: ({ children }) => <ul className="mb-3 space-y-1 list-disc list-inside">{children}</ul>,
                            ol: ({ children }) => <ol className="mb-3 space-y-1 list-decimal list-inside">{children}</ol>,
                            li: ({ children }) => <li className="text-zinc-300">{children}</li>,
                            h1: ({ children }) => <h1 className="text-xl font-bold mt-4 mb-2 text-white">{children}</h1>,
                            h2: ({ children }) => <h2 className="text-lg font-bold mt-4 mb-2 text-white">{children}</h2>,
                            h3: ({ children }) => <h3 className="text-base font-semibold mt-3 mb-1.5 text-white">{children}</h3>,
                            blockquote: ({ children }) => (
                              <blockquote className="border-l-2 border-emerald-500/50 pl-4 my-3 text-zinc-400 italic">{children}</blockquote>
                            ),
                            a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer" className="text-emerald-400 hover:text-emerald-300 underline">{children}</a>,
                            strong: ({ children }) => <strong className="font-semibold text-white">{children}</strong>,
                          }}
                        >
                          {msg.content || (isLoading ? '' : '')}
                        </ReactMarkdown>
                        {/* Typing indicator */}
                        {isLoading && msg.content === '' && (
                          <div className="flex gap-1 py-1">
                            {[0, 1, 2].map(i => (
                              <div key={i} className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-sm text-white leading-relaxed whitespace-pre-wrap">{msg.content}</div>
                    )}
                    {/* Rating buttons (model messages only) */}
                    {msg.role === 'model' && msg.content && (
                      <div className="flex gap-1 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => rateMessage(msg.id, 1)}
                          className={cn('p-1 rounded transition-colors', msg.rating === 1 ? 'text-emerald-400' : 'text-zinc-700 hover:text-zinc-400')}
                          title="Good response"
                        >
                          <ThumbsUp size={12} />
                        </button>
                        <button
                          onClick={() => rateMessage(msg.id, -1)}
                          className={cn('p-1 rounded transition-colors', msg.rating === -1 ? 'text-red-400' : 'text-zinc-700 hover:text-zinc-400')}
                          title="Mark this response as unhelpful"
                        >
                          <ThumbsDown size={12} />
                        </button>
                      </div>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
              <div ref={messagesEndRef} />
            </div>
          </div>
        </div>
        {/* ── Input area ── */}
        <div className="border-t border-zinc-800 bg-[#0a0a0a] p-4 shrink-0">
          <div className="max-w-3xl mx-auto">
            {/* Image preview */}
            {pendingImage && (
              <div className="mb-3 flex items-center gap-3 p-2 bg-zinc-900 border border-zinc-800 rounded-lg">
                <img src={pendingImage.url} alt="to send" className="w-10 h-10 rounded object-cover" />
                <span className="flex-1 text-xs text-zinc-400">Image ready to send</span>
                <button onClick={() => setPendingImage(null)} className="text-zinc-600 hover:text-white">
                  <X size={14} />
                </button>
              </div>
            )}
            {/* Search mode indicator */}
            {searchMode && (
              <div className="mb-2 flex items-center gap-2 text-xs text-amber-400">
                <Search size={11} />
                Web search mode — your message will be searched online before answering
              </div>
            )}
            {buildMode && (
              <div className="mb-2 flex items-center gap-2 text-xs text-emerald-400">
                <Code2 size={11} />
                Project builder mode — describe the complete project; ZEARN will validate and package its files.
              </div>
            )}
            {/* Textarea + buttons */}
            <div className="flex gap-2 items-end">
              <div className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl focus-within:border-emerald-500/50 transition-colors">
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={buildMode ? 'Describe the complete project you want built...' : searchMode ? 'Search the web and ask...' : 'Ask Zearn anything... (Shift+Enter for new line)'}
                  className="w-full bg-transparent px-4 pt-3 pb-1 resize-none focus:outline-none text-sm text-white placeholder:text-zinc-600 min-h-[44px] max-h-[240px]"
                  rows={1}
                />
                <div className="flex items-center gap-1 px-3 pb-2">
                  <input ref={fileInputRef} type="file" accept="image/*,.pdf,.txt,.md" onChange={handleImageUpload} className="hidden" />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="p-1.5 text-zinc-600 hover:text-zinc-300 transition-colors"
                    title="Upload image"
                  >
                    <Image size={13} />
                  </button>
                  <button
                    onClick={startVoice}
                    className={cn('p-1.5 transition-colors', isListening ? 'text-emerald-400' : 'text-zinc-600 hover:text-zinc-300')}
                    title={isListening ? 'Listening...' : 'Voice input'}
                  >
                    {isListening ? <Mic size={13} /> : <MicOff size={13} />}
                  </button>
                  <button
                    onClick={() => setSearchMode(!searchMode)}
                    className={cn('p-1.5 transition-colors', searchMode ? 'text-amber-400' : 'text-zinc-600 hover:text-zinc-300')}
                    title="Toggle web search mode"
                  >
                    <Search size={13} />
                  </button>
                  <button
                    onClick={() => setBuildMode(!buildMode)}
                    className={cn('p-1.5 transition-colors', buildMode ? 'text-emerald-400' : 'text-zinc-600 hover:text-zinc-300')}
                    title="Build a complete project and download its validated files"
                    aria-pressed={buildMode}
                  >
                    <Code2 size={13} />
                  </button>
                </div>
              </div>
              <button
                onClick={handleSend}
                disabled={(!input.trim() && !pendingImage) || isLoading}
                className="bg-emerald-500 text-black p-3 rounded-xl font-bold hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0"
              >
                <Send size={16} />
              </button>
            </div>
            <div className="text-[10px] text-zinc-700 mt-2 text-center font-mono">
              enter to send · shift+enter for new line · 🖼 image · 🎤 voice · 🔍 web search
            </div>
          </div>
        </div>
      </main>
      {/* ── Settings panel ── */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4"
            onClick={() => setShowSettings(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              onClick={e => e.stopPropagation()}
              className="bg-zinc-900 border border-zinc-700 rounded-xl w-full max-w-md p-6"
            >
              <div className="flex justify-between items-center mb-5">
                <h3 className="text-base font-bold">Model settings</h3>
                <button onClick={() => setShowSettings(false)} className="text-zinc-500 hover:text-white">
                  <X size={16} />
                </button>
              </div>
              <div className="space-y-5">
                <div>
                  <div className="flex justify-between mb-2">
                    <label className="text-sm text-zinc-400">Temperature — creativity</label>
                    <span className="text-sm font-mono text-emerald-400">{settings.temperature.toFixed(2)}</span>
                  </div>
                  <input type="range" min="0" max="1" step="0.05" value={settings.temperature}
                    onChange={e => setSettings(s => ({ ...s, temperature: parseFloat(e.target.value) }))}
                    className="w-full accent-emerald-400" />
                  <div className="flex justify-between text-[10px] text-zinc-600 mt-1"><span>Precise</span><span>Creative</span></div>
                </div>
                <div>
                  <div className="flex justify-between mb-2">
                    <label className="text-sm text-zinc-400">Top P — diversity</label>
                    <span className="text-sm font-mono text-emerald-400">{settings.topP.toFixed(2)}</span>
                  </div>
                  <input type="range" min="0.1" max="1" step="0.05" value={settings.topP}
                    onChange={e => setSettings(s => ({ ...s, topP: parseFloat(e.target.value) }))}
                    className="w-full accent-emerald-400" />
                </div>
                <div>
                  <label className="text-sm text-zinc-400 block mb-2">Custom context for Zearn</label>
                  <textarea
                    value={settings.systemContext}
                    onChange={e => setSettings(s => ({ ...s, systemContext: e.target.value }))}
                    placeholder="Add extra context (e.g. 'I am working on AgriBridge Uganda. The backend uses PostgreSQL on Neon...')"
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-lg p-3 text-sm text-white resize-none focus:outline-none focus:border-emerald-500 placeholder:text-zinc-600"
                    rows={4}
                  />
                </div>
                <div className="bg-zinc-800 rounded-lg p-3 text-xs text-zinc-500 space-y-1">
                  <div className="flex justify-between"><span>Model</span><span className="text-emerald-400 font-mono">gemini-1.5-pro</span></div>
                  <div className="flex justify-between"><span>Backend</span><span className={cn('font-mono', backendOnline ? 'text-emerald-400' : 'text-red-400')}>{backendOnline ? 'connected' : 'offline'}</span></div>
                </div>
                <button
                  onClick={() => setShowSettings(false)}
                  className="w-full bg-emerald-500 text-black py-2.5 rounded-lg font-semibold text-sm hover:bg-emerald-400 transition-colors"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* ── Admin panel ── */}
      {showAdmin && <AdminPanel onClose={() => setShowAdmin(false)} />}
    </div>
  );
}
