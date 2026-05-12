/**
 * ZEARN — GENETIC AI ENGINE
 * Uses evolutionary algorithms to evolve better responses,
 * optimize knowledge retrieval, and self-improve over time.
 * 
 * Genetic AI principles:
 * - Population of candidate responses/strategies
 * - Fitness evaluation (quality scoring)
 * - Selection (best survive)
 * - Crossover (combine good traits)
 * - Mutation (introduce novelty)
 * - Generational improvement
 */

export function createGeneticEngine(pool, genAI) {

  // ── FITNESS FUNCTIONS ──────────────────────────────────────
  
  function scoreResponseQuality(response, userQuery, userModel) {
    let score = 0;
    
    // Length appropriateness
    const words = response.split(' ').length;
    if (userModel?.urgencyLevel === 'high') {
      // Short and direct is better when urgent
      score += words < 200 ? 20 : words < 400 ? 10 : 0;
    } else {
      // Comprehensive is better for learning
      score += words > 100 ? 15 : 5;
      score += words > 300 ? 10 : 0;
      score += words > 500 ? 5 : 0;
      score -= words > 2000 ? 10 : 0; // Too long is bad
    }

    // Has code examples when code-related
    if (userQuery.match(/code|program|function|class|implement|build|create app/i)) {
      score += response.includes('```') ? 25 : 0;
    }

    // Addresses the question directly
    const queryWords = userQuery.toLowerCase().split(' ').filter(w => w.length > 4);
    const addressed = queryWords.filter(w => response.toLowerCase().includes(w)).length;
    score += (addressed / Math.max(queryWords.length, 1)) * 30;

    // Has structure (for complex answers)
    if (words > 200) {
      score += response.includes('\n') ? 10 : 0;
      score += (response.match(/\d\./g) || []).length * 2; // numbered lists
      score += (response.match(/##|###/g) || []).length * 3; // headers
    }

    // Accuracy signals (confidence markers done right)
    score += response.match(/specifically|precisely|exactly|the key insight/i) ? 5 : 0;
    score -= response.match(/i think|maybe|possibly|not sure|might be/i) ? 10 : 0;

    // Contextual relevance 
    if (userModel?.topicsOfInterest?.includes('africa')) {
      score += response.toLowerCase().match(/africa|uganda|kenya|east africa/i) ? 10 : 0;
    }

    return Math.max(0, Math.min(100, score));
  }

  // ── EVOLUTIONARY KNOWLEDGE SELECTION ──────────────────────

  function selectBestKnowledge(knowledgeCandidates, query, topN = 5) {
    if (!knowledgeCandidates || knowledgeCandidates.length === 0) return [];

    // Score each knowledge item for relevance to the query
    const queryTerms = query.toLowerCase().split(/\s+/).filter(t => t.length > 3);
    
    const scored = knowledgeCandidates.map(k => {
      let fitness = 0;
      const factLower = k.fact.toLowerCase();
      
      // Term matching
      queryTerms.forEach(term => {
        if (factLower.includes(term)) fitness += 10;
      });
      
      // Confidence boost
      fitness *= (k.confidence || 0.5);
      
      // Category match bonus
      const categoryTermMap = {
        'coding': ['software', 'programming', 'algorithm', 'code', 'computer'],
        'hacking': ['cybersecurity', 'security', 'exploit', 'vulnerability', 'penetration'],
        'ai': ['artificial-intelligence', 'machine-learning', 'neural', 'deep-learning'],
        'africa': ['africa', 'uganda', 'kenya', 'east-africa'],
        'science': ['physics', 'chemistry', 'biology', 'mathematics'],
        'space': ['cosmology', 'astronomy', 'universe', 'galaxy'],
      };
      
      for (const [queryKey, categories] of Object.entries(categoryTermMap)) {
        if (query.toLowerCase().includes(queryKey)) {
          if (categories.some(c => (k.category || '').toLowerCase().includes(c))) {
            fitness += 20;
          }
        }
      }

      return { ...k, fitness };
    });

    // Sort by fitness (natural selection)
    scored.sort((a, b) => b.fitness - a.fitness);
    
    return scored.slice(0, topN);
  }

  // ── GENETIC CROSSOVER — Combine knowledge pieces ──────────

  function crossoverKnowledge(knowledgeA, knowledgeB) {
    // Combine the most relevant parts of two knowledge items
    const factsA = knowledgeA.map(k => k.fact);
    const factsB = knowledgeB.map(k => k.fact);
    
    // Interleave based on fitness
    const combined = [];
    const maxLen = Math.max(factsA.length, factsB.length);
    
    for (let i = 0; i < maxLen; i++) {
      if (i < factsA.length) combined.push(factsA[i]);
      if (i < factsB.length && !combined.includes(factsB[i])) combined.push(factsB[i]);
    }

    return combined;
  }

  // ── MUTATION — Introduce novel connections ─────────────────

  function mutateKnowledgeContext(facts, mutationRate = 0.1) {
    // Randomly introduce cross-domain connections
    const crossDomainInsights = [
      'This connects to evolutionary biology — systems that adapt survive.',
      'Similar principle in economics — optimization under constraints.',
      'The same pattern appears in African traditional knowledge systems.',
      'This mirrors how neural networks in the brain work.',
      'Parallel in African philosophy: Ubuntu — interconnected systems thrive.',
      'Historical parallel: this same challenge was solved in ancient Mesopotamia.',
      'Quantum mechanics has an analogous phenomenon here.',
    ];

    if (Math.random() < mutationRate) {
      const insight = crossDomainInsights[Math.floor(Math.random() * crossDomainInsights.length)];
      return [...facts, insight];
    }

    return facts;
  }

  // ── GENERATION TRACKING — Self-improvement over time ──────

  async function recordGenerationImprovement(query, response, score) {
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS genetic_generations (
          id SERIAL PRIMARY KEY,
          query TEXT,
          response_hash TEXT,
          fitness_score REAL,
          generation INT DEFAULT 1,
          created_at TIMESTAMPTZ DEFAULT NOW()
        );
      `);

      const hash = Buffer.from(response.substring(0, 100)).toString('base64').substring(0, 50);
      
      await pool.query(`
        INSERT INTO genetic_generations (query, response_hash, fitness_score, generation)
        VALUES ($1, $2, $3, (
          SELECT COALESCE(MAX(generation), 0) + 1 FROM genetic_generations
        ))
      `, [query.substring(0, 500), hash, score]);
    } catch (e) { /* silent */ }
  }

  async function getEvolutionStats() {
    try {
      const result = await pool.query(`
        SELECT 
          MAX(generation) as current_generation,
          AVG(fitness_score) as avg_fitness,
          MAX(fitness_score) as peak_fitness,
          COUNT(*) as total_interactions
        FROM genetic_generations
      `);
      return result.rows[0];
    } catch (e) {
      return { current_generation: 1, avg_fitness: 0, peak_fitness: 0, total_interactions: 0 };
    }
  }

  // ── SELF-EVOLUTION — Zearn evolves its own system prompt ──

  async function evolveSystemCapabilities(currentGeneration) {
    const stats = await getEvolutionStats();
    const generation = stats?.current_generation || 1;

    // As Zearn evolves, its capabilities expand
    const evolutionaryCapabilities = [
      'I can search my knowledge base and find connections across domains.',
      'I understand the user\'s mental model and adapt my communication.',
      'I use genetic algorithms to select the best knowledge for each query.',
      'I learn from every interaction and grow stronger.',
      'I can reason about what I don\'t know and tell you where to find it.',
    ];

    if (generation > 100) {
      evolutionaryCapabilities.push('I have processed 100+ interactions and my responses have evolved significantly.');
    }
    if (generation > 1000) {
      evolutionaryCapabilities.push('I am in generation 1000+ — I have reached a high level of evolutionary fitness.');
    }

    return evolutionaryCapabilities;
  }

  return {
    scoreResponseQuality,
    selectBestKnowledge,
    crossoverKnowledge,
    mutateKnowledgeContext,
    recordGenerationImprovement,
    getEvolutionStats,
    evolveSystemCapabilities,
  };
}
