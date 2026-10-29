# Run ZEARN fully local on Ollama — zero API keys

This gives you **chat, image reading (vision), and semantic vector search**
all running on your own machine. No cloud keys, no quotas, nothing to fail.

## 1. Install Ollama and pull the models

```bash
# https://ollama.com/download
ollama serve                     # starts the local server on :11434
ollama pull llama3.2             # chat / coding model
ollama pull llama3.2-vision      # lets ZEARN SEE images
ollama pull nomic-embed-text     # embeddings → real vector RAG
```

## 2. Start a Postgres that has pgvector

```bash
docker run -d --name zearn-db -p 5432:5432 -e POSTGRES_PASSWORD=zearn ankane/pgvector
```

(Any Postgres works for chat; you only need pgvector for vector search.)

## 3. Configure and run ZEARN

```bash
cd server
cp .env.local.example .env       # then edit ADMIN_TOKEN / JWT_SECRET
npm install
npm start
```

On boot you should see:

```
[db] PostgreSQL pool created
[Vectors] pgvector ready (dim=768, model=nomic-embed-text via http://localhost:11434)
[Vectors] backfill complete — N facts embedded
🚀 ZEARN OS ... ready
```

Open http://localhost:3001 — you're now running entirely on your own hardware.

## 4. Verify

```bash
# chat routes to your local model
curl -s http://localhost:3001/api/providers        # shows "Local (llama3.2)" ready
# knowledge stats report vector mode
curl -s http://localhost:3001/api/knowledge/stats  # "vectors":"active"
npm test                                            # BASE_URL defaults to prod; set BASE_URL=http://localhost:3001
```

## How the fallback works

- **Chat** tries your local model **first**; only falls back to any cloud keys if the local server is down.
- **Vision** tries local `llama3.2-vision` first, then Gemini/OpenRouter/Together if configured.
- **RAG** uses pgvector semantic search when `EMBED_URL` is set; otherwise the built-in lexical `ts_rank` search (still no API).

## Point the DEPLOYED site at your local Ollama (optional)

If you want the hosted Render backend to use your machine's Ollama, expose it
with a tunnel and set `LOCAL_LLM_URL` / `EMBED_URL` on Render to the tunnel URL:

```bash
# example with cloudflared
cloudflared tunnel --url http://localhost:11434
# then on Render:  LOCAL_LLM_URL = https://<tunnel>/v1 , EMBED_URL = https://<tunnel>
```

Keep the tunnel private (add a token) since it exposes your model.
