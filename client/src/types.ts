export interface Message {
  id: string;
  conversation_id: string;
  role: 'user' | 'model';
  content: string;
  image_url?: string;
  rating?: 1 | -1;
  created_at: string;
}
export interface Conversation {
  id: string;
  title: string;
  messages?: Message[];
  created_at: string;
  updated_at: string;
}
export interface AppSettings {
  temperature: number;
  topP: number;
  systemContext: string;
}
export interface KnowledgeFact {
  id: number;
  fact: string;
  source: string;
  confidence: number;
  category: string;
  created_at: string;
}
