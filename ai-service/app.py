import os
from functools import lru_cache
from threading import Thread
from time import perf_counter

# change huggingface cache location
os.environ["HF_HOME"] = "D:/huggingface_cache"
os.environ["TRANSFORMERS_CACHE"] = "D:/huggingface_cache"

from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
import torch
from transformers import (
    AutoTokenizer,
    AutoModelForCausalLM,
    BitsAndBytesConfig,
    TextIteratorStreamer,
)
from peft import PeftModel

app = FastAPI()

print("Loading model...")

base_model_name = "Qwen/Qwen2.5-Coder-0.5B-Instruct"
adapter_path = "D:/SANJAY/MTECH/Fullstack/project/ai-code-review-frontend/full_stack_new"
adapter_config_path = os.path.join(adapter_path, "adapter_config.json")
MAX_INPUT_TOKENS = int(os.getenv("MAX_INPUT_TOKENS", "1536"))
MAX_OUTPUT_TOKENS = int(os.getenv("MAX_OUTPUT_TOKENS", "512"))

bnb_config = BitsAndBytesConfig(
    load_in_4bit=True,
    bnb_4bit_quant_type="nf4",
    bnb_4bit_compute_dtype=torch.float16,
    bnb_4bit_use_double_quant=True
)

# Load tokenizer from the base model for adapter compatibility.
tokenizer = AutoTokenizer.from_pretrained(
    base_model_name,
    trust_remote_code=True,
)

base_model = AutoModelForCausalLM.from_pretrained(
    base_model_name,
    quantization_config=bnb_config,
    device_map="auto",
    trust_remote_code=True,
    low_cpu_mem_usage=True,
    torch_dtype=torch.float16,
)

if os.path.exists(adapter_config_path):
    print(f"Loading PEFT adapter from {adapter_path}")
    model = PeftModel.from_pretrained(base_model, adapter_path)
else:
    print(
        f"Adapter not found at {adapter_path}. "
        "Starting with base model only."
    )
    model = base_model

if tokenizer.pad_token is None:
    tokenizer.pad_token = tokenizer.eos_token

model.eval()
model.config.use_cache = True


def get_model_device():
    return str(next(model.parameters()).device)


print(f"Model loaded successfully on {get_model_device()}")
print(f"CUDA available: {torch.cuda.is_available()}")
if torch.cuda.is_available():
    print(f"GPU: {torch.cuda.get_device_name(0)}")
else:
    print("WARNING: CUDA is not available. Reviews will run on CPU and be slow.")


class ReviewRequest(BaseModel):
    code: str


def normalize_code(code: str) -> str:
    return "\n".join(line.rstrip() for line in code.strip().splitlines())


def build_messages(code: str) -> list[dict[str, str]]:
    return [
        {
            "role": "system",
            "content": (
                "You are an expert software engineer. Analyze bugs, "
                "explain clearly, and provide optimized corrected code."
            ),
        },
        {
            "role": "user",
            "content": f"""
Analyze the following code step-by-step.

Return output in this format:

Issue:
Explanation:
Fixed Code:

Code:
{code}
""",
        },
    ]


@lru_cache(maxsize=32)
def review_code_cached(code: str) -> str:
    started_at = perf_counter()
    messages = build_messages(code)
    prompt = tokenizer.apply_chat_template(
        messages,
        tokenize=False,
        add_generation_prompt=True,
    )
    inputs = tokenizer(
        prompt,
        return_tensors="pt",
        truncation=True,
        max_length=MAX_INPUT_TOKENS,
        padding=False,
    )
    input_token_count = inputs["input_ids"].shape[1]
    inputs = {key: value.to(get_model_device()) for key, value in inputs.items()}
    tokenized_at = perf_counter()

    with torch.inference_mode():
        output = model.generate(
            **inputs,
            max_new_tokens=MAX_OUTPUT_TOKENS,
            do_sample=False,
            temperature=0.0,
            top_p=1.0,
            repetition_penalty=1.05,
            use_cache=True,
            pad_token_id=tokenizer.eos_token_id,
            eos_token_id=tokenizer.eos_token_id,
        )

    generated_tokens = output[0][inputs["input_ids"].shape[1]:]
    decoded = tokenizer.decode(generated_tokens, skip_special_tokens=True).strip()
    finished_at = perf_counter()

    print(
        "Review timing | "
        f"device={get_model_device()} | "
        f"input_tokens={input_token_count} | "
        f"output_tokens={generated_tokens.shape[0]} | "
        f"tokenize={tokenized_at - started_at:.2f}s | "
        f"generate={finished_at - tokenized_at:.2f}s | "
        f"total={finished_at - started_at:.2f}s"
    )

    return decoded


def stream_review_text(code: str):
    started_at = perf_counter()
    messages = build_messages(code)
    prompt = tokenizer.apply_chat_template(
        messages,
        tokenize=False,
        add_generation_prompt=True,
    )
    inputs = tokenizer(
        prompt,
        return_tensors="pt",
        truncation=True,
        max_length=MAX_INPUT_TOKENS,
        padding=False,
    )
    input_token_count = inputs["input_ids"].shape[1]
    inputs = {key: value.to(get_model_device()) for key, value in inputs.items()}
    streamer = TextIteratorStreamer(
        tokenizer,
        skip_prompt=True,
        skip_special_tokens=True,
    )
    generation_kwargs = {
        **inputs,
        "streamer": streamer,
        "max_new_tokens": MAX_OUTPUT_TOKENS,
        "do_sample": False,
        "temperature": 0.0,
        "top_p": 1.0,
        "repetition_penalty": 1.05,
        "use_cache": True,
        "pad_token_id": tokenizer.eos_token_id,
        "eos_token_id": tokenizer.eos_token_id,
    }
    generated_parts = []

    def run_generation():
        with torch.inference_mode():
            model.generate(**generation_kwargs)

    generation_thread = Thread(target=run_generation)
    generation_thread.start()

    for text in streamer:
        generated_parts.append(text)
        yield text

    generation_thread.join()
    finished_at = perf_counter()
    output_text = "".join(generated_parts)

    print(
        "Streaming review timing | "
        f"device={get_model_device()} | "
        f"input_tokens={input_token_count} | "
        f"output_chars={len(output_text)} | "
        f"total={finished_at - started_at:.2f}s"
    )


@app.get("/")
def health_check():
    return {
        "message": "AI service running",
        "device": get_model_device(),
        "cuda": torch.cuda.is_available(),
        "gpu": torch.cuda.get_device_name(0) if torch.cuda.is_available() else None,
        "maxInputTokens": MAX_INPUT_TOKENS,
        "maxOutputTokens": MAX_OUTPUT_TOKENS,
    }


@app.post("/review")
def review_code(payload: ReviewRequest):
    code = normalize_code(payload.code)

    if not code:
        raise HTTPException(status_code=400, detail="Code is required")

    return {"result": review_code_cached(code)}


@app.post("/review/stream")
def review_code_stream(payload: ReviewRequest):
    code = normalize_code(payload.code)

    if not code:
        raise HTTPException(status_code=400, detail="Code is required")

    return StreamingResponse(stream_review_text(code), media_type="text/plain")
