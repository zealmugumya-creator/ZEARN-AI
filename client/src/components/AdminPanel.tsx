import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, Brain, RefreshCw, TrendingUp, Database, MessageSquare, Upload } from 'lucide-react';
import { api } from '../services/api';
import type { KnowledgeFact } from '../types';
interface AdminPanelProps {
  onClose: () => void;
}
export function AdminPanel({ onClose }: AdminPanelProps) {
  const [tab, setTab] = useState<'stats' | 'knowledge' | 'learn'>('stats');
  const [stats, setStats] = useState<any>(null);
  const [knowledge, setKnowledge] = useState<KnowledgeFact[]>([]);
  const [newFact, setNewFact] = useState('');
  const [newCategory, setNewCategory] = useState('general');
  const [newSource, setNewSource] = useState('admin');
  const [learnTopic, setLearnTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | number | null>(null);
  const [editText, setEditText] = useState('');
  const showMessage = (msg: string) => {
    setMessage(msg);
    setTimeout(() => setMessage(''), 3000);
  };
  const loadStats = async () => {
    try {
      const data = await api.admin.getStats();
      setStats(data);
    } catch (e: any) {
      showMessage('Error: ' + e.message + '. Check VITE_ADMIN_TOKEN in .env');
    }
  };
  const loadKnowledge = async () => {
    try {
      const data = await api.admin.getKnowledge();
      setKnowledge(data);
    } catch (e: any) {
      showMessage('Error loading knowledge: ' + e.message);
    }
  };
  useEffect(() => {
    if (tab === 'stats') loadStats();
    if (tab === 'knowledge') loadKnowledge();
  }, [tab]);
  const addFact = async () => {
    if (!newFact.trim()) return;
    setLoading(true);
    try {
      await api.admin.addFact(newFact, newSource, 1.0, newCategory);
      setNewFact('');
      showMessage("✅ Fact added to Zearn's memory");
      loadKnowledge();
    } catch (e: any) {
      showMessage('Error: ' + e.message);
    } finally {
      setLoading(false);
    }
  };
  const deleteFact = async (id: string | number) => {
    if (!confirm("Delete this fact from Zearn's memory?")) return;
    try {
      await api.admin.deleteFact(id);
      setKnowledge(prev => prev.filter(f => f.id !== id));
      showMessage('Fact deleted');
    } catch (e: any) {
      showMessage('Error: ' + e.message);
    }
  };
  const saveEdit = async (id: string | number) => {
    try {
      await api.admin.updateFact(id, editText, 1.0);
      setKnowledge(prev => prev.map(f => f.id === id ? { ...f, fact: editText } : f));
      setEditingId(null);
      showMessage('✅ Updated');
    } catch (e: any) {
      showMessage('Error: ' + e.message);
    }
  };
  const triggerLearn = async () => {
    if (!learnTopic.trim()) return;
    setLoading(true);
    try {
      const result = await api.admin.learnTopic(learnTopic);
      showMessage(result.research?.queued
        ? `Topic queued for ZEARN's next source-checked learning cycle: "${learnTopic}"`
        : 'Curated knowledge refreshed; this topic was already queued or could not be added.');
      setLearnTopic('');
    } catch (e: any) {
      showMessage('Error: ' + e.message);
    } finally {
      setLoading(false);
    }
  };
  const handleBulkImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const facts = JSON.parse(ev.target?.result as string);
        await api.admin.batchImport(Array.isArray(facts) ? facts : facts.facts);
        showMessage(`✅ Bulk import complete`);
        loadKnowledge();
      } catch (err: any) {
        showMessage('Import error: ' + err.message + '. File must be JSON array of {fact, source, confidence, category}');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };
  const filtered = knowledge.filter(f =>
    search ? f.fact.toLowerCase().includes(search.toLowerCase()) || f.category.toLowerCase().includes(search.toLowerCase()) : true
  );
  const TABS = [
    { id: 'stats', label: 'Stats', icon: TrendingUp },
    { id: 'knowledge', label: 'Knowledge', icon: Brain },
    { id: 'learn', label: 'Learn', icon: RefreshCw },
  ] as const;
  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-zinc-900 border border-zinc-700 rounded-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-zinc-800 shrink-0">
          <div>
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Database size={18} className="text-emerald-400" />
              Zearn Admin Panel
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">Manage Zearn's knowledge and learning</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-zinc-800 rounded text-zinc-400 hover:text-white">
            <X size={18} />
          </button>
        </div>
        {/* Tabs */}
        <div className="flex border-b border-zinc-800 shrink-0">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-medium transition-colors border-b-2 ${
                tab === id
                  ? 'border-emerald-400 text-emerald-400'
                  : 'border-transparent text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>
        {/* Message */}
        {message && (
          <div className="mx-5 mt-4 p-3 bg-emerald-900/30 border border-emerald-800 rounded text-sm text-emerald-300 shrink-0">
            {message}
          </div>
        )}
        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {/* ── Stats ── */}
          {tab === 'stats' && (
            <div className="space-y-4">
              {!stats ? (
                <div className="text-zinc-500 text-sm">Loading stats...</div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-zinc-800 rounded-lg p-4">
                      <div className="text-xs text-zinc-500 mb-1">Conversations</div>
                      <div className="text-2xl font-bold text-white">{stats.conversations}</div>
                    </div>
                    <div className="bg-zinc-800 rounded-lg p-4">
                      <div className="text-xs text-zinc-500 mb-1">Messages</div>
                      <div className="text-2xl font-bold text-white">{stats.messages}</div>
                    </div>
                  </div>
                  <div className="bg-zinc-800 rounded-lg p-4">
                    <div className="text-xs text-zinc-500 mb-3">Knowledge by category</div>
                    <div className="space-y-2">
                      {stats.knowledge.map((k: any) => (
                        <div key={k.category} className="flex justify-between items-center">
                          <span className="text-sm text-zinc-300">{k.category}</span>
                          <span className="text-sm font-mono text-emerald-400">{k.count} facts</span>
                        </div>
                      ))}
                      {stats.knowledge.length === 0 && (
                        <div className="text-zinc-600 text-sm">No knowledge yet. Go to the Learn tab to add some!</div>
                      )}
                    </div>
                  </div>
                  {stats.learningJobs.length > 0 && (
                    <div className="bg-zinc-800 rounded-lg p-4">
                      <div className="text-xs text-zinc-500 mb-3">Recent learning jobs</div>
                      {stats.learningJobs.map((j: any) => (
                        <div key={j.id} className="flex justify-between text-sm py-1">
                          <span className="text-zinc-300">{j.topic}</span>
                          <span className="text-zinc-500 text-xs">{j.status}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
          {/* ── Knowledge ── */}
          {tab === 'knowledge' && (
            <div className="space-y-4">
              {/* Add fact */}
              <div className="bg-zinc-800 rounded-lg p-4 space-y-3">
                <div className="text-sm font-medium text-zinc-300">Add a fact to Zearn's memory</div>
                <textarea
                  value={newFact}
                  onChange={e => setNewFact(e.target.value)}
                  placeholder="e.g. AgriBridge Uganda uses PostgreSQL with a farmers table containing district and crop_type columns"
                  className="w-full bg-zinc-900 border border-zinc-700 rounded p-3 text-sm text-white resize-none focus:outline-none focus:border-emerald-500"
                  rows={3}
                />
                <div className="flex gap-2">
                  <select
                    value={newCategory}
                    onChange={e => setNewCategory(e.target.value)}
                    className="bg-zinc-900 border border-zinc-700 rounded px-3 py-1.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option>general</option>
                    <option>programming</option>
                    <option>algorithms</option>
                    <option>system-design</option>
                    <option>agribridge</option>
                    <option>uganda-tech</option>
                    <option>personal</option>
                  </select>
                  <input
                    value={newSource}
                    onChange={e => setNewSource(e.target.value)}
                    placeholder="source"
                    className="flex-1 bg-zinc-900 border border-zinc-700 rounded px-3 py-1.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    onClick={addFact}
                    disabled={loading || !newFact.trim()}
                    className="flex items-center gap-2 bg-emerald-500 text-black px-4 py-1.5 rounded font-medium text-sm hover:bg-emerald-400 disabled:opacity-50 transition-colors"
                  >
                    <Plus size={14} /> Add
                  </button>
                </div>
              </div>
              {/* Bulk import */}
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 cursor-pointer bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded px-4 py-2 text-sm text-zinc-300 transition-colors">
                  <Upload size={14} />
                  Bulk import (JSON)
                  <input type="file" accept=".json" onChange={handleBulkImport} className="hidden" />
                </label>
                <span className="text-xs text-zinc-600">Format: [&#123;"fact":"...","category":"...","confidence":0.9&#125;]</span>
              </div>
              {/* Search */}
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder={`Search ${knowledge.length} facts...`}
                className="w-full bg-zinc-800 border border-zinc-700 rounded px-4 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
              {/* Facts list */}
              <div className="space-y-2">
                {filtered.map(fact => (
                  <div key={fact.id} className="bg-zinc-800 border border-zinc-700 rounded-lg p-3">
                    {editingId === fact.id ? (
                      <div className="space-y-2">
                        <textarea
                          value={editText}
                          onChange={e => setEditText(e.target.value)}
                          className="w-full bg-zinc-900 border border-zinc-600 rounded p-2 text-sm text-white resize-none focus:outline-none"
                          rows={3}
                        />
                        <div className="flex gap-2">
                          <button onClick={() => saveEdit(fact.id)} className="bg-emerald-500 text-black px-3 py-1 rounded text-xs font-medium">Save</button>
                          <button onClick={() => setEditingId(null)} className="bg-zinc-700 text-white px-3 py-1 rounded text-xs">Cancel</button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <p
                            className="text-sm text-zinc-200 leading-relaxed cursor-pointer hover:text-white"
                            onClick={() => { setEditingId(fact.id); setEditText(fact.fact); }}
                            title="Click to edit"
                          >
                            {fact.fact}
                          </p>
                          <div className="flex gap-3 mt-1.5 text-xs text-zinc-600">
                            <span className="bg-zinc-700 px-1.5 py-0.5 rounded">{fact.category}</span>
                            <span>{fact.source}</span>
                            <span>conf: {fact.confidence.toFixed(2)}</span>
                          </div>
                        </div>
                        <button onClick={() => deleteFact(fact.id)} className="shrink-0 text-zinc-600 hover:text-red-400 transition-colors">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
                {filtered.length === 0 && (
                  <div className="text-center text-zinc-600 py-8 text-sm">
                    {search ? `No facts matching "${search}"` : 'No knowledge stored yet'}
                  </div>
                )}
              </div>
            </div>
          )}
          {/* ── Learn ── */}
          {tab === 'learn' && (
            <div className="space-y-4">
              <div className="bg-zinc-800 rounded-lg p-4 space-y-3">
                <div className="text-sm font-medium text-zinc-300">Teach Zearn about a topic from the internet</div>
                <p className="text-xs text-zinc-500">Zearn will search the web, extract key facts, and store them in its memory automatically.</p>
                <input
                  value={learnTopic}
                  onChange={e => setLearnTopic(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') triggerLearn(); }}
                  placeholder="e.g. Uganda agricultural market prices 2024"
                  className="w-full bg-zinc-900 border border-zinc-700 rounded px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
                <button
                  onClick={triggerLearn}
                  disabled={loading || !learnTopic.trim()}
                  className="flex items-center gap-2 bg-emerald-500 text-black px-5 py-2 rounded font-medium text-sm hover:bg-emerald-400 disabled:opacity-50 transition-colors"
                >
                  <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                  Start learning
                </button>
              </div>
              <div className="bg-zinc-800 rounded-lg p-4">
                <div className="text-sm font-medium text-zinc-300 mb-3">Suggested topics for Zearn</div>
                <div className="space-y-2">
                  {[
                    'React 18 concurrent features',
                    'PostgreSQL performance tuning',
                    'Uganda mobile money API integrations',
                    'AgriBridge Uganda farming districts',
                    'TypeScript 5 new features',
                    'Node.js best practices 2024',
                    'Tailwind CSS v4 updates',
                    'East Africa tech startup ecosystem',
                  ].map(topic => (
                    <button
                      key={topic}
                      onClick={() => setLearnTopic(topic)}
                      className="w-full text-left px-3 py-2 bg-zinc-700 hover:bg-zinc-600 rounded text-sm text-zinc-300 hover:text-white transition-colors"
                    >
                      {topic}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
