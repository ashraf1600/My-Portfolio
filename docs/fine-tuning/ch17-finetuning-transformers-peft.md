---
title: "Chapter 17: Fine-Tuning with Hugging Face Transformers and PEFT"
description: "Hugging Face Transformers ও PEFT ব্যবহার করে সম্পূর্ণ QLoRA Fine-Tuning ইমপ্লিমেন্টেশন গাইড: 4-bit মডেল লোডিং, ChatML ও -100 প্রিপ্রসেসিং, DataCollatorForSeq2Seq, LoraConfig, TrainingArguments, Trainer, ভ্যালিডেশন, অ্যাডাপ্টার সেভ/লোড, ইনফারেন্স এবং Hub আপলোড।"
head:
  - - meta
    - name: keywords
      content: huggingface transformers peft fine-tuning bangla, qlora trainer python code, datacollatorforseq2seq -100 labels, lora adapter save load inference, qwen2.5 3b fine-tuning colab t4, llm fine-tuning chapter 17
---

# Chapter 17: Fine-Tuning with Hugging Face Transformers and PEFT

## 17.1 Introduction

এতক্ষণ আমরা তত্ত্ব, গণিত, ডেটা ইঞ্জিনিয়ারিং এবং এনভায়রনমেন্ট সেটআপ শিখেছি। এই অধ্যায়ে আমরা প্রথমবারের মতো **শুরু থেকে শেষ পর্যন্ত (End-to-End)** একটি বাস্তব **`Qwen/Qwen2.5-3B-Instruct`** মডেলকে **Hugging Face `transformers` + `peft` + `bitsandbytes`** ব্যবহার করে QLoRA-তে ফাইন-টিউন করব!

একটি যৌক্তিক প্রশ্ন আসতে পারে: *Chapter 18-এ তো আমরা উচ্চস্তরের `TRL SFTTrainer` শিখব, তাহলে আগে সরাসরি `transformers.Trainer` + `peft` দিয়ে কেন শিখব?*
কারণ হলো — `TRL SFTTrainer` ভেতরে ভেতরে আসলে `transformers.Trainer`-ই চালায়! আপনি যদি একবার নিচ থেকে (`transformers` + `peft` + `DataCollatorForSeq2Seq`) পুরো পাইপলাইন নিজে হাতে তৈরি করেন, তবে টোকেনাইজেশন, `-100` লেবেল মাস্কিং, `prepare_model_for_kbit_training`, গ্র্যাডিয়েন্ট চেকপয়েন্টিং এবং অ্যাডাপ্টার লোডিংয়ের কোনো কিছুই আর আপনার কাছে "Black Box" থাকবে না — যেকোনো প্রোডাকশন বাগ আপনি মিনিটেই ধরতে পারবেন।

---

## 17.2 Learning Objectives

এই অধ্যায় শেষে আপনি পারবেন:

- **Implement** `BitsAndBytesConfig` দিয়ে ৪-বিট NF4 বেস মডেল লোড ও `prepare_model_for_kbit_training()` প্রস্তুত করতে।
- **Build** `Qwen2.5` ChatML ও Completion-Only `-100` মাস্কিংসহ একটি সম্পূর্ণ `datasets.map()` প্রিপ্রসেসিং পাইপলাইন।
- **Configure** `LoraConfig`, `DataCollatorForSeq2Seq` (কেন `DataCollatorForLanguageModeling` নয়!) এবং হার্ডওয়্যার-অ্যাওয়্যার `TrainingArguments`।
- **Execute** `transformers.Trainer` দিয়ে ট্রেনিং ও ভ্যালিডেশন চালানো এবং `eval_loss` পর্যবেক্ষণ করা।
- **Save and Load** কেবল ক্ষুদ্র LoRA অ্যাডাপ্টার আর্টিফ্যাক্ট (`adapter_model.safetensors`), তা দিয়ে ইনফারেন্স চালানো এবং Hugging Face Hub-এ শেয়ার করা।
- **Debug** `use_cache=False`, `use_reentrant=False`, এবং কোল্যাটার লেবেল ওভাররাইটের মতো ক্লাসিক ট্রেনিং বাগ।

---

## 17.3 Understanding the Concept

### `transformers.Trainer` + `peft` পাইপলাইনের ৮টি মূল ব্লক

বড় একটি ট্রেনিং স্ক্রিপ্টকে মুখস্থ না করে ৮টি স্পষ্ট ধাপে ভাগ করে ভাবলে পুরো আর্কিটেকচারটি পানির মতো সহজ হয়ে যায়:

| ধাপ | মূল API / অবজেক্ট | কেন এটি অপরিহার্য |
|---|---|---|
| **১. Tokenizer ও ChatML** | `AutoTokenizer.from_pretrained()` | `padding_side="right"` সেট করে এবং `apply_chat_template()` দিয়ে নির্ভুল ChatML তৈরি করে |
| **২. Preprocessing ও `-100` Labels** | `ds.map(preprocess_fn)` | প্রতিটি কনভারসেশন টোকেনাইজ করে কেবল `assistant` উত্তর + `<|im_end|>` আনমাস্ক রাখে |
| **৩. 4-bit Base Model Load** | `BitsAndBytesConfig` + `AutoModelForCausalLM` | বেস মডেল `~2.2 GB` VRAM-এ লোড করে (`use_cache=False` ট্রেনিংয়ের জন্য) |
| **৪. k-bit Prep & LoRA Wrap** | `prepare_model_for_kbit_training()` + `get_peft_model()` | LayerNorm স্থির রাখে, Gradient Checkpointing চালু করে এবং ৭টি লিনিয়ার লেয়ারে LoRA বসায় |
| **৫. Dynamic Collator** | `DataCollatorForSeq2Seq(..., label_pad_token_id=-100)` | প্রতি ব্যাচে ডাইনামিক প্যাডিং করে (`multiple_of=8`) এবং **আমাদের `-100` লেবেল অক্ষুণ্ণ রাখে!** |
| **৬. Training Config** | `TrainingArguments` | Effective Batch Size, Cosine LR, Warmup, `paged_adamw_8bit`, `bf16`/`fp16` ও চেকপয়েন্ট নিয়ন্ত্রণ করে |
| **৭. Train & Validate** | `Trainer.train()` + `Trainer.evaluate()` | লুপ চালায়, গ্র্যাডিয়েন্ট অ্যাকুমুলেশন করে এবং সেরা `eval_loss` চেকপয়েন্ট রাখে |
| **৮. Save, Infer & Share** | `save_model()`, `PeftModel.from_pretrained()`, `push_to_hub()` | `~60 MB` অ্যাডাপ্টার সেভ করে, ইনফারেন্সে `use_cache=True` ফিরিয়ে আনে এবং Hub-এ আপলোড করে |

::: danger ক্লাসিক ফাঁদ: `DataCollatorForLanguageModeling` বনাম `DataCollatorForSeq2Seq`!
অনেক টিউটোরিয়ালে SFT-তে `DataCollatorForLanguageModeling(tokenizer, mlm=False)` ব্যবহার করা হয়। **সাবধান!** এই কোল্যাটারটি প্রতি ব্যাচে জোর করে `labels = input_ids.clone()` লিখে আপনার যত্ন করে তৈরি করা প্রম্পটের **`-100` মাস্কিং মুছে ফেলে**!
অন্যদিকে **`DataCollatorForSeq2Seq(tokenizer, padding=True, pad_to_multiple_of=8, label_pad_token_id=-100)`** আপনার আগে থেকে তৈরি করা `labels`-কে স্পর্শ করে না — কেবল ব্যাচের ডানদিকের অতিরিক্ত `<PAD>` পজিশনগুলোতে `-100` প্যাড করে। তাই কাস্টম `-100` মাস্কিংয়ের সাথে সর্বদা `DataCollatorForSeq2Seq` ব্যবহার করবেন!
:::

---

## 17.4 Architecture or Workflow

নিচের ডায়াগ্রামে আমাদের এই অধ্যায়ের দুটি স্ক্রিপ্ট (**Training Pipeline** ও **Inference/Sharing Pipeline**) কীভাবে একসাথে যুক্ত তা দেখানো হলো:

```mermaid
flowchart TB
    subgraph TRAIN_SCRIPT["Script 1: ch17_train_qlora_transformers.py"]
        D["JSONL Dataset (train/val)"] --> MAP["ds.map(): ChatML + -100 Assistant Masking"]
        M["Qwen2.5-3B-Instruct (4-bit NF4)"] --> KBIT["prepare_model_for_kbit_training()<br/>(use_cache=False, grad_ckpt=True)"]
        KBIT --> LORA["get_peft_model(LoraConfig r=16, 7 modules)"]
        MAP --> COLL["DataCollatorForSeq2Seq<br/>(Dynamic Pad mult-of-8, label_pad=-100)"]
        COLL --> TR["transformers.Trainer<br/>(paged_adamw_8bit, Cosine LR, Eval)"]
        LORA --> TR
        TR --> SAVE["Save Adapter Only (~60 MB)<br/>adapter_model.safetensors + adapter_config.json"]
    end

    subgraph INFER_SCRIPT["Script 2: ch17_infer_and_push.py"]
        BASE["Reload Base Model (4-bit or BF16)"] --> LOAD["PeftModel.from_pretrained(base, adapter_dir)"]
        SAVE --> LOAD
        LOAD --> GEN["model.eval() + use_cache=True<br/>add_generation_prompt=True -> model.generate()"]
        LOAD --> HUB["Optional: push_to_hub()<br/>(Share Adapter + Model Card)"]
    end
```

**ডায়াগ্রাম ব্যাখ্যা:**
ট্রেনিং স্ক্রিপ্টে আমরা পুরো `6 GB` মডেল সেভ না করে কেবল `~60 MB`-এর **LoRA অ্যাডাপ্টার ও টোকেনাইজার** সেভ করি। এরপর ইনফারেন্স স্ক্রিপ্টে মূল বেস মডেল লোড করে তার ওপর `PeftModel.from_pretrained()` দিয়ে ওই অ্যাডাপ্টার লাগিয়ে দিই, `use_cache=True` (KV Cache) চালু করি এবং `add_generation_prompt=True` দিয়ে নতুন বাংলা প্রশ্নের উত্তর জেনারেট করি।

---

## 17.5 Training Schedule & Step Budget Calculations

ট্রেনিং শুরু করার আগেই আপনার হাইপারপ্যারামিটারগুলো (Batch Size, Accumulation, Epochs, Warmup) কতগুলো অপটিমাইজার আপডেট তৈরি করবে তা হাতে হিসাব করে নেওয়া জরুরি:

```text
Effective Batch Size (EBS) = per_device_train_batch_size × gradient_accumulation_steps × num_gpus

Steps per Epoch            = ceil( N_train / EBS )
Total Optimizer Steps      = Steps per Epoch × num_train_epochs
Warmup Steps               = floor( Total Optimizer Steps × warmup_ratio )
Validation Perplexity      = exp( eval_loss )
```

**সংখ্যাগত উদাহরণ (১,০০০ উদাহরণের বাংলা ইনস্ট্রাকশন ডেটাসেটে, ১টি T4 GPU):**
- `per_device_train_batch_size = 2`, `gradient_accumulation_steps = 8` -> **`EBS = 16`**
- `Steps per Epoch = ceil(1000 / 16) = 63 steps`
- `num_train_epochs = 3` -> **`Total Optimizer Steps = 189 steps`**
- `warmup_ratio = 0.05` -> প্রথম **`9 steps`**-এ Learning Rate `0` থেকে ধীরে ধীরে `2e-4`-এ উঠবে, আর বাকি `180 steps`-এ Cosine কার্ভ ধরে `0`-এর দিকে নামবে।
- যদি `eval_loss` `1.85` থেকে নেমে `0.95` হয়, তবে Validation Perplexity `e^1.85 ≈ 6.36` থেকে নেমে `e^0.95 ≈ 2.59` হয়েছে!

---

## 17.6 Practical Implementation

আমরা পুরো ইমপ্লিমেন্টেশনকে দুটি পরিষ্কার, মডুলার Python ফাইলে ভাগ করেছি:
1. **`nextgen-ft-lab/ch17_train_qlora_transformers.py`** — ডেটা লোডিং, প্রিপ্রসেসিং, 4-bit QLoRA ট্রেনিং, ভ্যালিডেশন ও অ্যাডাপ্টার সেভিং।
2. **`nextgen-ft-lab/ch17_infer_and_push.py`** — সেভ করা অ্যাডাপ্টার লোড, Base বনাম Fine-Tuned তুলনা ইনফারেন্স এবং Hub-এ আপলোড।

প্রয়োজনীয় পিন করা লাইব্রেরি (GPU এনভায়রনমেন্টে — যেমন Google Colab T4 16GB বা RTX 3090/4090/L4):

```bash
pip install "torch>=2.2.0" "transformers>=4.46.0" "datasets>=3.0.0" \
            "peft>=0.13.0" "accelerate>=1.0.0" "bitsandbytes>=0.44.0" "safetensors>=0.4.5"
```

### ফাইল ১: `nextgen-ft-lab/ch17_train_qlora_transformers.py`

```python
"""
Chapter 17 (Part 1): Complete QLoRA Fine-Tuning with Hugging Face Transformers + PEFT
Model     : Qwen/Qwen2.5-3B-Instruct
Hardware  : Runs on Free Google Colab T4 (16GB FP16) or RTX 3090/4090/L4/A100 (BF16).
Note      : Uses a built-in mini Bangla dataset if custom JSONL files are not provided,
            so you can verify the entire pipeline immediately before scaling to 1,000+ rows.
"""

import math
from pathlib import Path

import torch
from datasets import Dataset, DatasetDict, load_dataset
from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training
from transformers import (
    AutoModelForCausalLM,
    AutoTokenizer,
    BitsAndBytesConfig,
    DataCollatorForSeq2Seq,
    Trainer,
    TrainingArguments,
)

# --- Configuration ---
MODEL_ID = "Qwen/Qwen2.5-3B-Instruct"
OUTPUT_DIR = "nextgen-ft-lab/outputs/qwen25-3b-bangla-lora-ch17"
MAX_SEQ_LENGTH = 512
SYSTEM_PROMPT = "আপনি NextGen AI-এর একজন সংক্ষিপ্ত ও নির্ভুল বাংলা AI ইঞ্জিনিয়ারিং টিউটর।"


def load_or_build_dataset() -> DatasetDict:
    """Load canonical messages JSONL if available, else build a demo Bangla dataset."""
    train_file = Path("nextgen-ft-lab/data_ch17/train.jsonl")
    val_file = Path("nextgen-ft-lab/data_ch17/val.jsonl")

    if train_file.exists() and val_file.exists():
        return load_dataset(
            "json", data_files={"train": str(train_file), "validation": str(val_file)}
        )

    # Self-contained Bangla AI tutoring examples (structured with consistent concise style)
    demo_pairs = [
        ("LoRA কীভাবে VRAM বাঁচায়?", "LoRA মূল প্রি-ট্রেইন্ড ওয়েট W0 ফ্রিজ রেখে কেবল ক্ষুদ্র লো-র‍্যাঙ্ক ম্যাট্রিক্স A এবং B ট্রেইন করে, ফলে অপটিমাইজার ও গ্র্যাডিয়েন্ট মেমোরি প্রায় ৯৯% কমে।"),
        ("QLoRA-তে NF4 কী?", "NF4 (4-bit NormalFloat) হলো নরমাল ডিস্ট্রিবিউটেড নিউরাল ওয়েটের জন্য তথ্য-তাত্ত্বিকভাবে সর্বোত্তম ৪-বিট ডেটা টাইপ, যা বেস মডেলের মেমোরি ৪ গুণ কমায়।"),
        ("Double Quantization কেন ব্যবহার হয়?", "ডাবল কোয়ান্টাইজেশন প্রথম ধাপের FP32 স্কেলিং ফ্যাক্টরগুলোকেও ৮-বিটে কোয়ান্টাইজ করে প্রতি প্যারামিটারে প্রায় ০.৩৭ বিট VRAM সাশ্রয় করে।"),
        ("PyTorch-এ -100 লেবেল কী করে?", "PyTorch-এর CrossEntropyLoss-এ ignore_index=-100 থাকায় প্রম্পট ও PAD টোকেনের ওপর কোনো লস বা গ্র্যাডিয়েন্ট হিসাব হয় না।"),
        ("EOS টোকেন বাদ পড়লে কী হয়?", "ট্রেনিংয়ে EOS (<|im_end|>) টোকেন না থাকলে বা মাস্ক হয়ে গেলে মডেল উত্তর থামাতে পারে না এবং অপ্রাসঙ্গিক টেক্সট জেনারেট করতে থাকে।"),
        ("কখন Fine-Tuning এর বদলে RAG ভালো?", "যখন ডেটা প্রতিদিন বদলায়, সোর্স সাইটেশন লাগে এবং ঘনঘন তথ্য আপডেট করতে হয়, তখন Fine-Tuning এর চেয়ে RAG অনেক বেশি উপযুক্ত।"),
        ("BF16 বনাম FP16-এর মূল পার্থক্য কী?", "BF16-এ FP32-এর সমান ৮টি এক্সপোনেন্ট বিট থাকায় Overflow/NaN হয় না, তবে এটি চালাতে Ampere+ (sm_80+) GPU লাগে; T4 GPU-তে FP16 ব্যবহার করতে হয়।"),
        ("Data Leakage কীভাবে প্রতিরোধ করবেন?", "সর্বদা Train/Val/Test স্প্লিট করার আগে Exact ও Near-Deduplication চালাতে হয় এবং একই ডকুমেন্টের উদাহরণ একই স্প্লিটে (Group Split) রাখতে হয়।"),
        ("বাংলা ডেটাসেটে Unicode NFC কেন জরুরি?", "বাংলা অক্ষর NFC ও NFD দুইভাবে এনকোড হতে পারে; NFC নরমালাইজেশন না করলে ডুপ্লিকেট ধরা পড়ে না এবং টোকেন সংখ্যা অযথা বেড়ে যায়।"),
        ("DoRA ও LoRA-র পার্থক্য কী?", "DoRA ওয়েটকে Magnitude (m) ও Direction (V+BA)-এ ভাগ করে আলাদাভাবে শেখে; এতে ইনফারেন্স Latency শূন্য থাকলেও ট্রেনিং ১৫-৩০% ধীর হয়।"),
    ]

    def to_msg(q, a):
        return {
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": q},
                {"role": "assistant", "content": a},
            ]
        }

    # 8 train (repeated slightly for demo step budget) + 2 held-out validation
    train_rows = [to_msg(q, a) for q, a in demo_pairs[:8]] * 4
    val_rows = [to_msg(q, a) for q, a in demo_pairs[8:]]
    return DatasetDict(
        {"train": Dataset.from_list(train_rows), "validation": Dataset.from_list(val_rows)}
    )


def preprocess_with_assistant_masking(example, tokenizer, asst_header_ids, im_end_id):
    """Render Qwen2.5 ChatML and mask everything except assistant turns + <|im_end|>."""
    text = tokenizer.apply_chat_template(
        example["messages"], tokenize=False, add_generation_prompt=False
    )
    enc = tokenizer(
        text,
        add_special_tokens=False,
        truncation=True,
        max_length=MAX_SEQ_LENGTH,
    )
    input_ids = enc["input_ids"]
    labels = [-100] * len(input_ids)

    i, n, h_len = 0, len(input_ids), len(asst_header_ids)
    while i < n:
        if input_ids[i : i + h_len] == asst_header_ids:
            i += h_len
            while i < n:
                labels[i] = input_ids[i]
                if input_ids[i] == im_end_id:
                    i += 1
                    break
                i += 1
        else:
            i += 1

    return {
        "input_ids": input_ids,
        "attention_mask": enc["attention_mask"],
        "labels": labels,
    }


def main():
    assert torch.cuda.is_available(), "CUDA GPU is required for 4-bit QLoRA training."
    use_bf16 = torch.cuda.is_bf16_supported()
    compute_dtype = torch.bfloat16 if use_bf16 else torch.float16
    print(f"GPU: {torch.cuda.get_device_name(0)} | Precision: {'BF16' if use_bf16 else 'FP16'}")

    # 1. Load Tokenizer (right padding for training!)
    tokenizer = AutoTokenizer.from_pretrained(MODEL_ID, use_fast=True)
    tokenizer.padding_side = "right"
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    # 2. Load & Preprocess Dataset with Completion-Only -100 Masking
    raw_ds = load_or_build_dataset()
    asst_header_ids = tokenizer.encode("<|im_start|>assistant\n", add_special_tokens=False)
    im_end_id = tokenizer.convert_tokens_to_ids("<|im_end|>")

    tokenized_ds = raw_ds.map(
        preprocess_with_assistant_masking,
        fn_kwargs={
            "tokenizer": tokenizer,
            "asst_header_ids": asst_header_ids,
            "im_end_id": im_end_id,
        },
        remove_columns=raw_ds["train"].column_names,
    )
    # Safety filter: drop any truncated sample with 0 unmasked tokens (prevents NaN loss!)
    tokenized_ds = tokenized_ds.filter(lambda x: any(l != -100 for l in x["labels"]))

    # 3. Load 4-bit NF4 Quantized Base Model
    bnb_config = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_use_double_quant=True,
        bnb_4bit_compute_dtype=compute_dtype,
    )
    model = AutoModelForCausalLM.from_pretrained(
        MODEL_ID,
        quantization_config=bnb_config,
        device_map="auto",
        attn_implementation="sdpa",  # Safe on T4 & Ampere+; use "flash_attention_2" on Ampere+ if installed
    )
    model.config.use_cache = False  # Mandatory when gradient_checkpointing=True

    # 4. Prepare for k-bit Training & Attach LoRA Adapters
    model = prepare_model_for_kbit_training(
        model,
        use_gradient_checkpointing=True,
        gradient_checkpointing_kwargs={"use_reentrant": False},
    )
    lora_config = LoraConfig(
        r=16,
        lora_alpha=32,
        lora_dropout=0.05,
        bias="none",
        task_type="CAUSAL_LM",
        target_modules=[
            "q_proj", "k_proj", "v_proj", "o_proj",
            "gate_proj", "up_proj", "down_proj",
        ],
    )
    model = get_peft_model(model, lora_config)
    model.print_trainable_parameters()

    # 5. Dynamic Padding Collator that PRESERVES our -100 labels
    data_collator = DataCollatorForSeq2Seq(
        tokenizer=tokenizer,
        padding=True,
        pad_to_multiple_of=8,
        label_pad_token_id=-100,
    )

    # 6. TrainingArguments (Hardware-aware precision & memory-efficient optimizer)
    training_args = TrainingArguments(
        output_dir=OUTPUT_DIR,
        num_train_epochs=3,
        per_device_train_batch_size=2,
        per_device_eval_batch_size=2,
        gradient_accumulation_steps=4,     # Effective Batch Size = 2 * 4 = 8
        learning_rate=2e-4,
        weight_decay=0.01,
        warmup_ratio=0.05,
        lr_scheduler_type="cosine",
        optim="paged_adamw_8bit",          # QLoRA Paged Optimizer
        max_grad_norm=0.3,                 # Gradient clipping for QLoRA stability
        bf16=use_bf16,
        fp16=not use_bf16,
        gradient_checkpointing=True,
        gradient_checkpointing_kwargs={"use_reentrant": False},
        group_by_length=True,              # Minimizes dynamic padding waste
        logging_steps=2,
        eval_strategy="epoch",             # Current API (replaces deprecated evaluation_strategy)
        save_strategy="epoch",
        save_total_limit=2,
        load_best_model_at_end=True,
        metric_for_best_model="eval_loss",
        report_to="none",                  # Set "wandb" or "mlflow" in Ch 28
        seed=42,
    )

    # 7. Initialize Trainer & Execute Training + Validation
    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=tokenized_ds["train"],
        eval_dataset=tokenized_ds["validation"],
        data_collator=data_collator,
        processing_class=tokenizer,        # Current API in transformers >= 4.46
    )

    print("\n--- Baseline Validation (Before Fine-Tuning) ---")
    pre_eval = trainer.evaluate()
    print(f"Pre-FT Eval Loss: {pre_eval['eval_loss']:.4f} | PPL: {math.exp(pre_eval['eval_loss']):.2f}\n")

    print("--- Starting QLoRA Fine-Tuning ---")
    trainer.train()

    print("\n--- Final Validation (After Fine-Tuning) ---")
    post_eval = trainer.evaluate()
    print(f"Post-FT Eval Loss: {post_eval['eval_loss']:.4f} | PPL: {math.exp(post_eval['eval_loss']):.2f}\n")

    # 8. Save ONLY the lightweight LoRA adapter + tokenizer (~60 MB)
    final_adapter_dir = f"{OUTPUT_DIR}/final_adapter"
    trainer.save_model(final_adapter_dir)
    tokenizer.save_pretrained(final_adapter_dir)
    print(f"[OK] Adapter & tokenizer saved to: {final_adapter_dir}")


if __name__ == "__main__":
    main()
```

---

### ফাইল ২: `nextgen-ft-lab/ch17_infer_and_push.py` (Adapter লোড, Inference এবং Hub শেয়ারিং)

```python
"""
Chapter 17 (Part 2): Loading Saved LoRA Adapter for Inference & Pushing to HF Hub
Demonstrates: PeftModel.from_pretrained, Base vs Fine-Tuned comparison using
`disable_adapter()`, and pushing lightweight adapter artifacts to Hugging Face Hub.
"""

import torch
from peft import PeftModel
from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig

MODEL_ID = "Qwen/Qwen2.5-3B-Instruct"
ADAPTER_DIR = "nextgen-ft-lab/outputs/qwen25-3b-bangla-lora-ch17/final_adapter"
SYSTEM_PROMPT = "আপনি NextGen AI-এর একজন সংক্ষিপ্ত ও নির্ভুল বাংলা AI ইঞ্জিনিয়ারিং টিউটর।"


def generate_reply(model, tokenizer, question: str) -> str:
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": question},
    ]
    # Inference MUST use add_generation_prompt=True!
    prompt = tokenizer.apply_chat_template(
        messages, tokenize=False, add_generation_prompt=True
    )
    inputs = tokenizer(prompt, return_tensors="pt").to(model.device)

    with torch.inference_mode():
        output_ids = model.generate(
            **inputs,
            max_new_tokens=128,
            do_sample=True,
            temperature=0.3,
            top_p=0.9,
            eos_token_id=tokenizer.eos_token_id,
            pad_token_id=tokenizer.pad_token_id,
        )
    # Slice off prompt tokens so we decode ONLY the newly generated answer
    new_tokens = output_ids[0][inputs["input_ids"].shape[1] :]
    return tokenizer.decode(new_tokens, skip_special_tokens=True).strip()


def main():
    use_bf16 = torch.cuda.is_bf16_supported()
    compute_dtype = torch.bfloat16 if use_bf16 else torch.float16

    tokenizer = AutoTokenizer.from_pretrained(ADAPTER_DIR, use_fast=True)

    bnb_config = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_use_double_quant=True,
        bnb_4bit_compute_dtype=compute_dtype,
    )
    base_model = AutoModelForCausalLM.from_pretrained(
        MODEL_ID,
        quantization_config=bnb_config,
        device_map="auto",
    )

    # Attach our trained LoRA adapter onto the base model
    model = PeftModel.from_pretrained(base_model, ADAPTER_DIR)
    model.config.use_cache = True  # Re-enable KV Cache for fast inference!
    model.eval()

    test_question = "বাংলা ডেটাসেটে Unicode NFC কেন জরুরি?"

    # 1. Compare Base Model output (temporarily bypassing LoRA without reloading!)
    with model.disable_adapter():
        base_ans = generate_reply(model, tokenizer, test_question)

    # 2. Fine-Tuned Model output (with LoRA active)
    ft_ans = generate_reply(model, tokenizer, test_question)

    print(f"Question  : {test_question}\n")
    print(f"[Base Model]      : {base_ans}\n")
    print(f"[Fine-Tuned LoRA] : {ft_ans}\n")

    # 3. Optional: Share lightweight adapter (~60 MB) to your Hugging Face Hub account
    #    Prerequisite: run `hf auth login` with a Write token first.
    PUSH_TO_HUB = False
    if PUSH_TO_HUB:
        repo_id = "your-username/qwen25-3b-bangla-tutor-lora"
        model.push_to_hub(repo_id, private=True)
        tokenizer.push_to_hub(repo_id, private=True)
        print(f"[OK] Pushed adapter & tokenizer to https://huggingface.co/{repo_id}")


if __name__ == "__main__":
    main()
```

---

## 17.7 Understanding the Code

1. **`model.config.use_cache = False` (ট্রেনিং) বনাম `True` (ইনফারেন্স):** ট্রেনিংয়ে **Gradient Checkpointing** এবং **KV Cache (`use_cache`)** পরস্পরবিরোধী — ট্রেনিংয়ে KV Cache অপ্রয়োজনীয় এবং প্রচুর মেমোরি নষ্ট করে। তাই ট্রেনিংয়ে `False` এবং ইনফারেন্সে দ্রুত টোকেন জেনারেশনের জন্য আবার `True` করতে হয়।
2. **`gradient_checkpointing_kwargs={"use_reentrant": False}`:** আধুনিক PyTorch + PEFT-এ ডিফল্ট `use_reentrant=True` থাকলে প্রায়ই `None of the inputs have requires_grad=True` ওয়ার্নিং বা গ্র্যাডিয়েন্ট ড্রপ হয়; `use_reentrant=False` দেওয়া এখন অফিসিয়াল বেস্ট প্র্যাকটিস।
3. **`max_grad_norm=0.3`:** QLoRA পেপারের (Dettmers et al., 2023) পরীক্ষিত সুপারিশ — ছোট Gradient Clipping থ্রেশহোল্ড ৪-বিট কোয়ান্টাইজড ট্রেনিংয়ে আকস্মিক লস স্পাইক ও `NaN` ঠেকায়।
4. **`with model.disable_adapter():` (দারুণ ইঞ্জিনিয়ারিং কৌশল!):** Base বনাম Fine-Tuned মডেলের উত্তর পাশাপাশি তুলনা করতে আপনার দুইবার `6 GB` মডেল লোড করার কোনো দরকার নেই! `peft`-এর `disable_adapter()` কনটেক্সট ম্যানেজার সাময়িকভাবে LoRA শাখা বন্ধ করে তাৎক্ষণিক Base মডেলের উত্তর দেখায়!
5. **সেভ করা ফোল্ডারের ভেতরে কী থাকে?** `final_adapter/` ফোল্ডারে দেখবেন `6 GB` মডেল নেই — আছে মাত্র ~`60 MB`-এর `adapter_model.safetensors`, মাত্র `1 KB`-এর `adapter_config.json` (যেখানে বেস মডেলের নাম ও LoRA হাইপারপ্যারামিটার লেখা থাকে) এবং টোকেনাইজার ফাইলগুলো।

---

## 17.8 Think First

নিচের প্রশ্নগুলোর উত্তর নিজে ভেবে নিন:

1. **ট্রেনিংয়ের আগে `Pre-FT Eval Loss` (Baseline) মাপা কেন অত্যন্ত জরুরি, সরাসরি `trainer.train()` কল না করে?**
2. **`ch17_train_qlora_transformers.py`-এ `DataCollatorForSeq2Seq`-এর বদলে ভুল করে `DataCollatorForLanguageModeling(tokenizer, mlm=False)` বসিয়ে দিলে ট্রেনিং ক্র্যাশ করবে কি? না করলে কী সূক্ষ্ম পরিবর্তন ঘটবে?**
3. **আপনি `PUSH_TO_HUB = True` করে কেবল `model.push_to_hub(repo_id)` চালালেন, `tokenizer.push_to_hub(repo_id)` চালালেন না। অন্য একজন ডেভেলপার আপনার অ্যাডাপ্টার ব্যবহার করতে গেলে কী অসুবিধায় পড়তে পারেন?**

<details>
<summary>সমাধান দেখুন</summary>

1. **Baseline ছাড়া উন্নতি মাপা অসম্ভব:** ধরুন ট্রেনিং শেষে আপনার `eval_loss = 1.15` এলো। আপনি কি জানেন মডেলটা ভালো হয়েছে নাকি খারাপ? যদি `Pre-FT Eval Loss` ছিল `2.10`, তবে দারুণ উন্নতি হয়েছে; আর যদি `Pre-FT` ছিল `1.05`, তবে আপনার ফাইন-টিউনিং আসলে মডেলকে আরও **খারাপ** করে ফেলেছে (Overfitting বা Template mismatch)!
2. **ক্র্যাশ করবে না, কিন্তু Completion-Only মাস্কিং নষ্ট হয়ে যাবে!** `DataCollatorForLanguageModeling` নীরবে আপনার সব `-100` লেবেল ওভাররাইট করে `system` ও `user` প্রম্পটসহ পুরো সিকোয়েন্সের ওপর লস হিসাব শুরু করবে। ফলে মডেলের ক্যাপাসিটি ইউজারের প্রশ্ন মুখস্থ করতেই খরচ হয়ে যাবে।
3. **রিপ্রোডিউসিবিলিটি সমস্যা:** বিশেষ করে আপনি যদি কাস্টম Chat Template বা নতুন Special Token ব্যবহার করে থাকেন, তবে টোকেনাইজার ফাইল না থাকলে অন্য ব্যবহারকারী ভুল টেমপ্লেট বা পুরোনো টোকেনাইজার দিয়ে ইনফারেন্স চালাবেন। তাই অ্যাডাপ্টারের সাথে সর্বদা `tokenizer.save_pretrained()` / `push_to_hub()` করা ভালো অভ্যাস।

</details>

---

## 17.9 Test and Verify

একটি GPU এনভায়রনমেন্টে (যেমন ফ্রি Google Colab T4 16GB) পরপর দুটি স্ক্রিপ্ট রান করুন:

```bash
python nextgen-ft-lab/ch17_train_qlora_transformers.py
python nextgen-ft-lab/ch17_infer_and_push.py
```

**Expected Output (Colab T4 16GB-এ আনুমানিক আউটপুট):**

```text
GPU: Tesla T4 | Precision: FP16
trainable params: 29,933,568 || all params: 3,115,872,256 || trainable%: 0.9607

--- Baseline Validation (Before Fine-Tuning) ---
Pre-FT Eval Loss: 1.62xx | PPL: 5.05

--- Starting QLoRA Fine-Tuning ---
{'loss': 1.48xx, 'grad_norm': 0.85, 'learning_rate': 1.98e-04, 'epoch': 0.50}
{'eval_loss': 1.31xx, 'epoch': 1.0}
{'eval_loss': 1.09xx, 'epoch': 2.0}
{'eval_loss': 0.98xx, 'epoch': 3.0}

--- Final Validation (After Fine-Tuning) ---
Post-FT Eval Loss: 0.98xx | PPL: 2.66

[OK] Adapter & tokenizer saved to: nextgen-ft-lab/outputs/qwen25-3b-bangla-lora-ch17/final_adapter
```

*(নোট: ডেমো ডেটাসেটটি কেবল পাইপলাইন ভেরিফিকেশনের জন্য ক্ষুদ্র; বাস্তব প্রোজেক্টে অন্তত ৫০০–৫,০০০ কিউরেটেড বাংলা উদাহরণ `nextgen-ft-lab/data_ch17/train.jsonl` ও `val.jsonl`-এ বসিয়ে রান করুন এবং Chapter 25-এর মতো হিউম্যান/টাস্ক ইভ্যালুয়েশন করুন — শুধু ট্রেনিং লস কমাই বাস্তব কোয়ালিটির গ্যারান্টি নয়!)*

---

## 17.10 Common Mistakes and Troubleshooting

| সাধারণ ভুল / সমস্যা | কেন ঘটে | সমাধান |
|---|---|---|
| **`TypeError: Trainer.__init__() got an unexpected keyword argument 'processing_class'`** | আপনার মেশিনে `transformers < 4.46.0` ইনস্টল আছে | `pip install -U "transformers>=4.46.0"` আপডেট করুন (অথবা পুরোনো ভার্সনে `tokenizer=tokenizer` লিখুন)। |
| **ইনফারেন্সে `model.generate()` প্রম্পটসহ উত্তর ফেরত দিচ্ছে** | `generate()` ইনপুট + আউটপুট উভয়ের টোকেন ID রিটার্ন করে | `output_ids[0][inputs["input_ids"].shape[1]:]` দিয়ে ইনপুট টোকেন কেটে কেবল নতুন টোকেন ডিকোড করুন। |
| **T4 GPU-তে `ValueError: FP16 Mixed precision training ...`** | ৪-বিট লোডের পর কিছু প্যারামিটার `FP16` না হয়ে `BF16`-এ থেকে যাওয়া | নিশ্চিত করুন `bnb_4bit_compute_dtype=torch.float16` এবং `TrainingArguments`-এ `fp16=True, bf16=False` সামঞ্জস্যপূর্ণ আছে। |
| **ট্রেনিংয়ে Loss খুব দ্রুত `0.01` হয়ে যাওয়া কিন্তু Validation Loss বেড়ে যাওয়া** | ছোট ডেটাসেটে বেশি Epoch বা বড় Learning Rate -> Overfitting | `num_train_epochs` কমান (`1–3`), `lora_dropout=0.1` করুন, ডেটাসেটের বৈচিত্র্য বাড়ান এবং `load_best_model_at_end=True` রাখুন। |

---

## 17.11 Experiment

`ch17_train_qlora_transformers.py`-এ একটি চমৎকার নিয়ন্ত্রিত পরীক্ষা (Controlled Experiment) চালান:
1. প্রথম রানে কেবল Attention প্রোজেকশন (`target_modules=["q_proj", "v_proj"]`) দিয়ে ট্রেইন করুন এবং `trainable%`, ট্রেনিং সময় ও `Post-FT Eval Loss` নোট করুন।
2. দ্বিতীয় রানে সব ৭টি লিনিয়ার লেয়ার (`q_proj, k_proj, v_proj, o_proj, gate_proj, up_proj, down_proj`) দিয়ে ট্রেইন করে তুলনা করুন।

আপনি সরাসরি নিজের চোখে দেখবেন যে `q_proj, v_proj`-এ ট্রেনিং সামান্য দ্রুত হলেও, সব ৭টি মডিউলে LoRA বসালে QLoRA-র অ্যাডাপ্টেশন ক্ষমতা ও `eval_loss` সাধারণত স্পষ্টভাবে উন্নত হয় (Dettmers et al., 2023)।

---

## 17.12 Checkpoint

- [ ] কেন `transformers.Trainer` + কাস্টম `-100` লেবেল মাস্কিংয়ে `DataCollatorForSeq2Seq` ব্যবহার করতে হয়?
- [ ] `prepare_model_for_kbit_training()` এবং `use_cache=False` কেন QLoRA ট্রেনিংয়ের আগে সেট করতে হয়?
- [ ] `Effective Batch Size` এবং `Total Optimizer Steps` হিসাব করার সূত্র কী?
- [ ] কীভাবে বেস মডেল দুবার লোড না করেই `model.disable_adapter()` দিয়ে Base বনাম Fine-Tuned আউটপুট তুলনা করা যায়?
- [ ] কেন অ্যাডাপ্টার সেভ ও `push_to_hub()` করার সময় সাথে টোকেনাইজারও সংরক্ষণ করা উচিত?

---

## 17.13 Chapter Summary

- এই অধ্যায়ে আমরা কাঁচা JSONL থেকে শুরু করে `Qwen/Qwen2.5-3B-Instruct` মডেলের সম্পূর্ণ **4-bit QLoRA ট্রেনিং, ভ্যালিডেশন, অ্যাডাপ্টার সেভ/লোড ও ইনফারেন্স** নিচ থেকে (`transformers` + `peft`) তৈরি করেছি।
- **ডেটা ও কোল্যাটার শৃঙ্খলা:** `apply_chat_template()` + `-100` Assistant Masking + `DataCollatorForSeq2Seq(label_pad_token_id=-100)` + `any(l != -100)` ফিল্টার আপনার ট্রেনিংকে নীরব বাগ থেকে রক্ষা করে।
- **QLoRA স্থিতিশীলতা:** `prepare_model_for_kbit_training()`, `use_reentrant=False`, `paged_adamw_8bit`, `max_grad_norm=0.3` এবং হার্ডওয়্যার-অ্যাওয়্যার `BF16`/`FP16` যেকোনো `16 GB+` GPU-তে নির্ভরযোগ্য ট্রেনিং দেয়।
- **অ্যাডাপ্টার-ফার্স্ট ওয়ার্কফ্লো:** ট্রেনিং শেষে মাত্র `~60 MB` অ্যাডাপ্টার সেভ/শেয়ার করা যায় এবং `disable_adapter()` দিয়ে সহজেই Base বনাম Fine-Tuned তুলনা করা যায়।

**পরবর্তী ধাপ:** লক্ষ্য করেছেন নিশ্চয়ই, `transformers.Trainer`-এ আমাদেরকে ChatML রেন্ডারিং, `-100` মাস্কিং লুপ, ডাইনামিক কোল্যাটার ও প্যাকিংয়ের জন্য প্রায় ৫০ লাইন বয়লারপ্লেট কোড হাতে লিখতে হয়েছে! **Chapter 18: Fine-Tuning with TRL**-এ আমরা দেখব কীভাবে Hugging Face **TRL `SFTTrainer` ও `SFTConfig`** ব্যবহার করে এই পুরো কাজটি অনেক বেশি পরিষ্কার, নিরাপদ ও বিল্ট-ইন **Sequence Packing + Completion-Only Loss** সহ মাত্র অর্ধেক কোডে করা যায়।

---

## 17.14 Additional Resources

- **Hugging Face Trainer API Docs:** [Transformers Trainer & TrainingArguments](https://huggingface.co/docs/transformers/main_classes/trainer)
- **PEFT QLoRA & `PeftModel` Docs:** [Hugging Face PEFT Quantization Guide](https://huggingface.co/docs/peft/developer_guides/quantization)
- **DataCollatorForSeq2Seq Reference:** [Transformers Data Collators Documentation](https://huggingface.co/docs/transformers/main_classes/data_collator)
- **Pushing Adapters to Hub:** [PEFT Quicktour — Save & Share Adapters](https://huggingface.co/docs/peft/quicktour)
