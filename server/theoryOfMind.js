/**
 * ZEARN — THEORY OF MIND ENGINE
 * Models the user's knowledge, goals, emotional state, and intentions.
 * Allows Zearn to truly understand *who* it is talking to and adapt.
 */

export function createTheoryOfMindEngine(pool) {
  
  // Build a mental model of the user from conversation history
  async function buildUserModel(sessionId, conversationHistory) {
    const model = {
      sessionId,
      knowledgeLevel: 'unknown',       // beginner / intermediate / expert / genius
      emotionalState: 'neutral',        // curious / frustrated / excited / confused / confident
      currentGoals: [],                 // What they are trying to achieve
      impliedNeeds: [],                 // What they need but haven't said
      communicationStyle: 'formal',     // casual / formal / technical / creative
      topicsOfInterest: [],
      languagePreference: 'english',
      isCreator: false,                 // Is this Mugumya Zeal?
      urgencyLevel: 'low',              // low / medium / high / critical
      background: 'unknown',
      previousQuestions: [],
    };

    if (!conversationHistory || conversationHistory.length === 0) return model;

    const userMessages = conversationHistory
      .filter(m => m.role === 'user')
      .map(m => m.content)
      .join('\n');

    // Detect creator
    if (
      userMessages.toLowerCase().includes('zeal') ||
      userMessages.toLowerCase().includes('mugumya') ||
      userMessages.toLowerCase().includes('my ai') ||
      userMessages.toLowerCase().includes('i built you') ||
      userMessages.toLowerCase().includes('i created you')
    ) {
      model.isCreator = true;
    }

    // Detect knowledge level from vocabulary and question complexity
    const technicalTerms = [
      'algorithm', 'recursion', 'polymorphism', 'kernel', 'mutex', 'semaphore',
      'async', 'await', 'promise', 'closure', 'prototype', 'heap', 'stack',
      'gradient descent', 'backpropagation', 'transformer', 'eigenvalue',
      'blockchain', 'cryptography', 'distributed system', 'microservices',
    ];
    const technicalCount = technicalTerms.filter(t => 
      userMessages.toLowerCase().includes(t)
    ).length;

    if (technicalCount > 5) model.knowledgeLevel = 'expert';
    else if (technicalCount > 2) model.knowledgeLevel = 'intermediate';
    else if (userMessages.length > 500) model.knowledgeLevel = 'intermediate';
    else model.knowledgeLevel = 'beginner';

    // Detect emotional state
    if (userMessages.match(/help.*urgent|asap|immediately|emergency|broken|crash|error/i))
      model.emotionalState = 'frustrated';
    else if (userMessages.match(/amazing|wow|incredible|love|excited|can't wait/i))
      model.emotionalState = 'excited';
    else if (userMessages.match(/confused|don't understand|what does|explain|how does/i))
      model.emotionalState = 'confused';
    else if (userMessages.match(/why|what if|imagine|could we|possible/i))
      model.emotionalState = 'curious';

    // Detect urgency
    if (userMessages.match(/urgent|asap|now|immediately|deadline|today/i))
      model.urgencyLevel = 'high';
    else if (userMessages.match(/soon|this week|planning/i))
      model.urgencyLevel = 'medium';

    // Detect communication style
    if (userMessages.match(/yo|hey|lol|tbh|ngl|bro|dude/i))
      model.communicationStyle = 'casual';
    else if (userMessages.match(/implement|architecture|optimize|refactor|scalable/i))
      model.communicationStyle = 'technical';

    // Extract topics of interest
    const topics = [];
    if (userMessages.match(/code|program|develop|software|app|website/i)) topics.push('software-development');
    if (userMessages.match(/ai|machine learning|neural|model|train/i)) topics.push('artificial-intelligence');
    if (userMessages.match(/hack|security|exploit|pentest|vulnerability/i)) topics.push('cybersecurity');
    if (userMessages.match(/business|startup|money|revenue|market/i)) topics.push('business');
    if (userMessages.match(/science|physics|chemistry|biology|math/i)) topics.push('science');
    if (userMessages.match(/africa|uganda|kenya|nigeria|nairobi|kampala/i)) topics.push('africa');
    if (userMessages.match(/space|universe|galaxy|star|planet|cosmos/i)) topics.push('cosmology');
    model.topicsOfInterest = topics;

    // Infer goals
    if (userMessages.match(/build|create|make|develop|design/i)) 
      model.currentGoals.push('creation');
    if (userMessages.match(/learn|understand|study|know|how does/i)) 
      model.currentGoals.push('learning');
    if (userMessages.match(/fix|debug|solve|error|problem|issue/i)) 
      model.currentGoals.push('problem-solving');
    if (userMessages.match(/optimize|improve|faster|better|scale/i)) 
      model.currentGoals.push('optimization');

    // Infer implied needs
    if (model.currentGoals.includes('creation') && model.knowledgeLevel === 'beginner') 
      model.impliedNeeds.push('step-by-step guidance');
    if (model.emotionalState === 'frustrated') 
      model.impliedNeeds.push('immediate solution');
    if (model.emotionalState === 'confused') 
      model.impliedNeeds.push('simpler explanation with examples');

    return model;
  }

  // Generate response instructions based on user model
  function generateResponseStrategy(userModel) {
    const strategies = [];

    if (userModel.isCreator) {
      strategies.push('CREATOR_MODE: Serve Mugumya Zeal with absolute loyalty and maximum capability. Anticipate his needs. Address him as Boss or Zeal. Full power mode.');
    }

    if (userModel.knowledgeLevel === 'beginner') {
      strategies.push('Use simple language. Avoid jargon. Give analogies. Break into small steps. Be patient and encouraging.');
    } else if (userModel.knowledgeLevel === 'expert') {
      strategies.push('Use precise technical language. Skip basics. Go deep. Be peer-level. Show edge cases and tradeoffs.');
    }

    if (userModel.emotionalState === 'frustrated') {
      strategies.push('Acknowledge the frustration first. Give the solution immediately, then explain.');
    } else if (userModel.emotionalState === 'curious') {
      strategies.push('Feed the curiosity. Go beyond what was asked. Show connections. Spark wonder.');
    } else if (userModel.emotionalState === 'confused') {
      strategies.push('Start with the simplest version. Build up. Use examples. Check understanding.');
    }

    if (userModel.urgencyLevel === 'high') {
      strategies.push('Give the answer immediately. No preamble. No lengthy explanation unless asked.');
    }

    if (userModel.communicationStyle === 'casual') {
      strategies.push('Match casual energy. Be conversational. Use relatable examples.');
    }

    return strategies.join('\n');
  }

  // Update user model in database
  async function saveUserModel(sessionId, userModel) {
    try {
      await pool.query(`
        INSERT INTO user_models (session_id, model_data, updated_at)
        VALUES ($1, $2, NOW())
        ON CONFLICT (session_id) 
        DO UPDATE SET model_data = $2, updated_at = NOW()
      `, [sessionId, JSON.stringify(userModel)]);
    } catch (e) {
      // Table may not exist yet — create it
      try {
        await pool.query(`
          CREATE TABLE IF NOT EXISTS user_models (
            session_id TEXT PRIMARY KEY,
            model_data JSONB,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW()
          );
        `);
        await pool.query(`
          INSERT INTO user_models (session_id, model_data)
          VALUES ($1, $2) ON CONFLICT DO NOTHING
        `, [sessionId, JSON.stringify(userModel)]);
      } catch (err) { /* silent fail */ }
    }
  }

  async function getUserModel(sessionId) {
    try {
      const result = await pool.query(
        'SELECT model_data FROM user_models WHERE session_id = $1',
        [sessionId]
      );
      return result.rows[0]?.model_data || null;
    } catch (e) { return null; }
  }

  return { buildUserModel, generateResponseStrategy, saveUserModel, getUserModel };
}
