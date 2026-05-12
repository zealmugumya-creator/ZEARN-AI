"""
llm_ollama.py
─────────────
Connect your AI to a local LLM running via Ollama.

SETUP:
  1. Install Ollama:  https://ollama.com/download
  2. Pull a model:    ollama pull llama3
  3. Start server:    ollama serve
  4. Run this file:   python llm_ollama.py

Supported models (just change MODEL_NAME):
  llama3, llama3:70b, mistral, mixtral, phi3,
  gemma2, codellama, deepseek-coder, qwen2
"""

import requests
import json

# ── Config ────────────────────────────────────────────
OLLAMA_URL  = "http://localhost:11434"
MODEL_NAME  = "llama3"        # change to any model you've pulled
TEMPERATURE = 0.7
MAX_TOKENS  = 2048
CONTEXT_WIN = 8192
# ─────────────────────────────────────────────────────


def list_models() -> list:
    """Return all models currently pulled in Ollama."""
    try:
        r = requests.get(f"{OLLAMA_URL}/api/tags", timeout=5)
        return [m["name"] for m in r.json().get("models", [])]
    except requests.exceptions.ConnectionError:
        return []


def chat(prompt: str, system: str = "", history: list = None) -> str:
    """
    Single response from the local LLM.

    Args:
        prompt  : The user's message.
        system  : Optional system/persona instruction.
        history : List of {"role": "user"/"assistant", "content": "..."} dicts.

    Returns:
        The model's reply as a string.
    """
    messages = _build_messages(system, history or [], prompt)
    payload  = {
        "model":    MODEL_NAME,
        "messages": messages,
        "stream":   False,
        "options":  {
            "temperature": TEMPERATURE,
            "num_ctx":     CONTEXT_WIN,
        }
    }
    try:
        r = requests.post(f"{OLLAMA_URL}/api/chat", json=payload, timeout=120)
        r.raise_for_status()
        return r.json()["message"]["content"]
    except requests.exceptions.ConnectionError:
        return "[ERROR] Ollama is not running. Start it with: ollama serve"
    except Exception as e:
        return f"[ERROR] {e}"


def stream(prompt: str, system: str = "", history: list = None):
    """
    Stream tokens from the local LLM as they are generated.
    Yields string chunks — combine them or print in real time.

    Example:
        for token in stream("Tell me about TLS"):
            print(token, end="", flush=True)
    """
    messages = _build_messages(system, history or [], prompt)
    payload  = {
        "model":    MODEL_NAME,
        "messages": messages,
        "stream":   True,
        "options":  {"temperature": TEMPERATURE}
    }
    try:
        with requests.post(f"{OLLAMA_URL}/api/chat", json=payload,
                           stream=True, timeout=120) as r:
            for line in r.iter_lines():
                if line:
                    chunk = json.loads(line)
                    if not chunk.get("done"):
                        yield chunk["message"]["content"]
    except requests.exceptions.ConnectionError:
        yield "[ERROR] Ollama is not running."
    except Exception as e:
        yield f"[ERROR] {e}"


def _build_messages(system: str, history: list, user_prompt: str) -> list:
    msgs = []
    if system:
        msgs.append({"role": "system", "content": system})
    for turn in history:
        msgs.append({"role": "user",      "content": turn.get("query", "")})
        if "response" in turn:
            msgs.append({"role": "assistant", "content": turn["response"]})
    msgs.append({"role": "user", "content": user_prompt})
    return msgs


# ── Quick test ────────────────────────────────────────
if __name__ == "__main__":
    print("Available models:", list_models() or "None — is Ollama running?")
    print("\nStreaming response:\n")
    for token in stream("Explain what a firewall does in two sentences."):
        print(token, end="", flush=True)
    print()
