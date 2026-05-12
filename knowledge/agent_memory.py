"""
agent_memory.py
───────────────
Standalone memory system for your AI agent.
- Short-term: session history (in-memory)
- Long-term:  vector search via ChromaDB (persistent on disk)
- Export/import sessions as JSON

SETUP:
  pip install chromadb sentence-transformers
"""

import json, hashlib, datetime
from pathlib import Path


class AgentMemory:
    """
    Two-tier memory for your AI.

    Short-term (always available):
        memory.store("user1", "what is AES?")
        memory.update("user1", "AES is a symmetric cipher...")
        history = memory.get_history("user1")

    Long-term vector search (requires chromadb):
        memory.remember("AES uses 128/192/256-bit keys")
        results = memory.recall("tell me about encryption keys")
    """

    def __init__(self, persist_dir: str = "data/vectorstore",
                 collection: str = "agent_memory"):
        self.sessions:    dict[str, list] = {}
        self.persist_dir  = persist_dir
        self.collection   = collection
        self._store       = None   # lazy-loaded

    # ── Short-term session memory ─────────────────────────────────────

    def store(self, user_id: str, query: str):
        """Record a new user query in session history."""
        self.sessions.setdefault(user_id, []).append({
            "query": query,
            "ts":    datetime.datetime.utcnow().isoformat()
        })

    def update(self, user_id: str, response: str):
        """Attach the AI response to the most recent query."""
        if self.sessions.get(user_id):
            self.sessions[user_id][-1]["response"] = response

    def get_history(self, user_id: str, last_n: int = 10) -> list:
        """Return the last N turns for a user."""
        return self.sessions.get(user_id, [])[-last_n:]

    def as_context_string(self, user_id: str, last_n: int = 5) -> str:
        """
        Format recent history as a plain-text conversation block.
        Useful for injecting into an LLM prompt.
        """
        lines = []
        for turn in self.get_history(user_id, last_n):
            lines.append(f"User: {turn['query']}")
            if "response" in turn:
                lines.append(f"Assistant: {turn['response']}")
        return "\n".join(lines)

    def clear_session(self, user_id: str):
        """Wipe a user's short-term history."""
        self.sessions.pop(user_id, None)

    # ── Long-term vector memory ───────────────────────────────────────

    def _init_vector(self):
        """Lazy-load ChromaDB. Silently skips if not installed."""
        if self._store is not None:
            return
        try:
            import chromadb
            from chromadb.config import Settings
            client       = chromadb.PersistentClient(
                path     = self.persist_dir,
                settings = Settings(anonymized_telemetry=False)
            )
            self._store  = client.get_or_create_collection(self.collection)
        except ImportError:
            pass

    def remember(self, text: str, metadata: dict = None):
        """
        Save a piece of information to long-term vector storage.
        Will be retrievable by semantic similarity later.
        """
        self._init_vector()
        if self._store is None:
            return
        doc_id = hashlib.sha256(text.encode()).hexdigest()[:16]
        self._store.upsert(
            ids       = [doc_id],
            documents = [text],
            metadatas = [metadata or {"ts": datetime.datetime.utcnow().isoformat()}]
        )

    def recall(self, query: str, top_k: int = 5) -> list[str]:
        """
        Find the most semantically relevant memories for a query.
        Returns list of matching text strings.
        """
        self._init_vector()
        if self._store is None:
            return []
        try:
            results = self._store.query(query_texts=[query], n_results=top_k)
            return results["documents"][0] if results["documents"] else []
        except Exception:
            return []

    def forget(self, text: str):
        """Remove a specific memory from long-term storage."""
        self._init_vector()
        if self._store is None:
            return
        doc_id = hashlib.sha256(text.encode()).hexdigest()[:16]
        try:
            self._store.delete(ids=[doc_id])
        except Exception:
            pass

    # ── Persistence ───────────────────────────────────────────────────

    def save(self, path: str = "data/sessions.json"):
        """Save all session history to a JSON file."""
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        with open(path, "w") as f:
            json.dump(self.sessions, f, indent=2)
        print(f"[MEMORY] Sessions saved to {path}")

    def load(self, path: str = "data/sessions.json"):
        """Load session history from a JSON file."""
        if Path(path).exists():
            with open(path) as f:
                self.sessions = json.load(f)
            print(f"[MEMORY] Sessions loaded from {path}")

    def stats(self) -> dict:
        total_turns = sum(len(v) for v in self.sessions.values())
        return {
            "active_users":  len(self.sessions),
            "total_turns":   total_turns,
            "vector_store":  "connected" if self._store else "not loaded"
        }


# ── Quick test ────────────────────────────────────────
if __name__ == "__main__":
    mem = AgentMemory()

    # Short-term
    mem.store("alice", "What is TLS?")
    mem.update("alice", "TLS is a cryptographic protocol for secure communication.")
    mem.store("alice", "What port does HTTPS use?")
    mem.update("alice", "HTTPS uses port 443.")

    print("Session history for alice:")
    for turn in mem.get_history("alice"):
        print(f"  Q: {turn['query']}")
        print(f"  A: {turn.get('response', '...')}")

    print("\nContext string:\n", mem.as_context_string("alice"))

    # Long-term
    mem.remember("TLS 1.3 is the latest version of the TLS protocol.")
    mem.remember("Port 443 is used for HTTPS traffic.")
    mem.remember("AES-256-GCM is recommended for symmetric encryption.")

    results = mem.recall("what encryption should I use?")
    print("\nRecalled memories:", results)

    print("\nStats:", mem.stats())
