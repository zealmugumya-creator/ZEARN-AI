// ============================================================
//  ZEARN AI — AI Provider Engine v2 (FIXED)
//  Creator: Mugumya Zeal, Kampala Uganda 🇺🇬
//  Priority: Groq (primary) → Gemini → Mistral → Together
//            → OpenAI → Cohere → OpenRouter
// ============================================================

import fetch from 'node-fetch';

// ── Cooldown tracker (20 min per provider on failure) ─────────
const cooldowns = new Map(); // providerKey → timestamp when usable again
const COOLDOWN_MS = 20 * 60 * 1000;

function isOnCooldown(key) {
  const until = cooldowns.get(key);
  return until && Date.now() < until;
}
function setCooldown(key) {
  cooldowns.set(key, Date.now() + COOLDOWN_MS);
  console.log(`[AIProviders] ⏸  ${key} on cooldown for 20 min`);
}
function clearCooldown(key) {
  cooldowns.delete(key);
}

// ── Provider definitions ───────────────────────────────────────
// Each provider is tried in order. If it fails / rate-limits,
// it goes on cooldown and the next one is tried automatically.

function buildProviders() {
  const providers = [];

  // ── 1. GROQ (primary — fastest, generous free tier) ──────────
  // Supports multiple keys for higher combined quota
  const groqKeys = [
    process.env.GROQ_API_KEY,
    process.env.GROQ_API_KEY_2,
    process.env.GROQ_API_KEY_3,
    process.env.GROQ_API_KEY_4,
  ].filter(Boolean);

  groqKeys.forEach((key, i) => {
    providers.push({
      name: `Groq-${i + 1}`,
      key: `groq_${i}`,
      call: async (messages, systemPrompt) => {
        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${key}`,
          },
          body: JSON.stringify({
            model: 'llama-3.3-70b-versatile',
            messages: buildOpenAIMessages(messages, systemPrompt),
            max_tokens: 2048,
            temperature: 0.7,
            stream: false,
          }),
        });
        if (!res.ok) throw new Error(`Groq ${res.status}: ${await res.text()}`);
        const data = await res.json();
        return {
          text: data.choices[0].message.content,
          provider: `Groq (llama-3.3-70b)`,
          tokens: data.usage?.total_tokens,
        };
      },
    });
  });

  // ── 2. GEMINI (7 key slots for high daily quota) ─────────────
  const geminiKeys = [
    process.env.GEMINI_API_KEY,
    process.env.GEMINI_API_KEY_2,
    process.env.GEMINI_API_KEY_3,
    process.env.GEMINI_API_KEY_4,
    process.env.GEMINI_API_KEY_5,
    process.env.GEMINI_API_KEY_6,
    process.env.GEMINI_API_KEY_7,
  ].filter(Boolean);

  geminiKeys.forEach((key, i) => {
    providers.push({
      name: `Gemini-${i + 1}`,
      key: `gemini_${i}`,
      call: async (messages, systemPrompt) => {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${key}`;
        const contents = messages.map(m => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        }));
        const body = {
          contents,
          generationConfig: { maxOutputTokens: 2048, temperature: 0.7 },
        };
        if (systemPrompt) {
          body.systemInstruction = { parts: [{ text: systemPrompt }] };
        }
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        if (!res.ok) throw new Error(`Gemini ${res.status}: ${await res.text()}`);
        const data = await res.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text) throw new Error('Gemini: empty response');
        return { text, provider: 'Gemini (gemini-2.0-flash)' };
      },
    });
  });

  // ── 3. MISTRAL (5 key slots) ──────────────────────────────────
  const mistralKeys = [
    process.env.MISTRAL_API_KEY,
    process.env.MISTRAL_API_KEY_2,
    process.env.MISTRAL_API_KEY_3,
    process.env.MISTRAL_API_KEY_4,
    process.env.MISTRAL_API_KEY_5,
  ].filter(Boolean);

  mistralKeys.forEach((key, i) => {
    providers.push({
      name: `Mistral-${i + 1}`,
      key: `mistral_${i}`,
      call: async (messages, systemPrompt) => {
        const res = await fetch('https://api.mistral.ai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${key}`,
          },
          body: JSON.stringify({
            model: 'mistral-small-latest',
            messages: buildOpenAIMessages(messages, systemPrompt),
            max_tokens: 2048,
            temperature: 0.7,
          }),
        });
        if (!res.ok) throw new Error(`Mistral ${res.status}: ${await res.text()}`);
        const data = await res.json();
        return {
          text: data.choices[0].message.content,
          provider: 'Mistral (mistral-small)',
        };
      },
    });
  });

  // ── 4. TOGETHER AI ────────────────────────────────────────────
  // NOTE: env var is TOGETHER_API_KEY (not TOGETHERAI_API_KEY)
  if (process.env.TOGETHER_API_KEY) {
    providers.push({
      name: 'Together',
      key: 'together_0',
      call: async (messages, systemPrompt) => {
        const res = await fetch('https://api.together.xyz/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.TOGETHER_API_KEY}`,
          },
          body: JSON.stringify({
            model: 'meta-llama/Llama-3.3-70B-Instruct-Turbo-Free',
            messages: buildOpenAIMessages(messages, systemPrompt),
            max_tokens: 2048,
            temperature: 0.7,
          }),
        });
        if (!res.ok) throw new Error(`Together ${res.status}: ${await res.text()}`);
        const data = await res.json();
        return {
          text: data.choices[0].message.content,
          provider: 'Together (Llama-3.3-70B)',
        };
      },
    });
  }

  // ── 5. OPENAI ─────────────────────────────────────────────────
  // Uses gpt-4o-mini — cheap and capable
  if (process.env.OPENAI_API_KEY) {
    providers.push({
      name: 'OpenAI',
      key: 'openai_0',
      call: async (messages, systemPrompt) => {
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            messages: buildOpenAIMessages(messages, systemPrompt),
            max_tokens: 2048,
            temperature: 0.7,
          }),
        });
        if (!res.ok) throw new Error(`OpenAI ${res.status}: ${await res.text()}`);
        const data = await res.json();
        return {
          text: data.choices[0].message.content,
          provider: 'OpenAI (gpt-4o-mini)',
        };
      },
    });
  }

  // ── 6. COHERE ─────────────────────────────────────────────────
  if (process.env.COHERE_API_KEY) {
    providers.push({
      name: 'Cohere',
      key: 'cohere_0',
      call: async (messages, systemPrompt) => {
        // Cohere uses a different message format
        const chatHistory = messages.slice(0, -1).map(m => ({
          role: m.role === 'user' ? 'USER' : 'CHATBOT',
          message: m.content,
        }));
        const lastMsg = messages[messages.length - 1]?.content || '';
        const res = await fetch('https://api.cohere.ai/v1/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.COHERE_API_KEY}`,
          },
          body: JSON.stringify({
            model: 'command-r',
            message: lastMsg,
            chat_history: chatHistory,
            preamble: systemPrompt || undefined,
            max_tokens: 2048,
            temperature: 0.7,
          }),
        });
        if (!res.ok) throw new Error(`Cohere ${res.status}: ${await res.text()}`);
        const data = await res.json();
        return {
          text: data.text,
          provider: 'Cohere (command-r)',
        };
      },
    });
  }

  // ── 7. OPENROUTER (many free models) ─────────────────────────
  if (process.env.OPENROUTER_API_KEY) {
    providers.push({
      name: 'OpenRouter',
      key: 'openrouter_0',
      call: async (messages, systemPrompt) => {
        const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
            'HTTP-Referer': 'https://zearn-ai.zealmugumya.workers.dev',
            'X-Title': 'ZEARN AI',
          },
          body: JSON.stringify({
            model: 'meta-llama/llama-3.3-70b-instruct:free',
            messages: buildOpenAIMessages(messages, systemPrompt),
            max_tokens: 2048,
            temperature: 0.7,
          }),
        });
        if (!res.ok) throw new Error(`OpenRouter ${res.status}: ${await res.text()}`);
        const data = await res.json();
        return {
          text: data.choices[0].message.content,
          provider: 'OpenRouter (llama-3.3-70b)',
        };
      },
    });
  }

  return providers;
}

// ── Helper: build OpenAI-style messages array ─────────────────
function buildOpenAIMessages(messages, systemPrompt) {
  const result = [];
  if (systemPrompt) {
    result.push({ role: 'system', content: systemPrompt });
  }
  for (const m of messages) {
    result.push({ role: m.role, content: m.content });
  }
  return result;
}

// ── Main export: callAI ────────────────────────────────────────
// Tries providers in order, skipping any on cooldown.
// Returns { text, provider } or throws if all fail.
export async function callAI(messages, systemPrompt = '') {
  const providers = buildProviders();

  if (!providers.length) {
    throw new Error(
      'No AI providers configured. Add at least GROQ_API_KEY to Render environment variables.'
    );
  }

  const tried = [];

  for (const provider of providers) {
    if (isOnCooldown(provider.key)) {
      console.log(`[AIProviders] ⏭  Skipping ${provider.name} (on cooldown)`);
      continue;
    }

    try {
      console.log(`[AIProviders] 🤖 Trying ${provider.name}…`);
      const result = await provider.call(messages, systemPrompt);
      console.log(`[AIProviders] ✅ ${provider.name} responded`);
      clearCooldown(provider.key); // success — clear any previous cooldown
      return result;
    } catch (err) {
      tried.push(provider.name);
      const msg = err.message || '';
      const isRateLimit =
        msg.includes('429') ||
        msg.includes('quota') ||
        msg.includes('rate') ||
        msg.includes('limit') ||
        msg.includes('exhausted');

      if (isRateLimit) {
        setCooldown(provider.key);
        console.log(`[AIProviders] ⚠  ${provider.name} rate-limited → cooldown`);
      } else {
        console.error(`[AIProviders] ✗  ${provider.name} failed:`, msg);
        // Non-rate-limit errors also get a shorter cooldown to avoid hammering
        cooldowns.set(provider.key, Date.now() + 5 * 60 * 1000);
      }
    }
  }

  throw new Error(
    `All AI providers failed or on cooldown. Tried: ${tried.join(', ')}. ` +
    'Check your API keys in Render environment variables.'
  );
}

// ── Streaming wrapper ──────────────────────────────────────────
// Wraps callAI result as SSE so the frontend's SSE reader works.
// Call this from your Express route with res (the response object).
export async function streamAI(messages, systemPrompt, res) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');

  try {
    const result = await callAI(messages, systemPrompt);

    // Stream the text word-by-word for a nice typing effect
    const words = result.text.split(' ');
    for (let i = 0; i < words.length; i++) {
      const chunk = words[i] + (i < words.length - 1 ? ' ' : '');
      res.write(`data: ${JSON.stringify({ text: chunk, provider: result.provider })}\n\n`);
      // Small delay for typing effect (remove if you want instant)
      await new Promise(r => setTimeout(r, 8));
    }

    // Send done signal
    res.write(`data: ${JSON.stringify({ done: true, provider: result.provider })}\n\n`);
    res.write('data: [DONE]\n\n');
  } catch (err) {
    res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
    res.write('data: [DONE]\n\n');
  } finally {
    res.end();
  }
}

// ── Status helper (for /health and admin routes) ──────────────
export function getProviderStatus() {
  const providers = buildProviders();
  return providers.map(p => ({
    name: p.name,
    status: isOnCooldown(p.key) ? 'cooldown' : 'ready',
    cooldownUntil: cooldowns.get(p.key) || null,
  }));
}
