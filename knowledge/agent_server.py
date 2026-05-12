"""
agent_server.py
───────────────
FastAPI server for your Universal AI Agent.
Wires together: LLM + Memory + Intent Router + Security

SETUP:
  pip install fastapi uvicorn requests pyyaml
  python agent_server.py

API Endpoints:
  POST /ask          — send a question, get a response
  GET  /skills       — list available skills
  GET  /history/{id} — get a user's conversation history
  GET  /health       — server health check
"""

import sys, os, json, datetime

# ── Try to import FastAPI ─────────────────────────────────────────────
try:
    from fastapi import FastAPI, HTTPException
    from fastapi.middleware.cors import CORSMiddleware
    from pydantic import BaseModel
    import uvicorn
    FASTAPI_OK = True
except ImportError:
    FASTAPI_OK = False

# ── Local modules ─────────────────────────────────────────────────────
sys.path.insert(0, os.path.dirname(__file__))

from agent_memory   import AgentMemory
from intent_router  import route, list_skills
from core_security  import SecurityManager


# ── App setup ─────────────────────────────────────────────────────────
if FASTAPI_OK:
    app = FastAPI(
        title       = "Universal AI Agent",
        description = "Modular AI agent — educational, defensive, research-focused.",
        version     = "2.0.0"
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins  = ["*"],
        allow_methods  = ["*"],
        allow_headers  = ["*"],
    )

memory   = AgentMemory()
security = SecurityManager()


# ── Request / Response models ─────────────────────────────────────────
if FASTAPI_OK:
    class AskRequest(BaseModel):
        query:   str
        user_id: str  = "guest"
        use_llm: bool = False   # set True to route through local LLM

    class AskResponse(BaseModel):
        user_id:  str
        query:    str
        skill:    str
        response: str
        risk:     str
        ts:       str


# ── Core ask logic (works with or without FastAPI) ────────────────────
def process_query(query: str, user_id: str = "guest", use_llm: bool = False) -> dict:
    """
    Central query processor.
    Can be called directly without the HTTP server.

    Example:
        from agent_server import process_query
        result = process_query("what is TLS?", user_id="alice")
        print(result["response"])
    """
    ts = datetime.datetime.utcnow().isoformat()

    # 1. Security check
    check = security.validate_input(query)
    if not check["safe"]:
        return {
            "user_id":  user_id,
            "query":    query,
            "skill":    "blocked",
            "response": f"Request blocked: {check['reason']}",
            "risk":     "BLOCKED",
            "ts":       ts
        }

    # 2. Risk rating
    risk = security.rate_risk(query)

    # 3. Store query in memory
    memory.store(user_id, query)

    # 4. Route to skill
    result = route(query)
    response_text = result["response"]

    # 5. Optionally enrich with LLM
    if use_llm:
        try:
            from llm_ollama import chat
            context = memory.as_context_string(user_id, last_n=3)
            system  = (
                "You are a helpful, educational AI assistant. "
                "You focus on cybersecurity defense, programming, research, and mathematics. "
                "You never assist with harmful, illegal, or offensive activities."
            )
            prompt = (
                f"Previous context:\n{context}\n\n"
                f"Skill result: {response_text}\n\n"
                f"User question: {query}\n\n"
                "Provide a clear, helpful response based on the above."
            )
            llm_response = chat(prompt, system=system)
            response_text = llm_response if llm_response and not llm_response.startswith("[ERROR]") \
                            else response_text
        except ImportError:
            pass  # LLM not available — use skill response as-is

    # 6. Redact any sensitive data from response
    response_text = security.redact_sensitive(response_text)

    # 7. Store response in memory
    memory.update(user_id, response_text)
    memory.remember(f"Q: {query} | A: {response_text[:200]}")

    # 8. Audit log
    security.audit(user_id, query, response_text, risk)

    return {
        "user_id":  user_id,
        "query":    query,
        "skill":    result["skill"],
        "response": response_text,
        "risk":     risk,
        "ts":       ts
    }


# ── FastAPI routes ────────────────────────────────────────────────────
if FASTAPI_OK:

    @app.post("/ask", response_model=AskResponse)
    async def ask(req: AskRequest):
        """Send a question to the AI agent."""
        result = process_query(req.query, req.user_id, req.use_llm)
        return result

    @app.get("/skills")
    async def skills():
        """List all available skills and their trigger keywords."""
        return list_skills()

    @app.get("/history/{user_id}")
    async def history(user_id: str, last_n: int = 10):
        """Get conversation history for a user."""
        return memory.get_history(user_id, last_n)

    @app.get("/health")
    async def health():
        return {
            "status":  "ok",
            "version": "2.0.0",
            "memory":  memory.stats(),
            "ts":      datetime.datetime.utcnow().isoformat()
        }

    @app.get("/")
    async def root():
        return {
            "name":      "Universal AI Agent",
            "endpoints": ["/ask", "/skills", "/history/{user_id}", "/health"],
            "docs":      "/docs"
        }


# ── CLI mode (no server needed) ───────────────────────────────────────
def cli_mode():
    """Run the agent as an interactive terminal chatbot."""
    print("=" * 55)
    print("  Universal AI Agent — CLI Mode")
    print("  Type 'quit' to exit | 'skills' to list skills")
    print("=" * 55)
    user_id = input("Your name (or press Enter for 'user'): ").strip() or "user"
    print(f"\nHello, {user_id}! Ask me anything.\n")

    while True:
        try:
            query = input("You: ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nGoodbye!")
            break

        if not query:
            continue
        if query.lower() == "quit":
            print("Goodbye!")
            break
        if query.lower() == "skills":
            skills_map = list_skills()
            for s, kws in skills_map.items():
                print(f"  {s:<12}: {', '.join(kws)}")
            continue

        result = process_query(query, user_id)
        print(f"\nAgent [{result['skill']}]: {result['response']}\n")


# ── Entry point ───────────────────────────────────────────────────────
if __name__ == "__main__":
    if "--cli" in sys.argv or not FASTAPI_OK:
        cli_mode()
    else:
        print("Starting Universal AI Agent server...")
        print("  API docs: http://localhost:8000/docs")
        print("  CLI mode: python agent_server.py --cli")
        uvicorn.run("agent_server:app", host="0.0.0.0", port=8000, reload=False)
