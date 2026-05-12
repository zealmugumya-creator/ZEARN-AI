"""
llm_huggingface.py
──────────────────
Run any HuggingFace model locally on your own machine.
Supports GPU (CUDA) and CPU inference.

SETUP:
  pip install transformers accelerate torch

Recommended free models to try:
  - microsoft/phi-3-mini-4k-instruct       (small, fast, good quality)
  - mistralai/Mistral-7B-Instruct-v0.2     (excellent quality)
  - google/gemma-2-2b-it                   (Google's small model)
  - meta-llama/Meta-Llama-3-8B-Instruct    (requires HF account)
  - Qwen/Qwen2-7B-Instruct                 (multilingual)
  - deepseek-ai/deepseek-coder-6.7b-instruct (coding focused)
"""

import os

# ── Config ────────────────────────────────────────────
MODEL_ID     = "microsoft/phi-3-mini-4k-instruct"
TEMPERATURE  = 0.7
MAX_NEW_TOKENS = 1024
# Set your HuggingFace token if using gated models (Llama 3 etc.)
HF_TOKEN     = os.environ.get("HF_TOKEN", None)
# ─────────────────────────────────────────────────────

_pipeline = None   # cached after first load


def _load():
    global _pipeline
    if _pipeline is not None:
        return _pipeline
    try:
        import torch
        from transformers import pipeline

        device = "cuda" if torch.cuda.is_available() else "cpu"
        dtype  = torch.float16 if torch.cuda.is_available() else torch.float32

        print(f"[HF] Loading {MODEL_ID} on {device}...")
        _pipeline = pipeline(
            "text-generation",
            model        = MODEL_ID,
            torch_dtype  = dtype,
            device_map   = "auto",
            token        = HF_TOKEN,
        )
        print("[HF] Model loaded.")
        return _pipeline

    except ImportError:
        raise RuntimeError(
            "transformers not installed.\n"
            "Run: pip install transformers accelerate torch"
        )
    except Exception as e:
        raise RuntimeError(f"Could not load HuggingFace model: {e}")


def chat(prompt: str, system: str = "", history: list = None) -> str:
    """
    Get a response from a local HuggingFace model.

    Args:
        prompt  : The user message.
        system  : Optional system instruction / persona.
        history : List of past {"query": ..., "response": ...} turns.

    Returns:
        Model reply as a plain string.
    """
    pipe     = _load()
    messages = _build_messages(system, history or [], prompt)
    try:
        output = pipe(
            messages,
            max_new_tokens  = MAX_NEW_TOKENS,
            temperature     = TEMPERATURE,
            do_sample       = True,
            return_full_text = False,
        )
        # HF pipelines return a list of dicts
        if isinstance(output, list) and output:
            first = output[0]
            if isinstance(first, dict):
                return first.get("generated_text", str(first)).strip()
            if isinstance(first, list) and first:
                return first[-1].get("content", "").strip()
        return str(output)
    except Exception as e:
        return f"[ERROR] HuggingFace inference: {e}"


def list_popular_models() -> dict:
    """Reference list of free models and their strengths."""
    return {
        "phi-3-mini-4k":          "microsoft/phi-3-mini-4k-instruct — fast, good for Q&A",
        "mistral-7b":             "mistralai/Mistral-7B-Instruct-v0.2 — excellent general purpose",
        "gemma-2-2b":             "google/gemma-2-2b-it — Google small model",
        "llama-3-8b":             "meta-llama/Meta-Llama-3-8B-Instruct — needs HF token",
        "qwen2-7b":               "Qwen/Qwen2-7B-Instruct — multilingual",
        "deepseek-coder-6.7b":    "deepseek-ai/deepseek-coder-6.7b-instruct — coding",
        "tinyllama":              "TinyLlama/TinyLlama-1.1B-Chat-v1.0 — very fast, low RAM",
    }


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
    print("Popular models:")
    for k, v in list_popular_models().items():
        print(f"  {v}")

    print(f"\nLoading {MODEL_ID} and running test...\n")
    response = chat(
        prompt = "Explain what a digital certificate is in two sentences.",
        system = "You are a concise, educational AI assistant."
    )
    print("Response:", response)
