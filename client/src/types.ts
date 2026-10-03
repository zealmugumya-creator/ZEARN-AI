export interface Message {
  id: string;
  conversation_id: string;
  role: 'user' | 'model' | 'assistant';
  content: string;
  created_at: string;
  image_url?: string;
  rating?: 1 | -1;
}

export interface Conversation {
  id: string;
  title: string;
  created_at?: string;
  updated_at?: string;
}

export interface AppSettings {
  temperature: number;
  topP: number;
  systemContext: string;
}

export interface KnowledgeFact {
  id: string | number;
  fact: string;
  source: string;
  confidence: number;
  category: string;
}
