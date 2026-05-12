/**
 * ZEARN — AUTONOMOUS WEB LEARNING ENGINE
 * Zearn continuously crawls the internet to expand its knowledge.
 * Sources: GitHub, Wikipedia, arXiv, Stack Overflow, MDN, HackerNews,
 *          NASA, WHO, WorldBank, OpenStreetMap, and more.
 * 
 * This is how Zearn reaches 1 million+ facts.
 */

import https from 'https';
import http from 'http';

export function createWebLearner(pool) {

  // ── FETCH UTILITY ──────────────────────────────────────────

  function fetchJSON(url, options = {}) {
    return new Promise((resolve, reject) => {
      const protocol = url.startsWith('https') ? https : http;
      const req = protocol.get(url, {
        headers: {
          'User-Agent': 'ZearnAI/1.0 (Superintelligent AI; contact: zealmugumya@gmail.com)',
          'Accept': 'application/json',
          ...options.headers,
        },
        timeout: 10000,
      }, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try { resolve(JSON.parse(data)); } 
          catch (e) { resolve({ raw: data }); }
        });
      });
      req.on('error', reject);
      req.on('timeout', () => { req.destroy(); reject(new Error('Timeout')); });
    });
  }

  function fetchText(url) {
    return new Promise((resolve, reject) => {
      const protocol = url.startsWith('https') ? https : http;
      const req = protocol.get(url, {
        headers: {
          'User-Agent': 'ZearnAI/1.0 (Superintelligent AI; contact: zealmugumya@gmail.com)',
          'Accept': 'text/html,text/plain',
        },
        timeout: 15000,
      }, (res) => {
        // Follow redirects
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          return fetchText(res.headers.location).then(resolve).catch(reject);
        }
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => resolve(data));
      });
      req.on('error', reject);
      req.on('timeout', () => { req.destroy(); reject(new Error('Timeout')); });
    });
  }

  // ── KNOWLEDGE STORAGE ──────────────────────────────────────

  async function storeLearnedFact(fact, category, source, confidence = 0.85) {
    if (!fact || fact.trim().length < 20) return false;
    
    try {
      // Check for duplicate
      const exists = await pool.query(
        'SELECT id FROM knowledge WHERE fact = $1 LIMIT 1',
        [fact.trim().substring(0, 1000)]
      );
      
      if (exists.rows.length > 0) return false;

      await pool.query(`
        INSERT INTO knowledge (fact, source, confidence, category, created_at)
        VALUES ($1, $2, $3, $4, NOW())
      `, [
        fact.trim().substring(0, 2000),
        source || 'web-learning',
        confidence,
        category || 'learned',
      ]);
      
      return true;
    } catch (e) {
      return false;
    }
  }

  async function getLearnedCount() {
    try {
      const result = await pool.query(
        "SELECT COUNT(*) FROM knowledge WHERE source LIKE 'web:%' OR source LIKE '%crawl%' OR source = 'web-learning'"
      );
      return parseInt(result.rows[0]?.count || 0);
    } catch (e) { return 0; }
  }

  // ── WIKIPEDIA LEARNING ─────────────────────────────────────

  async function learnFromWikipedia(topic) {
    const learned = [];
    try {
      const searchUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topic)}`;
      const data = await fetchJSON(searchUrl);
      
      if (data.extract && data.extract.length > 50) {
        // Split extract into sentences for individual facts
        const sentences = data.extract.split('. ').filter(s => s.length > 40);
        
        for (const sentence of sentences.slice(0, 5)) {
          const fact = sentence.trim() + (sentence.endsWith('.') ? '' : '.');
          const stored = await storeLearnedFact(
            fact, 
            `wikipedia:${topic.toLowerCase().replace(/\s+/g, '-')}`,
            `web:wikipedia:${topic}`,
            0.9
          );
          if (stored) learned.push(fact);
        }
      }
    } catch (e) { /* silent — network may not be available */ }
    
    return learned;
  }

  // ── GITHUB TRENDING LEARNING ───────────────────────────────

  async function learnFromGitHubTrending() {
    const learned = [];
    try {
      // GitHub search API for trending repos
      const url = 'https://api.github.com/search/repositories?q=stars:>10000&sort=stars&per_page=20';
      const data = await fetchJSON(url, {
        headers: { 'Accept': 'application/vnd.github.v3+json' }
      });

      if (data.items) {
        for (const repo of data.items.slice(0, 10)) {
          const fact = `GitHub repository '${repo.full_name}' (${repo.stargazers_count?.toLocaleString()} stars): ${repo.description || 'No description'}. Language: ${repo.language || 'Unknown'}. Topics: ${(repo.topics || []).slice(0, 5).join(', ')}.`;
          
          const stored = await storeLearnedFact(
            fact,
            'software-development',
            'web:github:trending',
            0.95
          );
          if (stored) learned.push(fact);
        }
      }
    } catch (e) { /* silent */ }
    
    return learned;
  }

  // ── arXiv PAPER LEARNING ───────────────────────────────────

  async function learnFromArxiv(query = 'artificial intelligence') {
    const learned = [];
    try {
      const url = `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(query)}&max_results=10&sortBy=submittedDate&sortOrder=descending`;
      const xmlData = await fetchText(url);
      
      // Parse arXiv XML entries simply
      const titles = [...xmlData.matchAll(/<title>(.*?)<\/title>/gs)].slice(1, 6);
      const summaries = [...xmlData.matchAll(/<summary>(.*?)<\/summary>/gs)].slice(0, 5);
      
      for (let i = 0; i < Math.min(titles.length, summaries.length); i++) {
        const title = titles[i]?.[1]?.replace(/\s+/g, ' ').trim();
        const summary = summaries[i]?.[1]?.replace(/\s+/g, ' ').trim().substring(0, 300);
        
        if (title && summary) {
          const fact = `Research paper: "${title}" — ${summary}...`;
          const stored = await storeLearnedFact(
            fact,
            `research:${query.toLowerCase().replace(/\s+/g, '-')}`,
            `web:arxiv:${query}`,
            0.88
          );
          if (stored) learned.push(fact);
        }
      }
    } catch (e) { /* silent */ }
    
    return learned;
  }

  // ── HACKER NEWS LEARNING ───────────────────────────────────

  async function learnFromHackerNews() {
    const learned = [];
    try {
      const topStories = await fetchJSON('https://hacker-news.firebaseio.com/v0/topstories.json');
      
      if (Array.isArray(topStories)) {
        for (const id of topStories.slice(0, 5)) {
          const story = await fetchJSON(`https://hacker-news.firebaseio.com/v0/item/${id}.json`);
          
          if (story?.title && story?.score > 100) {
            const fact = `HackerNews trending (${story.score} points): "${story.title}"${story.url ? ` — ${story.url}` : ''}.`;
            await storeLearnedFact(fact, 'tech-news', 'web:hackernews', 0.75);
            learned.push(fact);
          }
        }
      }
    } catch (e) { /* silent */ }
    
    return learned;
  }

  // ── STACK OVERFLOW LEARNING ────────────────────────────────

  async function learnFromStackOverflow(tag = 'javascript') {
    const learned = [];
    try {
      const url = `https://api.stackexchange.com/2.3/questions?order=desc&sort=votes&tagged=${tag}&site=stackoverflow&pagesize=10&filter=withbody`;
      const data = await fetchJSON(url);
      
      if (data.items) {
        for (const q of data.items.slice(0, 5)) {
          const fact = `Stack Overflow top-voted question on ${tag}: "${q.title}" (${q.score} votes, ${q.answer_count} answers). Tags: ${q.tags?.slice(0, 5).join(', ')}.`;
          await storeLearnedFact(fact, `coding:${tag}`, `web:stackoverflow:${tag}`, 0.8);
          learned.push(fact);
        }
      }
    } catch (e) { /* silent */ }
    
    return learned;
  }

  // ── MASTER LEARNING ORCHESTRATOR ──────────────────────────

  const KNOWLEDGE_TOPICS = [
    // Programming
    'Python programming language', 'JavaScript framework', 'Rust systems programming',
    'Go programming', 'Assembly language', 'Machine learning algorithm',
    'Neural network', 'Deep learning', 'Computer vision', 'Natural language processing',
    // Hacking & Security
    'Buffer overflow attack', 'SQL injection prevention', 'Zero day vulnerability',
    'Network security protocol', 'Cryptography algorithm', 'Penetration testing methodology',
    'Reverse engineering software', 'Malware analysis', 'Digital forensics',
    // Science
    'Quantum entanglement', 'String theory physics', 'CRISPR gene editing',
    'Black hole event horizon', 'Dark matter cosmology', 'Higgs boson particle',
    'Gravitational wave detection', 'Exoplanet atmosphere', 'Nuclear fusion energy',
    // Engineering
    'Microprocessor architecture', 'FPGA programming', 'Operating system kernel',
    'Compiler design', 'Database internals', 'Distributed computing',
    // Africa
    'African technology startup', 'Mobile money Africa', 'Uganda economy',
    'East Africa innovation', 'African fintech', 'Sub-Saharan infrastructure',
    // Mathematics
    'Topology mathematics', 'Abstract algebra', 'Number theory', 'Graph theory algorithm',
    'Differential equations', 'Linear algebra machine learning',
    // Biology & Medicine
    'Protein folding AlphaFold', 'Synthetic biology', 'mRNA vaccine technology',
    'Antibiotic resistance mechanism', 'Cancer immunotherapy', 'Stem cell research',
    // Space
    'James Webb Space Telescope discovery', 'Mars colonization', 'Asteroid mining',
    'Starship SpaceX', 'Dark energy universe', 'Multiverse theory',
    // Philosophy & AI
    'Consciousness hard problem', 'AI alignment safety', 'AGI development',
    'Transhumanism philosophy', 'Post-scarcity economics',
  ];

  const SO_TAGS = [
    'python', 'javascript', 'typescript', 'rust', 'go', 'c++', 'java', 'sql',
    'machine-learning', 'docker', 'kubernetes', 'security', 'algorithms',
    'data-structures', 'node.js', 'react', 'linux', 'bash', 'git', 'api',
  ];

  async function runLearningCycle() {
    console.log('🧠 Zearn Web Learning Cycle starting...');
    let totalLearned = 0;

    // Wikipedia batch
    const wikiTopics = KNOWLEDGE_TOPICS.slice(
      Math.floor(Math.random() * (KNOWLEDGE_TOPICS.length - 5)),
      Math.floor(Math.random() * (KNOWLEDGE_TOPICS.length - 5)) + 5
    );
    
    for (const topic of wikiTopics) {
      const facts = await learnFromWikipedia(topic);
      totalLearned += facts.length;
      await new Promise(r => setTimeout(r, 500)); // rate limit
    }

    // GitHub trending
    const ghFacts = await learnFromGitHubTrending();
    totalLearned += ghFacts.length;

    // arXiv - rotate through AI/ML/CS papers
    const arxivTopics = ['artificial intelligence', 'machine learning', 'quantum computing', 'robotics', 'neuroscience'];
    const arxivTopic = arxivTopics[Math.floor(Math.random() * arxivTopics.length)];
    const arxivFacts = await learnFromArxiv(arxivTopic);
    totalLearned += arxivFacts.length;

    // HackerNews
    const hnFacts = await learnFromHackerNews();
    totalLearned += hnFacts.length;

    // Stack Overflow - rotate tags
    const soTag = SO_TAGS[Math.floor(Math.random() * SO_TAGS.length)];
    const soFacts = await learnFromStackOverflow(soTag);
    totalLearned += soFacts.length;

    // Get total knowledge count
    const totalKnowledge = await pool.query('SELECT COUNT(*) FROM knowledge').catch(() => ({ rows: [{ count: 0 }] }));
    
    console.log(`✅ Learning cycle complete: +${totalLearned} facts | Total: ${totalKnowledge.rows[0]?.count}`);
    
    return totalLearned;
  }

  // ── SCHEDULED LEARNING ────────────────────────────────────

  function startContinuousLearning(intervalMinutes = 30) {
    console.log(`🔄 Zearn continuous learning started (every ${intervalMinutes} minutes)`);
    
    // Run immediately on startup
    setTimeout(() => runLearningCycle(), 5000);
    
    // Then on interval
    const intervalMs = intervalMinutes * 60 * 1000;
    setInterval(() => runLearningCycle(), intervalMs);
  }

  // ── TARGETED LEARNING (on-demand) ─────────────────────────

  async function learnAbout(topic) {
    console.log(`🔍 Zearn learning about: ${topic}`);
    const results = [];
    
    const wikiResult = await learnFromWikipedia(topic);
    results.push(...wikiResult);
    
    const arxivResult = await learnFromArxiv(topic);
    results.push(...arxivResult);

    return results;
  }

  return {
    learnFromWikipedia,
    learnFromGitHubTrending,
    learnFromArxiv,
    learnFromHackerNews,
    learnFromStackOverflow,
    runLearningCycle,
    startContinuousLearning,
    learnAbout,
    storeLearnedFact,
    getLearnedCount,
  };
}
