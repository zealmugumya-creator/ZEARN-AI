/**
 * ZEARN MULTI-AGENT SYSTEM — index.js integration patch
 * Add these routes to your existing server/index.js
 * Creator: Mugumya Zeal, Uganda 🇺🇬
 *
 * HOW TO USE:
 * 1. Copy the /agents/ folder into your server/ directory
 * 2. Add the import at the top of your index.js
 * 3. Add the new routes below your existing routes
 * 4. The /api/chat endpoint auto-upgrades to use agents
 */

// ══════════════════════════════════════════════
// ADD THIS IMPORT at the top of your index.js
// ══════════════════════════════════════════════
import { orchestrate } from './agents/orchestrator.js';


// ══════════════════════════════════════════════
// REPLACE your existing /api/chat route with this
// ══════════════════════════════════════════════
app.post('/api/chat/:conversationId', async (req, res) => {
  try {
    const { message, history = [] } = req.body;
    const { conversationId } = req.params;

    if (!message?.trim()) {
      return res.status(400).json({ error: 'Message is required' });
    }

    // Save user message to DB
    await pool.query(
      'INSERT INTO messages (conversation_id, role, content, created_at) VALUES ($1, $2, $3, NOW())',
      [conversationId, 'user', message]
    ).catch(() => {});

    // ── USE MULTI-AGENT ORCHESTRATION ──────────────
    const { response, metadata } = await orchestrate(
      message,
      history,
      {},   // userModel — can expand later
      pool
    );
    // ───────────────────────────────────────────────

    // Save AI response to DB
    await pool.query(
      'INSERT INTO messages (conversation_id, role, content, created_at) VALUES ($1, $2, $3, NOW())',
      [conversationId, 'assistant', response]
    ).catch(() => {});

    res.json({
      response,
      conversationId,
      metadata, // agents used, quality score, elapsed time
    });

  } catch (err) {
    console.error('Chat error:', err);
    res.status(500).json({ error: 'AI processing failed', details: err.message });
  }
});


// ══════════════════════════════════════════════
// NEW ROUTE: Multi-agent endpoint (advanced)
// POST /api/agent
// Use this when you want explicit agent control
// ══════════════════════════════════════════════
app.post('/api/agent', async (req, res) => {
  try {
    const { query, agents, history = [] } = req.body;

    if (!query?.trim()) {
      return res.status(400).json({ error: 'Query is required' });
    }

    const { response, metadata } = await orchestrate(query, history, {}, pool);

    res.json({ response, metadata });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// ══════════════════════════════════════════════
// NEW ROUTE: Code generation (dedicated)
// POST /api/code
// ══════════════════════════════════════════════
app.post('/api/code', async (req, res) => {
  try {
    const { prompt, language, review = false } = req.body;
    const { CoderAgent } = await import('./agents/coderAgent.js');

    let result;
    if (review) {
      result = await CoderAgent.review(prompt, language);
    } else {
      result = await CoderAgent.run(prompt, [], null);
    }

    res.json({ code: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// ══════════════════════════════════════════════
// NEW ROUTE: Security audit
// POST /api/security/audit
// ══════════════════════════════════════════════
app.post('/api/security/audit', async (req, res) => {
  try {
    const { code, language = 'typescript' } = req.body;
    const { SecurityAgent } = await import('./agents/securityAgent.js');
    const result = await SecurityAgent.auditCode(code, language);
    res.json({ audit: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// ══════════════════════════════════════════════
// NEW ROUTE: System design
// POST /api/architect
// ══════════════════════════════════════════════
app.post('/api/architect', async (req, res) => {
  try {
    const { requirements } = req.body;
    const { ArchitectAgent } = await import('./agents/architectAgent.js');
    const result = await ArchitectAgent.run(requirements, [], null);
    res.json({ design: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// ══════════════════════════════════════════════
// NEW ROUTE: Agent status
// GET /api/agents/status
// ══════════════════════════════════════════════
app.get('/api/agents/status', async (req, res) => {
  try {
    const { getProviderStatus } = await import('./aiProviders.js');
    const providers = getProviderStatus();

    const agentStatus = {
      orchestrator: 'online',
      coder: providers.filter(p => p.status === 'ready').length > 0 ? 'ready' : 'degraded',
      researcher: 'ready',
      architect: providers.filter(p => p.name.includes('Gemini') && p.status === 'ready').length > 0 ? 'ready' : 'degraded',
      security: 'ready',
      critic: providers.filter(p => p.status === 'ready').length > 1 ? 'ready' : 'degraded',
      memory: 'ready',
    };

    const knowledgeCount = await pool.query('SELECT COUNT(*) FROM knowledge')
      .then(r => parseInt(r.rows[0].count))
      .catch(() => 0);

    res.json({
      status: 'ZEARN MULTI-AGENT SYSTEM ONLINE',
      agents: agentStatus,
      providers: providers,
      knowledge_facts: knowledgeCount,
      active_providers: providers.filter(p => p.status === 'ready').length,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
