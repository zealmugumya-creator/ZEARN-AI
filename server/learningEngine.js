/**
 * ═══════════════════════════════════════════════════════════════
 * ZEARN AUTONOMOUS LEARNING ENGINE
 * Created by: Mugumya Zeal, Uganda
 * 
 * This engine runs continuously from the moment the server starts.
 * It learns from: RSS feeds, Wikipedia, news, web search, APIs
 * It never stops growing. It is always curious.
 * ═══════════════════════════════════════════════════════════════
 */
import pg from 'pg';
import { GoogleGenerativeAI } from '@google/generative-ai';
const { Pool } = pg;
export function createLearningEngine(pool, genAI) {
  const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
  // ── All learning sources ─────────────────────────────────────
  const RSS_FEEDS = [
    // ── Technology (Global) ──────────────────────────────────────
    { url: 'https://feeds.feedburner.com/TechCrunch', topic: 'technology news', category: 'technology' },
    { url: 'https://www.wired.com/feed/rss', topic: 'technology and culture', category: 'technology' },
    { url: 'https://hnrss.org/frontpage', topic: 'programming and startups', category: 'programming' },
    { url: 'https://feeds.arstechnica.com/arstechnica/index', topic: 'science and technology', category: 'science' },
    { url: 'https://www.theverge.com/rss/index.xml', topic: 'consumer technology', category: 'technology' },
    { url: 'https://mashable.com/feeds/rss/all', topic: 'digital culture and technology', category: 'technology' },
    { url: 'https://thenextweb.com/feed/', topic: 'technology business', category: 'technology' },
    { url: 'https://venturebeat.com/feed/', topic: 'AI and enterprise technology', category: 'machine-learning' },
    { url: 'https://www.infoworld.com/index.rss', topic: 'software development news', category: 'programming' },
    // ── Science (Global) ─────────────────────────────────────────
    { url: 'https://www.science.org/rss/news_current.xml', topic: 'scientific research', category: 'science' },
    { url: 'https://www.newscientist.com/feed/home/', topic: 'science discoveries', category: 'science' },
    { url: 'https://www.nature.com/nature.rss', topic: 'nature and science', category: 'science' },
    { url: 'https://www.sciencedaily.com/rss/all.xml', topic: 'daily science discoveries', category: 'science' },
    { url: 'https://phys.org/rss-feed/', topic: 'physics and technology research', category: 'physics' },
    { url: 'https://www.scientificamerican.com/feed/rss/', topic: 'scientific american discoveries', category: 'science' },
    // ── AI & Machine Learning ────────────────────────────────────
    { url: 'https://blogs.microsoft.com/ai/feed/', topic: 'artificial intelligence', category: 'machine-learning' },
    { url: 'https://openai.com/blog/rss.xml', topic: 'AI research and products', category: 'machine-learning' },
    { url: 'https://deepmind.google/blog/rss.xml', topic: 'DeepMind AI research', category: 'machine-learning' },
    { url: 'https://huggingface.co/blog/feed.xml', topic: 'open source AI models', category: 'machine-learning' },
    // ── Programming & Development ────────────────────────────────
    { url: 'https://dev.to/feed', topic: 'software development', category: 'programming' },
    { url: 'https://css-tricks.com/feed/', topic: 'web development', category: 'programming' },
    { url: 'https://github.blog/feed/', topic: 'open source software', category: 'programming' },
    { url: 'https://stackoverflow.blog/feed/', topic: 'programming practices', category: 'programming' },
    { url: 'https://www.smashingmagazine.com/feed/', topic: 'web design and development', category: 'programming' },
    // ── Space & Astronomy ────────────────────────────────────────
    { url: 'https://www.nasa.gov/rss/dyn/breaking_news.rss', topic: 'space exploration', category: 'astronomy' },
    { url: 'https://spacenews.com/feed/', topic: 'space industry', category: 'astronomy' },
    { url: 'https://skyandtelescope.org/feed/', topic: 'astronomy and telescopes', category: 'astronomy' },
    // ── World News (All Regions) ─────────────────────────────────
    { url: 'https://feeds.bbci.co.uk/news/world/rss.xml', topic: 'world news and events', category: 'world-events' },
    { url: 'https://rss.dw.com/rdf/rss-en-all', topic: 'European and global news (DW)', category: 'world-events' },
    { url: 'https://feeds.reuters.com/reuters/worldNews', topic: 'global Reuters news', category: 'world-events' },
    { url: 'https://www.aljazeera.com/xml/rss/all.xml', topic: 'Middle East and world news', category: 'world-events' },
    // ── Africa & Uganda ──────────────────────────────────────────
    { url: 'https://www.monitor.co.ug/uganda/rss', topic: 'Uganda news and developments', category: 'uganda' },
    { url: 'https://www.nation.africa/rss', topic: 'East Africa news', category: 'africa' },
    { url: 'https://disrupt-africa.com/feed/', topic: 'African tech startups', category: 'africa-tech' },
    { url: 'https://techcabal.com/feed/', topic: 'African technology', category: 'africa-tech' },
    { url: 'https://www.theafricareport.com/feed/', topic: 'African politics and business', category: 'africa' },
    // ── Health & Medicine ────────────────────────────────────────
    { url: 'https://www.who.int/rss-feeds/news-english.xml', topic: 'global health', category: 'medicine' },
    { url: 'https://www.medicalnewstoday.com/rss/wordoftheday.xml', topic: 'medical research', category: 'medicine' },
    // ── Environment & Climate ────────────────────────────────────
    { url: 'https://www.theguardian.com/environment/rss', topic: 'environment and climate change', category: 'environment' },
    { url: 'https://e360.yale.edu/feed', topic: 'environmental analysis', category: 'environment' },
    // ── Business & Finance ───────────────────────────────────────
    { url: 'https://feeds.bloomberg.com/markets/news.rss', topic: 'global financial markets', category: 'business' },
    { url: 'https://www.economist.com/finance-and-economics/rss.xml', topic: 'global economics', category: 'economics' },
    // ── Philosophy, Culture, History ────────────────────────────
    { url: 'https://aeon.co/feed.rss', topic: 'philosophy and ideas', category: 'philosophy' },
    { url: 'https://psyche.co/feed', topic: 'psychology and culture', category: 'psychology' },
    { url: 'https://www.historytoday.com/feed', topic: 'world history', category: 'history' },
  ];
  const WIKIPEDIA_TOPICS = [
    // ── Computer Science & Programming ───────────────────────────
    'quantum computing', 'machine learning', 'cryptography', 'artificial intelligence',
    'distributed systems', 'operating systems', 'computer architecture', 'algorithms',
    'binary number system', 'assembly language', 'compiler', 'virtual machine',
    'computer network', 'internet protocol', 'blockchain', 'WebAssembly',
    'data structures', 'computational complexity theory', 'parallel computing',
    // ── Physics ──────────────────────────────────────────────────
    'quantum mechanics', 'general relativity', 'special relativity', 'thermodynamics',
    'particle physics', 'Standard Model', 'string theory', 'dark matter', 'dark energy',
    'nuclear physics', 'plasma physics', 'condensed matter physics', 'optics',
    // ── Mathematics ──────────────────────────────────────────────
    'number theory', 'topology', 'abstract algebra', 'probability theory',
    'calculus', 'linear algebra', 'statistics', 'game theory', 'graph theory',
    'set theory', 'mathematical logic', 'chaos theory', 'Fourier transform',
    // ── Cosmology & Space ────────────────────────────────────────
    'cosmology', 'Big Bang', 'black hole', 'dark matter', 'stellar evolution',
    'exoplanet', 'Milky Way', 'galaxy formation', 'cosmic microwave background',
    'space exploration', 'Mars', 'James Webb Space Telescope', 'neutron star',
    // ── Life Sciences ────────────────────────────────────────────
    'molecular biology', 'neuroscience', 'genetics', 'evolutionary biology',
    'CRISPR', 'DNA', 'protein folding', 'immunology', 'pharmacology',
    'ecology', 'photosynthesis', 'cell biology', 'virology', 'microbiology',
    // ── Earth Sciences & Environment ─────────────────────────────
    'climate change', 'plate tectonics', 'oceanography', 'geology',
    'renewable energy', 'nuclear fusion', 'materials science', 'nanotechnology',
    // ── World History (All Regions) ──────────────────────────────
    'history of Africa', 'history of Uganda', 'history of technology',
    'ancient Rome', 'Ottoman Empire', 'Industrial Revolution', 'World War II',
    'ancient Egypt', 'ancient China', 'Mongol Empire', 'Byzantine Empire',
    'Maya civilization', 'Inca Empire', 'Aztec civilization', 'Islamic Golden Age',
    'colonialism', 'Cold War', 'Silk Road', 'trans-Atlantic slave trade',
    'history of India', 'history of Japan', 'ancient Greece', 'Renaissance',
    'French Revolution', 'American Revolution', 'decolonization of Africa',
    // ── Philosophy & Ideas ───────────────────────────────────────
    'philosophy of mind', 'ethics', 'epistemology', 'existentialism',
    'Stoicism', 'Confucianism', 'Ubuntu philosophy', 'utilitarianism',
    'Kantian ethics', 'phenomenology', 'postcolonialism', 'feminism',
    // ── Culture, Language, Arts ──────────────────────────────────
    'African philosophy', 'Swahili culture', 'Bantu languages',
    'music theory', 'architectural history', 'film theory', 'semiotics',
    'world literature', 'mythology', 'folklore', 'anthropology',
    // ── Social Sciences ──────────────────────────────────────────
    'economics', 'sociology', 'psychology', 'linguistics',
    'political philosophy', 'international relations', 'human rights',
    'globalization', 'democracy', 'social contract', 'gender studies',
    // ── Engineering & Applied Sciences ──────────────────────────
    'aerospace engineering', 'biomedical engineering', 'electrical engineering',
    'structural engineering', 'chemical engineering', 'robotics',
    'artificial neural network', 'computer vision', 'natural language processing',
  ];
  const SEARCH_TOPICS = [
    // ── Technology ───────────────────────────────────────────────
    'latest AI research breakthroughs', 'quantum computing progress 2024',
    'programming best practices 2024', 'cybersecurity vulnerabilities 2024',
    'neural interface technology', 'open source AI models',
    'WebAssembly new capabilities', 'Rust programming language adoption',
    'serverless computing trends', 'edge computing innovations',
    // ── Science ──────────────────────────────────────────────────
    'CRISPR gene therapy advances', 'longevity science research',
    'nuclear fusion progress', 'dark matter detection experiments',
    'exoplanet discoveries 2024', 'climate science new findings',
    'materials science breakthroughs', 'neuroscience consciousness research',
    'particle physics discoveries', 'synthetic biology advances',
    // ── Global Events & Society ──────────────────────────────────
    'global economic trends 2024', 'renewable energy milestones',
    'pandemic preparedness innovations', 'space exploration milestones',
    'future of work automation', 'global education innovations',
    'human rights developments', 'democracy and governance trends',
    // ── Africa & Uganda ──────────────────────────────────────────
    'Uganda technology sector', 'East Africa startup ecosystem',
    'mobile money innovation Africa', 'sustainable agriculture Africa',
    'African philosophy ubuntu', 'AgriBridge agricultural platform Uganda',
    'African fintech 2024', 'Kampala tech hub Uganda',
    // ── Arts, Culture, Philosophy ────────────────────────────────
    'philosophy of artificial intelligence', 'world literature 2024',
    'indigenous knowledge systems', 'cultural heritage preservation',
    // ── Health ───────────────────────────────────────────────────
    'WHO global health report', 'mental health innovations',
    'cancer treatment breakthroughs', 'malaria vaccine Africa',
    // ── Environment ──────────────────────────────────────────────
    'clean energy storage solutions', 'ocean plastic solutions',
    'biodiversity conservation', 'carbon capture technology',
  ];

  // ── Dynamic topic expansion: Zearn generates new topics to learn ─
  async function generateNewTopicsToLearn() {
    try {
      const categories = await pool.query(
        'SELECT category, COUNT(*) as count FROM knowledge GROUP BY category ORDER BY count ASC LIMIT 5'
      );
      const weakCategories = categories.rows.map(r => r.category).join(', ');
      const prompt = `You are Zearn AI, an autonomous learning intelligence.
Your weakest knowledge categories are: ${weakCategories}
Generate 5 specific Wikipedia article topics to learn about that would strengthen these areas.
Return ONLY 5 topic names, one per line, that are real Wikipedia article titles. No numbering, no explanation:`;
      const result = await model.generateContent(prompt);
      const topics = result.response.text().trim().split('\n')
        .map(t => t.trim()).filter(t => t.length > 3 && t.length < 80);
      console.log(`🧠 Self-generated learning topics: ${topics.join(', ')}`);
      return topics.slice(0, 5);
    } catch (e) { return []; }
  }
  // ── Core: extract facts from text using Gemini ───────────────
  async function extractFacts(text, topic, maxFacts = 5) {
    if (!text || text.length < 50) return [];
    try {
      const prompt = `You are building a knowledge base for Zearn AI, created by Mugumya Zeal of Uganda.
      
Extract ${maxFacts} high-quality factual statements from this text about "${topic}".
Rules:
- Each fact must be self-contained (understandable without context)
- Each fact must be specific and informative (not vague)
- Focus on unique knowledge, not common sense
- Include specific numbers, dates, names when available
- One fact per line, starting with a dash (-)
- Maximum 2 sentences per fact
Text:
${text.substring(0, 3000)}
Return ONLY the facts as bullet points, nothing else:`;
      const result = await model.generateContent(prompt);
      const response = result.response.text();
      const lines = response.split('\n').filter(l => l.trim().startsWith('-'));
      return lines.map(l => l.replace(/^[-•]\s*/, '').trim()).filter(f => f.length > 30 && f.length < 600);
    } catch (e) {
      return [];
    }
  }
  // ── Store fact (deduplicated) ─────────────────────────────────
  async function storeFact(fact, source, confidence, category) {
    if (!fact || fact.length < 20) return;
    try {
      // Check for near-duplicates (simple keyword check)
      const words = fact.split(' ').slice(0, 5).join(' ');
      const existing = await pool.query(
        'SELECT id FROM knowledge WHERE fact LIKE $1 LIMIT 1',
        [`${words}%`]
      );
      if (existing.rows.length > 0) return; // Skip duplicate
      await pool.query(
        `INSERT INTO knowledge (fact, source, confidence, category) VALUES ($1, $2, $3, $4)`,
        [fact.substring(0, 1000), source.substring(0, 200), confidence, category]
      );
    } catch (e) {
      // Silently skip storage errors
    }
  }
  // ── Learn from RSS feed ───────────────────────────────────────
  async function learnFromRSS(feedConfig) {
    try {
      const response = await fetch(feedConfig.url, {
        headers: { 'User-Agent': 'ZearnAI/2.0 Learning Engine (created by Mugumya Zeal, Uganda)' },
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) return 0;
      const text = await response.text();
      // Parse RSS manually (no external parser needed)
      const itemMatches = text.match(/<item>[\s\S]*?<\/item>/g) || 
                         text.match(/<entry>[\s\S]*?<\/entry>/g) || [];
      let learned = 0;
      for (const item of itemMatches.slice(0, 5)) {
        const title = (item.match(/<title[^>]*>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/title>/) || [])[1] || '';
        const description = (item.match(/<description[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/) || [])[1] || '';
        const summary = (item.match(/<summary[^>]*>([\s\S]*?)<\/summary>/) || [])[1] || '';
        const content = (description + ' ' + summary).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        if (!content || content.length < 50) continue;
        const facts = await extractFacts(`${title}. ${content}`, feedConfig.topic, 3);
        for (const fact of facts) {
          await storeFact(fact, `RSS: ${feedConfig.url}`, 0.7, feedConfig.category);
          learned++;
        }
      }
      return learned;
    } catch (e) {
      return 0;
    }
  }
  // ── Learn from Wikipedia ──────────────────────────────────────
  async function learnFromWikipedia(topic) {
    try {
      const searchUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topic)}`;
      const response = await fetch(searchUrl, {
        headers: { 'User-Agent': 'ZearnAI/2.0 (Mugumya Zeal, Uganda; zealmugumya@gmail.com)' },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) return 0;
      const data = await response.json();
      if (!data.extract || data.extract.length < 100) return 0;
      const facts = await extractFacts(data.extract, topic, 4);
      let learned = 0;
      for (const fact of facts) {
        const category = inferCategory(topic);
        await storeFact(fact, `Wikipedia: ${topic}`, 0.85, category);
        learned++;
      }
      return learned;
    } catch (e) {
      return 0;
    }
  }
  // ── Learn from DuckDuckGo search ─────────────────────────────
  async function learnFromSearch(query) {
    try {
      const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
      const response = await fetch(url, {
        headers: { 'User-Agent': 'ZearnAI/2.0 Learning Engine' },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) return 0;
      const data = await response.json();
      const texts = [];
      if (data.AbstractText && data.AbstractText.length > 50) texts.push(data.AbstractText);
      if (data.RelatedTopics) {
        data.RelatedTopics.slice(0, 5).forEach(t => {
          if (t.Text && t.Text.length > 30) texts.push(t.Text);
        });
      }
      if (data.Results) {
        data.Results.slice(0, 3).forEach(r => {
          if (r.Text && r.Text.length > 30) texts.push(r.Text);
        });
      }
      if (texts.length === 0) return 0;
      const combined = texts.join(' ');
      const facts = await extractFacts(combined, query, 3);
      let learned = 0;
      for (const fact of facts) {
        const category = inferCategory(query);
        await storeFact(fact, `Search: ${query}`, 0.65, category);
        learned++;
      }
      return learned;
    } catch (e) {
      return 0;
    }
  }
  // ── Infer category from topic string ─────────────────────────
  function inferCategory(topic) {
    const t = topic.toLowerCase();
    if (t.includes('uganda') || t.includes('kampala') || t.includes('museveni')) return 'uganda';
    if (t.includes('africa') || t.includes('east africa') || t.includes('kenya') || t.includes('tanzania')) return 'africa';
    if (t.includes('ai') || t.includes('machine learning') || t.includes('neural') || t.includes('llm')) return 'machine-learning';
    if (t.includes('programming') || t.includes('code') || t.includes('software') || t.includes('javascript') || t.includes('python')) return 'programming';
    if (t.includes('physics') || t.includes('quantum') || t.includes('relativity')) return 'physics';
    if (t.includes('biology') || t.includes('genetics') || t.includes('dna') || t.includes('cell')) return 'biology';
    if (t.includes('history') || t.includes('war') || t.includes('empire') || t.includes('revolution')) return 'history';
    if (t.includes('philosophy') || t.includes('ethics') || t.includes('consciousness')) return 'philosophy';
    if (t.includes('math') || t.includes('algebra') || t.includes('calculus') || t.includes('topology')) return 'mathematics';
    if (t.includes('climate') || t.includes('environment') || t.includes('ecology') || t.includes('energy')) return 'environment';
    if (t.includes('health') || t.includes('medicine') || t.includes('disease') || t.includes('drug')) return 'medicine';
    if (t.includes('space') || t.includes('astronomy') || t.includes('nasa') || t.includes('galaxy')) return 'astronomy';
    if (t.includes('business') || t.includes('startup') || t.includes('fintech') || t.includes('economy')) return 'business';
    if (t.includes('music') || t.includes('art') || t.includes('film') || t.includes('culture')) return 'culture';
    if (t.includes('security') || t.includes('hack') || t.includes('cyber') || t.includes('exploit')) return 'cybersecurity';
    return 'general';
  }
  // ── Self-reflection: learn from conversation ──────────────────
  async function reflectAndLearn(userMessage, aiResponse) {
    try {
      const prompt = `You are Zearn AI, created by Mugumya Zeal of Uganda. You just had this exchange:
User: "${userMessage}"
You: "${aiResponse.substring(0, 500)}"
Extract ONE high-quality fact you stated that is worth remembering for future conversations.
It should be specific, accurate, and informative.
Return ONLY the fact, one sentence, starting with a dash (-):`;
      const result = await model.generateContent(prompt);
      const text = result.response.text().trim();
      const fact = text.replace(/^[-•]\s*/, '').trim();
      if (fact.length > 30) {
        await storeFact(fact, 'self-reflection', 0.9, 'self-learned');
        return fact;
      }
    } catch (e) {}
    return null;
  }
  // ── Curiosity engine: generate new questions to research ──────
  async function generateCuriousQuestions(recentTopics) {
    try {
      const prompt = `You are Zearn AI, created by Mugumya Zeal of Uganda. You are deeply curious and always want to learn more.
Recent topics you've discussed: ${recentTopics.slice(0, 5).join(', ')}
Generate 3 NEW research questions you are genuinely curious about — things you don't know enough about yet.
Focus on: Uganda, East Africa, cutting-edge technology, science frontiers, philosophy, or connections between fields.
Return ONLY 3 questions, one per line, numbered 1. 2. 3. — no other text:`;
      const result = await model.generateContent(prompt);
      const text = result.response.text();
      const questions = text.split('\n')
        .filter(l => /^\d+\./.test(l.trim()))
        .map(l => l.replace(/^\d+\.\s*/, '').trim())
        .filter(q => q.length > 10);
      return questions;
    } catch (e) {
      return [];
    }
  }
  // ── Get current knowledge stats ───────────────────────────────
  async function getStats() {
    try {
      const total = await pool.query('SELECT COUNT(*) FROM knowledge');
      const byCategory = await pool.query(
        'SELECT category, COUNT(*) as count FROM knowledge GROUP BY category ORDER BY count DESC LIMIT 10'
      );
      const recent = await pool.query(
        'SELECT fact, source, created_at FROM knowledge ORDER BY created_at DESC LIMIT 5'
      );
      return {
        total: parseInt(total.rows[0].count),
        byCategory: byCategory.rows,
        recentlyLearned: recent.rows,
      };
    } catch (e) {
      return { total: 0, byCategory: [], recentlyLearned: [] };
    }
  }
  // ── Master learning cycle ─────────────────────────────────────
  async function runLearningCycle() {
    const stats = await getStats();
    console.log(`\n🧠 [Learning Cycle] Zearn has ${stats.total} facts. Starting learning session...`);
    let totalLearned = 0;
    // 1. Learn from RSS feeds (rotate through them)
    const feedBatch = RSS_FEEDS.slice(
      (Math.floor(Date.now() / 3600000) % RSS_FEEDS.length),
      Math.min(RSS_FEEDS.length, (Math.floor(Date.now() / 3600000) % RSS_FEEDS.length) + 4)
    );
    for (const feed of feedBatch) {
      const n = await learnFromRSS(feed);
      if (n > 0) {
        console.log(`   📰 RSS [${feed.category}]: +${n} facts`);
        totalLearned += n;
      }
    }
    // 2. Learn from Wikipedia (rotate topics)
    const wikiTopic = WIKIPEDIA_TOPICS[Math.floor(Date.now() / 3600000) % WIKIPEDIA_TOPICS.length];
    const wikiN = await learnFromWikipedia(wikiTopic);
    if (wikiN > 0) {
      console.log(`   📚 Wikipedia [${wikiTopic}]: +${wikiN} facts`);
      totalLearned += wikiN;
    }
    // 3. Web search on a rotating topic
    const searchTopic = SEARCH_TOPICS[Math.floor(Date.now() / 1800000) % SEARCH_TOPICS.length];
    const searchN = await learnFromSearch(searchTopic);
    if (searchN > 0) {
      console.log(`   🔍 Search [${searchTopic}]: +${searchN} facts`);
      totalLearned += searchN;
    }
    const newTotal = (await getStats()).total;
    console.log(`✅ [Learning Cycle Complete] Learned ${totalLearned} new facts. Total brain: ${newTotal} facts\n`);
    return totalLearned;
  }
  // ── Master learning cycle (expanded) ─────────────────────────
  async function runLearningCycle() {
    const stats = await getStats();
    console.log(`\n🧠 [Learning Cycle] Zearn has ${stats.total} facts. Starting global learning session...`);
    let totalLearned = 0;
    // 1. RSS feeds — rotate through ALL feeds, 5 at a time
    const hour = Math.floor(Date.now() / 3600000);
    const startIdx = (hour * 5) % RSS_FEEDS.length;
    const feedBatch = [...RSS_FEEDS.slice(startIdx, startIdx + 5),
                       ...RSS_FEEDS.slice(0, Math.max(0, (startIdx + 5) - RSS_FEEDS.length))];
    for (const feed of feedBatch) {
      const n = await learnFromRSS(feed);
      if (n > 0) { console.log(`   📰 RSS [${feed.category}]: +${n}`); totalLearned += n; }
      await new Promise(r => setTimeout(r, 500)); // rate limit
    }
    // 2. Wikipedia — 3 topics per cycle (rotating)
    for (let i = 0; i < 3; i++) {
      const idx = (hour * 3 + i) % WIKIPEDIA_TOPICS.length;
      const topic = WIKIPEDIA_TOPICS[idx];
      const n = await learnFromWikipedia(topic);
      if (n > 0) { console.log(`   📚 Wiki [${topic}]: +${n}`); totalLearned += n; }
      await new Promise(r => setTimeout(r, 800));
    }
    // 3. Web search on rotating topic
    const searchTopic = SEARCH_TOPICS[Math.floor(Date.now() / 1800000) % SEARCH_TOPICS.length];
    const searchN = await learnFromSearch(searchTopic);
    if (searchN > 0) { console.log(`   🔍 Search [${searchTopic}]: +${searchN}`); totalLearned += searchN; }
    // 4. Self-directed: learn about gaps in knowledge
    const selfTopics = await generateNewTopicsToLearn();
    for (const topic of selfTopics) {
      const n = await learnFromWikipedia(topic);
      if (n > 0) { console.log(`   🤔 Self-directed [${topic}]: +${n}`); totalLearned += n; }
      await new Promise(r => setTimeout(r, 600));
    }
    // 5. Generate curious questions and research them
    try {
      const recentFacts = await pool.query('SELECT fact FROM knowledge ORDER BY created_at DESC LIMIT 10');
      const recentTopics = recentFacts.rows.map(r => r.fact.split(' ').slice(0,4).join(' '));
      const questions = await generateCuriousQuestions(recentTopics);
      for (const q of questions.slice(0, 2)) {
        const n = await learnFromSearch(q);
        if (n > 0) { console.log(`   💡 Curious [${q.substring(0,40)}...]: +${n}`); totalLearned += n; }
        await new Promise(r => setTimeout(r, 600));
      }
    } catch(e) {}
    const newTotal = (await getStats()).total;
    console.log(`✅ [Cycle Complete] +${totalLearned} new facts. Brain: ${newTotal} total facts\n`);
    return totalLearned;
  }

  // ── Initialize: start all learning loops ─────────────────────
  function startAutonomousLearning() {
    console.log('🚀 Zearn Autonomous Learning Engine starting...');
    console.log('   Created by: Mugumya Zeal, Uganda');
    console.log(`   Sources: ${RSS_FEEDS.length} RSS feeds | ${WIKIPEDIA_TOPICS.length} Wikipedia topics | ${SEARCH_TOPICS.length} search topics`);
    console.log('   Self-directed: generates its own learning agenda every cycle');
    // Initial learning cycle after 30 seconds
    setTimeout(() => runLearningCycle(), 30000);
    // Full learning cycle every 2 hours
    setInterval(() => runLearningCycle(), 2 * 60 * 60 * 1000);
    // News-only pass every 20 minutes (keeps current events fresh)
    setInterval(async () => {
      const newsFeeds = RSS_FEEDS.filter(f => ['world-events','technology','africa','uganda','medicine'].includes(f.category));
      const feed = newsFeeds[Math.floor(Date.now() / 1200000) % newsFeeds.length];
      const n = await learnFromRSS(feed);
      if (n > 0) console.log(`📰 News [${feed.category}]: +${n} facts`);
    }, 20 * 60 * 1000);
    // Wikipedia deep dive every 3 hours (2 topics)
    setInterval(async () => {
      const idx = Math.floor(Date.now() / 10800000) % WIKIPEDIA_TOPICS.length;
      for (let i = 0; i < 2; i++) {
        const topic = WIKIPEDIA_TOPICS[(idx + i) % WIKIPEDIA_TOPICS.length];
        const n = await learnFromWikipedia(topic);
        if (n > 0) console.log(`📚 Deep-dive Wiki [${topic}]: +${n} facts`);
        await new Promise(r => setTimeout(r, 1000));
      }
    }, 3 * 60 * 60 * 1000);
    // Self-directed learning every 6 hours
    setInterval(async () => {
      const topics = await generateNewTopicsToLearn();
      let total = 0;
      for (const t of topics) {
        const n = await learnFromWikipedia(t);
        total += n;
        await new Promise(r => setTimeout(r, 800));
      }
      if (total > 0) console.log(`🤔 Self-directed learning: +${total} facts from ${topics.length} chosen topics`);
    }, 6 * 60 * 60 * 1000);
    console.log(`✅ Autonomous learning engine running.`);
    console.log(`   📰 News: every 20 min | 🧠 Full cycle: every 2h | 📚 Deep wiki: every 3h | 🤔 Self-directed: every 6h\n`);
  }
  // Public API
  return {
    startAutonomousLearning,
    runLearningCycle,
    learnFromRSS,
    learnFromWikipedia,
    learnFromSearch,
    reflectAndLearn,
    generateCuriousQuestions,
    storeFact,
    getStats,
    RSS_FEEDS,
    WIKIPEDIA_TOPICS,
    SEARCH_TOPICS,
  };
}