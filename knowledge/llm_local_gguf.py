"""
llm_local_gguf.py
─────────────────
Run any GGUF model completely offline using llama.cpp.
No internet required after model download.

SETUP:
  pip install llama-cpp-python
  # With GPU support:
  CMAKE_ARGS="-DLLAMA_CUBLAS=on" pip install llama-cpp-python

Download free GGUF models from:
  https://huggingface.co/TheBloke
  Popular choices:
    - Llama-3-8B-Instruct.Q4_K_M.gguf
    - Mistral-7B-Instruct-v0.2.Q4_K_M.gguf
    - CodeLlama-13B-Instruct.Q4_K_M.gguf
    - Phi-3-mini-4k-instruct.Q4_K_M.gguf
"""

import os

# ── Config ────────────────────────────────────────────
MODEL_PATH   = "models/llama-3-8b-instruct.Q4_K_M.gguf"  # change to your file
N_GPU_LAYERS = 35     # set 0 for CPU only, 35+ for GPU offload
N_CTX        = 4096   # context window size
TEMPERATURE  = 0.7
MAX_TOKENS   = 1024
# ─────────────────────────────────────────────────────

_model = None   # global cache so model loads only once


def _load_model():
    global _model
    if _model is not None:
        return _model
    try:
        from llama_cpp import Llama
        print(f"[GGUF] Loading model: {MODEL_PATH}")
        _model = Llama(
            model_path   = MODEL_PATH,
            n_gpu_layers = N_GPU_LAYERS,
            n_ctx        = N_CTX,
            verbose      = False,
        )
        print("[GGUF] Model loaded.")
        return _model
    except ImportError:
        raise RuntimeError("llama-cpp-python not installed. Run: pip install llama-cpp-python")
    except Exception as e:
        raise RuntimeError(f"Could not load GGUF model: {e}")


def chat(prompt: str, system: str = "", history: list = None) -> str:
    """
    Get a response from the local GGUF model.

    Args:
        prompt  : User message.
        system  : Optional system instruction / persona.
        history : List of past {"query": ..., "response": ...} turns.

    Returns:
        Model reply as a string.
    """
    model  = _load_model()
    full_prompt = _to_chatml(system, history or [], prompt)
    result = model(
        full_prompt,
        max_tokens  = MAX_TOKENS,
        temperature = TEMPERATURE,
        stop        = ["</s>", "<|im_end|>", "User:", "\nUser:"],
        echo        = False,
    )
    return result["choices"][0]["text"].strip()


def stream(prompt: str, system: str = "", history: list = None):
    """
    Stream tokens from the local GGUF model.
    Yields string chunks one at a time.

    Example:
        for token in stream("What is SHA-256?"):
            print(token, end="", flush=True)
    """
    model       = _load_model()
    full_prompt = _to_chatml(system, history or [], prompt)
    for chunk in model(
        full_prompt,
        max_tokens  = MAX_TOKENS,
        temperature = TEMPERATURE,
        stream      = True,
        stop        = ["</s>", "<|im_end|>", "User:"],
        echo        = False,
    ):
        yield chunk["choices"][0]["text"]


def _to_chatml(system: str, history: list, user_prompt: str) -> str:
    """Convert to ChatML format used by most instruction-tuned GGUF models."""
    out = ""
    if system:
        out += f"<|im_start|>system\n{system}<|im_end|>\n"
    for turn in history:
        out += f"<|im_start|>user\n{turn.get('query','')}<|im_end|>\n"
        if "response" in turn:
            out += f"<|im_start|>assistant\n{turn['response']}<|im_end|>\n"
    out += f"<|im_start|>user\n{user_prompt}<|im_end|>\n<|im_start|>assistant\n"
    return out


# ── Quick test ────────────────────────────────────────
if __name__ == "__main__":
    if not os.path.exists(MODEL_PATH):
        print(f"Model not found at: {MODEL_PATH}")
        print("Download a GGUF from https://huggingface.co/TheBloke")
    else:
        print("Streaming response:\n")
        for token in stream("What is asymmetric encryption? Explain briefly."):
            print(token, end="", flush=True)
        print()
