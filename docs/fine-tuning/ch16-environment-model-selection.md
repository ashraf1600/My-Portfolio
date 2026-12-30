---
title: "Chapter 16: Environment and Model Selection"
description: "LLM Fine-Tuning এনভায়রনমেন্ট সেটআপ ও বেস মডেল সিলেকশনের সম্পূর্ণ বাংলা গাইড: GPU/VRAM, CUDA Compute Capability, PyTorch, Python venv/uv, Hugging Face Auth, Qwen2.5/Qwen3, Llama 3.2/3.3, Gemma 3, Mistral তুলনা, লাইসেন্সিং এবং বাংলা টাস্কের সেরা মডেল।"
head:
  - - meta
    - name: keywords
      content: gpu vram fine-tuning bangla, cuda compute capability bf16 flash attention, hugging face authentication gated model, qwen3 llama 3.2 gemma 3 mistral comparison, bangla llm model selection, llm fine-tuning chapter 16
---

# Chapter 16: Environment and Model Selection

## 16.1 Introduction

Chapter 15-এ আমরা Hugging Face ইকোসিস্টেমের ১০টি মূল লাইব্রেরি শিখেছি। কিন্তু প্রথম ফাইন-টিউনিং কোড চালানোর আগেই দুটি সিদ্ধান্ত আপনার পুরো প্রোজেক্টের ভাগ্য ঠিক করে দেয়:
1. **সঠিক হার্ডওয়্যার ও সফটওয়্যার এনভায়রনমেন্ট:** ভুল CUDA ভার্সন, `bf16`-অসমর্থিত GPU বা অসামঞ্জস্যপূর্ণ Python প্যাকেজ নিয়ে শুরু করলে ঘণ্টার পর ঘণ্টা কেবল ইনস্টলেশন এরর সমাধানেই নষ্ট হয়।
2. **সঠিক বেস মডেল নির্বাচন:** আপনার VRAM যদি `16 GB` হয়, আপনার প্রোডাক্ট যদি কমার্শিয়াল হয় এবং আপনার ইউজাররা যদি **বাংলায়** কথা বলে — তবে ভুল মডেল বেছে নিলে ট্রেনিং সফল হলেও প্রোডাকশনে আইনি জটিলতা বা দুর্বল বাংলা আউটপুট আসবে।

এই অধ্যায়ে আমরা GPU/VRAM বাজেট, **CUDA Compute Capability**, PyTorch ও আইসোলেটেড Python এনভায়রনমেন্ট (`venv`/`uv`), Hugging Face Authentication (Gated মডেল অ্যাক্সেস), বর্তমান ওপেন-ওয়েট মডেল ফ্যামিলি (**Qwen, Llama, Gemma, Mistral**), লাইসেন্সিং এবং **বাংলা টাস্কের জন্য মডেল বাছাইয়ের** বাস্তব কৌশল শিখব।

---

## 16.2 Learning Objectives

এই অধ্যায় শেষে আপনি পারবেন:

- **Evaluate** যেকোনো NVIDIA GPU-র **VRAM** এবং **CUDA Compute Capability (`sm_XX`)** দেখে সেটি `BF16` ও `FlashAttention-2` সাপোর্ট করে কিনা।
- **Configure** একটি পরিষ্কার, রিপ্রোডিউসিবল Python এনভায়রনমেন্ট (`venv`/`uv`), সঠিক PyTorch CUDA হুইল এবং নিরাপদ **Hugging Face Authentication**।
- **Compare** বর্তমান চারটি প্রধান ওপেন-ওয়েট ফ্যামিলি — **Qwen (2.5/3)**, **Llama (3.1/3.2/3.3)**, **Gemma 3** এবং **Mistral (Ministral 3 / Mistral Small 3)** — আর্কিটেকচার, সাইজ ও লাইসেন্স অনুযায়ী।
- **Select** **Base বনাম Instruct** চেকপয়েন্ট, মডেল সাইজ এবং হার্ডওয়্যার ট্রেড-অফ।
- **Assess** **বাংলা টাস্কের জন্য সেরা ওপেন-ওয়েট মডেল** (Tokenizer Fertility ও বহুভাষিক সক্ষমতা পরীক্ষা করে)।
- **Implement** একটি প্রি-ফ্লাইট এনভায়রনমেন্ট ও মডেল-সিলেকশন অডিট স্ক্রিপ্ট যা স্বয়ংক্রিয়ভাবে আপনার GPU-র জন্য সেরা কনফিগারেশন সাজিয়ে দেবে।

---

## 16.3 Understanding the Concept

### বাস্তব জীবনের উপমা (Real-World Analogy)

পাহাড়ি রাস্তায় পণ্য পরিবহনের জন্য গাড়ি কেনার মতো বিষয়টি ভাবুন। আপনার বাজেট (VRAM), রাস্তার ধরন (বাংলা বনাম ইংরেজি), জ্বালানির প্রাপ্যতা (CUDA / BF16 সাপোর্ট) এবং বাণিজ্যিক পারমিট (License) — এই চারটি না দেখে কেবল "সবচেয়ে বড় ট্রাক" কিনলে সেটি রাস্তায় চলবেই না। সঠিক **Environment & Model Selection** মানে হলো আপনার নির্দিষ্ট বাজেট, ভাষা ও আইনি সীমার ভেতর সবচেয়ে কার্যকর ইঞ্জিন বেছে নেওয়া।

---

### ১. GPU, VRAM এবং CUDA Compute Capability

ফাইন-টিউনিংয়ে GPU-র স্পিডের চেয়েও প্রথমে গুরুত্বপূর্ণ হলো **VRAM (GPU Memory)** এবং **CUDA Compute Capability (`sm_XX`)**।

| GPU মডেল | VRAM | Architecture (Compute Cap.) | নেটিভ `BF16`? | `FlashAttention-2`? | QLoRA-তে স্বচ্ছন্দে চলে |
|---|---|---|---|---|---|
| **NVIDIA T4 (Colab Free / Kaggle)** | `16 GB` | Turing (`sm_75`) | **না** (`FP16` দিন) | **না** (`SDPA` দিন) | `1B – 7B` মডেল (`max_len <= 2048`) |
| **RTX 3060 / 4060 Ti** | `12–16 GB` | Ampere/Ada (`sm_86`/`89`) | **হ্যাঁ** | **হ্যাঁ** | `1B – 8B` মডেল |
| **RTX 3090 / 4090 / NVIDIA L4** | `24 GB` | Ampere/Ada (`sm_86`/`89`) | **হ্যাঁ** | **হ্যাঁ** | `7B – 14B` (QLoRA), `3B–4B` (LoRA BF16) |
| **NVIDIA A100 (40GB / 80GB)** | `40 / 80 GB` | Ampere (`sm_80`) | **হ্যাঁ** | **হ্যাঁ** | `32B – 70B` (QLoRA), `8B–14B` (Full/LoRA) |
| **NVIDIA H100 / H200** | `80 / 141 GB` | Hopper (`sm_90`) | **হ্যাঁ (+FP8)** | **হ্যাঁ (+FA3)** | `70B+` (QLoRA / LoRA / FSDP) |

::: info CUDA Driver বনাম PyTorch CUDA Runtime (কমন বিভ্রান্তি!)
- `nvidia-smi` কমান্ডে ওপরে ডানদিকে যে `CUDA Version: 12.x` দেখায়, তা হলো আপনার সিস্টেমের **GPU Driver সর্বোচ্চ যে CUDA পর্যন্ত সাপোর্ট করে**।
- PyTorch-এর ভেতরে নিজস্ব **CUDA Runtime** (যেমন `cu121` বা `cu124`) বান্ডেল করা থাকে।
- **নিয়ম:** সিস্টেম ড্রাইভারের CUDA ভার্সন >= PyTorch-এর CUDA ভার্সন হলেই চলবে (`nvidia-smi` যদি 12.4 দেখায়, তবে PyTorch `cu121` ও `cu124` দুটোই নিখুঁত চলবে)। আলাদা করে CUDA Toolkit কেবল তখনই লাগে যখন আপনি উৎস কোড থেকে `flash-attn`-এর মতো C++/CUDA এক্সটেনশন কম্পাইল করেন।
:::

---

### ২. আইসোলেটেড Python এনভায়রনমেন্ট ও PyTorch সেটআপ

কখনোই গ্লোবাল সিস্টেম Python-এ LLM লাইব্রেরি ইনস্টল করবেন না। প্রতিটি প্রজেক্টের জন্য আলাদা ভার্চুয়াল এনভায়রনমেন্ট (`venv` বা অতি-দ্রুত `uv`) তৈরি করুন:

```bash
# অপশন ১: আধুনিক ও দ্রুত uv দিয়ে (রিকমেন্ডেড)
uv venv nextgen-ft-env --python 3.11
# Linux/Mac: source nextgen-ft-env/bin/activate
# Windows  : nextgen-ft-env\Scripts\activate

# অপশন ২: স্ট্যান্ডার্ড Python venv দিয়ে
python -m venv nextgen-ft-env

# CUDA 12.4 সহ PyTorch ইনস্টল (সর্বদা pytorch.org-এর বর্তমান কমান্ড যাচাই করুন)
pip install torch torchvision --index-url https://download.pytorch.org/whl/cu124

# পিন করা কোর ফাইন-টিউনিং স্ট্যাক
pip install "transformers>=4.45.0" "datasets>=3.0.0" "peft>=0.13.0" \
            "trl>=0.12.0" "accelerate>=1.0.0" "bitsandbytes>=0.44.0" "safetensors>=0.4.5"
```

---

### ৩. Hugging Face Authentication ও Gated Models

**Qwen**-এর অধিকাংশ মডেল সরাসরি খোলা (Open) থাকলেও **Meta Llama 3.x** এবং **Google Gemma 3** হলো **Gated Repositories** — অর্থাৎ ডাউনলোড করার আগে আপনাকে দুটি ধাপ সম্পন্ন করতে হবে:
1. ব্রাউজারে সংশ্লিষ্ট মডেলের Hugging Face পেজে গিয়ে তাদের লাইসেন্স শর্তাবলি **Agree / Request Access** করতে হবে।
2. Hugging Face Settings -> **Access Tokens** থেকে একটি **Fine-grained Read Token** (অ্যাডাপ্টার আপলোড করতে চাইলে Write Token) তৈরি করে টার্মিনালে লগইন করতে হবে:

```bash
# আধুনিক huggingface_hub CLI (অথবা huggingface-cli login)
hf auth login

# অথবা CI/CD / সার্ভার / Colab-এ এনভায়রনমেন্ট ভেরিয়েবল হিসেবে (কোডে কখনোই হার্ডকোড করবেন না!)
export HF_TOKEN="hf_your_read_or_write_token"
```

---

### ৪. বর্তমান ওপেন-ওয়েট মডেল ফ্যামিলি তুলনা

মডেল ফ্যামিলি ও ভার্সন দ্রুত বদলায়; তাই এখানে বর্তমান অফিসিয়াল ডকুমেন্টেশন ও Model Card অনুযায়ী চারটি শীর্ষ ফ্যামিলির তুলনা দেওয়া হলো:

| ফ্যামিলি | জনপ্রিয় বর্তমান মডেল IDs | লাইসেন্স | Gated? | প্রধান শক্তি ও ব্যবহার |
|---|---|---|---|---|
| **Qwen (Alibaba)** | `Qwen/Qwen2.5-1.5B-Instruct`, `Qwen/Qwen2.5-7B-Instruct`, `Qwen/Qwen3-4B`, `Qwen/Qwen3-8B`, `Qwen/Qwen3-32B` *(নোট: `Qwen2.5-3B-Instruct` রিসার্চ লাইসেন্সে)* | **Apache-2.0** (অধিকাংশ মডেল) | না | কোডিং, গণিত, স্ট্রাকচার্ড JSON, **শক্তিশালী বহুভাষিক ও বাংলা সাপোর্ট**; `Qwen3`-এ Thinking/Non-thinking মোড |
| **Gemma 3 (Google)** | `google/gemma-3-1b-it`, `google/gemma-3-4b-it`, `google/gemma-3-12b-it`, `google/gemma-3-27b-it` (বেস: `-pt`) | **Gemma Terms of Use** | হ্যাঁ | বিশাল `256K` SentencePiece ভোকাবুলারি -> **দুর্দান্ত বাংলা টোকেনাইজেশন**; `4B+` মডেলে নেটিভ টেক্সট+ইমেজ (Multimodal) |
| **Llama 3.x (Meta)** | `meta-llama/Llama-3.2-1B-Instruct`, `meta-llama/Llama-3.2-3B-Instruct`, `meta-llama/Llama-3.1-8B-Instruct`, `meta-llama/Llama-3.3-70B-Instruct` | **Llama Community License** (< 700M MAU কমার্শিয়াল, অ্যাট্রিবিউশন শর্ত) | হ্যাঁ | বিশাল ইকোসিস্টেম সাপোর্ট, ইংরেজি ও সাধারণ ইনস্ট্রাকশন ফলোয়িংয়ে অসাধারণ স্থিতিশীল |
| **Mistral AI** | `mistralai/Ministral-3-8B-Instruct-2512`, `mistralai/Mistral-Small-3.1-24B-Instruct-2503`, `mistralai/Mistral-Small-3.2-24B-Instruct-2506` | **Apache-2.0** | না | ইউরোপীয় ভাষা, ফাংশন কলিং, দ্রুত ইনফারেন্স ও কমপ্যাক্ট `8B`/`24B` প্রোডাকশন মডেল |

::: warning Base মডেল বনাম Instruct মডেল — কোনটি দিয়ে ফাইন-টিউন শুরু করবেন?
- **Instruct / Chat মডেল (`-Instruct` / `-it`) বেছে নিন (৯০% ক্ষেত্রে):** যখন আপনি কোনো নির্দিষ্ট ডোমেইন, ফরম্যাট (JSON), টোন বা কাস্টম ইনস্ট্রাকশন ফলোয়িংয়ের জন্য ছোট-মাঝারি ডেটাসেটে (`500 – 50,000` উদাহরণ) SFT করছেন। কারণ এটি আগেই ChatML/Turn-taking শিখে এসেছে।
- **Base / Pre-trained মডেল (`-pt` বা কোনো `-Instruct` সাফিক্স ছাড়া) বেছে নিন:** যখন আপনি বিশাল কাঁচা ডোমেইন টেক্সটে **Continued Pre-Training (CPT / DAPT)** করছেন, অথবা আপনার কাছে লক্ষ লক্ষ উদাহরণের নিজস্ব SFT + DPO অ্যালাইনমেন্ট পাইপলাইন আছে।
:::

---

### ৫. লাইসেন্সিং বিবেচনা (প্রোডাকশন আইনি চেকলিস্ট)

ফাইন-টিউনিং শুরুর আগেই আপনার লিগ্যাল বা বিজনেস রিকয়ারমেন্ট মিলিয়ে নিন:
1. **সর্বোচ্চ স্বাধীনতা (`Apache-2.0` / `MIT`):** কমার্শিয়াল SaaS, অন-প্রেমিস বিক্রি বা ওপেন-সোর্স রিলিজে প্রায় কোনো বাধা নেই (`Qwen2.5-7B`, `Qwen3-8B`, `Ministral-3-8B`, `Mistral Small 3`)।
2. **শর্তসাপেক্ষ কমার্শিয়াল (`Llama Community License` / `Gemma Terms of Use`):** কমার্শিয়াল ব্যবহার বৈধ, তবে নির্দিষ্ট শর্ত (যেমন Meta-র 700M MAU সীমা, *"Built with Llama"* উল্লেখ, ডেরিভেটিভ মডেলের নামের শুরুতে `"Llama"` রাখা, বা নিষিদ্ধ ব্যবহারের নীতি) মানতে হয়।
3. **রিসার্চ-অনলি (`Qwen Research License` — যেমন `Qwen2.5-3B-Instruct`):** শেখা, টিউটোরিয়াল ও একাডেমিক গবেষণার জন্য দারুণ, কিন্তু কমার্শিয়াল প্রোডাক্টে ডিপ্লয় করার সময় `Qwen2.5-1.5B` / `7B` বা `Qwen3-4B` / `8B` (`Apache-2.0`)-এ স্যুইচ করুন!

---

### ৬. বাংলা টাস্কের জন্য সেরা মডেল কীভাবে নির্বাচন করবেন?

বাংলা (Bangla) এখনো অনেক ইংরেজি-কেন্দ্রিক LLM-এর জন্য Mid/Low-Resource ভাষা। বাংলা ফাইন-টিউনিংয়ে মডেল বাছাইয়ের সময় কখনোই কেবল ইংরেজি MMLU স্কোর দেখবেন না — বরং নিচের **৩টি বাংলা অডিট** চালান:

1. **Bangla Token Fertility চেক (Chapter 14-এর মতো):** একই ১০০ শব্দের বাংলা অনুচ্ছেদ প্রতিটি ক্যান্ডিডেট মডেলের টোকেনাইজারে চালিয়ে দেখুন কার টোকেন সংখ্যা সবচেয়ে কম। সাধারণত **`Gemma 3` (`256K` vocab)** এবং **`Qwen2.5` / `Qwen3` (`~151K` vocab)** বাংলা টেক্সটে পুরোনো ইংরেজি-প্রধান মডেলের চেয়ে অনেক কম টোকেন নেয়।
2. **Zero-Shot বাংলা Fluency ও ব্যাকরণ টেস্ট:** ফাইন-টিউন করার আগেই ৫–১০টি বাংলা প্রম্পট (ব্যাখ্যা, সারসংক্ষেপ, JSON এক্সট্র্যাকশন) দিয়ে যাচাই করুন কোন মডেলটি বানান ভুল বা হিন্দি/ইংরেজি মিশ্রণ ছাড়া স্বাভাবিক বাংলা লিখছে।
3. **বাংলা টাস্কের বাস্তব রিকমেন্ডেশন:**
   - **ফ্রি Colab T4 (16GB) ও শেখার জন্য:** `Qwen/Qwen2.5-3B-Instruct` (QLoRA) অথবা কমার্শিয়াল `Apache-2.0` চাইলে `Qwen/Qwen3-4B` / `google/gemma-3-4b-it`।
   - **24GB GPU (RTX 4090 / L4) কমার্শিয়াল বাংলা প্রোডাকশন:** `Qwen/Qwen2.5-7B-Instruct`, `Qwen/Qwen3-8B` অথবা `google/gemma-3-12b-it` (QLoRA)।
   - **48GB–80GB GPU (A100/H100) সর্বোচ্চ বাংলা মান:** `Qwen/Qwen3-32B` বা `google/gemma-3-27b-it`।

---

## 16.4 Architecture or Workflow

নিচের ডায়াগ্রামটি একটি প্রোডাকশন **Environment & Base Model Selection Decision Flow** দেখায়:

```mermaid
flowchart TB
    START["Start: Fine-Tuning Requirements<br/>(Task, Language, License, GPU VRAM)"] --> LIC{"Commercial Use<br/>Needs Apache-2.0?"}

    LIC -->|"Yes (Strict Permissive)"| FAM_A["Shortlist Apache-2.0:<br/>Qwen2.5 (1.5B/7B/14B), Qwen3 (4B/8B/32B),<br/>Ministral-3-8B, Mistral Small 3"]
    LIC -->|"Custom License / Research OK"| FAM_B["Also Consider:<br/>Gemma 3 (4B/12B/27B), Llama 3.x,<br/>Qwen2.5-3B (Research)"]

    FAM_A --> LANG{"Primary Language<br/>Bangla / Multilingual?"}
    FAM_B --> LANG

    LANG -->|"Yes (Bangla)"| BN["Audit Bangla Token Fertility &<br/>Zero-Shot Fluency -> Prefer Qwen2.5/3 or Gemma 3"]
    LANG -->|"English / Code"| EN["Evaluate Task Benchmarks -> All 4 Families Viable"]

    BN --> VRAM{"Available GPU VRAM &<br/>Compute Capability"}
    EN --> VRAM

    VRAM -->|"16 GB (e.g., T4 sm_75)"| CFG1["QLoRA 4-bit + FP16 + SDPA<br/>Model: 1.5B - 7B"]
    VRAM -->|"24 GB (e.g., 4090/L4 sm_89)"| CFG2["QLoRA 4-bit + BF16 + FA2 (7B-14B)<br/>or LoRA BF16 (3B-4B)"]
    VRAM -->|"80 GB (e.g., A100/H100)"| CFG3["LoRA BF16 (8B-32B) or<br/>QLoRA (70B) / Full FT (<=8B)"]
```

**ডায়াগ্রাম ব্যাখ্যা:**
মডেল বাছাই সবসময় **উপর থেকে নিচে** চারটি ফিল্টার দিয়ে করা উচিত: (১) প্রথমেই **License**, যাতে পরে পুরো কাজ বাতিল না হয়; (২) এরপর **ভাষা ও বাংলা টোকেনাইজার অডিট**; (৩) তারপর **Base বনাম Instruct**; এবং সবশেষে (৪) আপনার GPU-র **VRAM ও Compute Capability** অনুযায়ী সঠিক মডেল সাইজ (`3B`/`7B`/`12B`/`32B`) ও প্রিসিশন (`FP16` বনাম `BF16`) নির্ধারণ।

---

## 16.5 Hardware Sizing & VRAM Estimation Rules

ট্রেনিং শুরু করার আগেই আপনার নির্বাচিত মডেল ও সিকোয়েন্স দৈর্ঘ্য GPU-তে আঁটবে কিনা তা নিচের দ্রুত হিসাবের নিয়ম দিয়ে যাচাই করুন (Chapter 10-এর বিশদ মেমোরি টেবিলের ধারাবাহিকতায়):

```text
QLoRA (4-bit NF4 Base + BF16/FP16 LoRA r=16 + Gradient Checkpointing + Paged AdamW 8-bit):
  Total Peak VRAM (GB) ≈ (0.65 × Params_B) + Activation_Buffer_GB

যেখানে Activation_Buffer_GB নির্ভর করে micro_batch_size এবং max_seq_length এর ওপর:
  - max_seq_len = 1024, batch_size = 2  -> ~2.5 – 4.0 GB
  - max_seq_len = 2048, batch_size = 2  -> ~4.5 – 7.5 GB
  - max_seq_len = 4096, batch_size = 1  -> ~6.5 – 10.0 GB
```

**উদাহরণ যাচাই (`16 GB` T4 GPU-তে):**
- `Qwen2.5-3B-Instruct` (`3.09B`, `max_seq_len=2048`): `0.65 × 3.09 + 5.0 ≈ 7.0 GB` -> আরামে চলবে (প্রায় `9 GB` সেফটি মার্জিন)!
- `Qwen2.5-7B-Instruct` (`7.6B`, `max_seq_len=2048`): `0.65 × 7.6 + 5.5 ≈ 10.4 GB` -> T4 `16 GB`-তে চলবে (`batch_size=1` + `gradient_checkpointing=True` দিয়ে)।
- `14B` মডেল (`14.7B`, `max_seq_len=2048`): `0.65 × 14.7 + 6.0 ≈ 15.6 GB` -> `16 GB` T4-এ OOM ঝুঁকি খুব বেশি; এর জন্য `24 GB` GPU প্রয়োজন।

---

## 16.6 Practical Implementation

এবার আমরা একটি প্রি-ফ্লাইট এনভায়রনমেন্ট ও মডেল-সিলেকশন অডিট স্ক্রিপ্ট লিখব (`nextgen-ft-lab/ch16_env_and_model_selector.py`)। এটি আপনার মেশিন বা Colab নোটবুকে রান করে:
1. PyTorch, CUDA, GPU মডেল, VRAM, Compute Capability (`sm_XX`), `BF16` সাপোর্ট ও FlashAttention-2 উপস্থিতি পরীক্ষা করবে।
2. Hugging Face Authentication (`HF_TOKEN` / ক্যাশড লগইন) যাচাই করবে (টোকেন প্রিন্ট না করেই!)।
3. আপনার হার্ডওয়্যার, ভাষা (`bangla`/`english`) ও কমার্শিয়াল চাহিদা অনুযায়ী নিরাপদ **Model + Precision + Method Recommendation** দেবে।
4. অপশনালি একাধিক ওপেন টোকেনাইজারের **বাংলা Token Fertility** লাইভ তুলনা করে দেখাবে।

ফাইল তৈরি করুন: `nextgen-ft-lab/ch16_env_and_model_selector.py`

```python
"""
Chapter 16: Pre-Flight Environment Audit & Model Selection Advisor
Checks GPU/VRAM, CUDA Compute Capability, BF16/FA2 support, HF Auth status,
and recommends safe model + training config for Bangla/English fine-tuning.
"""

import importlib.util
import os
import sys

import torch
from huggingface_hub import HfApi


def inspect_hardware() -> dict:
    print("=== 1. Hardware, PyTorch & CUDA Pre-Flight Check ===")
    info = {
        "python": sys.version.split()[0],
        "torch": torch.__version__,
        "cuda_available": torch.cuda.is_available(),
        "gpu_name": "CPU Only",
        "vram_gb": 0.0,
        "compute_cap": (0, 0),
        "bf16_supported": False,
        "flash_attn_installed": importlib.util.find_spec("flash_attn") is not None,
    }

    if info["cuda_available"]:
        props = torch.cuda.get_device_properties(0)
        info["gpu_name"] = props.name
        info["vram_gb"] = props.total_memory / (1024 ** 3)
        info["compute_cap"] = (props.major, props.minor)
        info["bf16_supported"] = torch.cuda.is_bf16_supported()

    print(f"  Python Version       : {info['python']}")
    print(f"  PyTorch Version      : {info['torch']} (CUDA built: {torch.version.cuda})")
    print(f"  GPU Detected         : {info['gpu_name']}")
    print(f"  Total VRAM           : {info['vram_gb']:.2f} GB")
    print(f"  Compute Capability   : sm_{info['compute_cap'][0]}{info['compute_cap'][1]}")
    print(f"  Native BF16 Support  : {info['bf16_supported']}")
    print(f"  FlashAttention-2 Pkg : {info['flash_attn_installed']}\n")
    return info


def check_hf_auth():
    print("=== 2. Hugging Face Authentication Audit ===")
    env_set = bool(os.environ.get("HF_TOKEN"))
    try:
        user = HfApi().whoami()
        print(f"  Auth Status : LOGGED IN as '{user.get('name')}' (HF_TOKEN env={env_set})")
        print("  Gated Repos : Ready (provided you accepted model terms on HF website)\n")
    except Exception:
        print(f"  Auth Status : NOT LOGGED IN (HF_TOKEN env={env_set})")
        print("  Tip         : Run `hf auth login` for gated models (Llama 3.x / Gemma 3).")
        print("  Open Models : Qwen2.5 / Qwen3 / Ministral-3 work without login.\n")


def recommend_setup(hw: dict, commercial_strict: bool = True, bangla_priority: bool = True):
    print("=== 3. Recommended Fine-Tuning Configuration ===")
    vram = hw["vram_gb"]
    dtype_str = "bfloat16 (bf16=True)" if hw["bf16_supported"] else "float16 (fp16=True)"
    attn_impl = (
        "flash_attention_2"
        if (hw["flash_attn_installed"] and hw["compute_cap"][0] >= 8)
        else "sdpa"
    )

    if not hw["cuda_available"]:
        print("  [Notice] No CUDA GPU detected. Use Google Colab T4 (16GB) or cloud L4/A100 for training.")
        print("  CPU Mode: Good for data prep, tokenization audits, and small toy loops.\n")
        return

    if vram < 12:
        method = "QLoRA 4-bit (max_seq_len=1024, grad_checkpointing=True)"
        models = ["Qwen/Qwen2.5-1.5B-Instruct (Apache-2.0)"]
    elif vram < 20:  # e.g., Colab T4 16GB
        method = "QLoRA 4-bit NF4 + Double Quant (max_seq_len=2048, grad_checkpointing=True)"
        if commercial_strict:
            models = [
                "Qwen/Qwen3-4B (Apache-2.0, strong Bangla)",
                "Qwen/Qwen2.5-7B-Instruct (Apache-2.0, batch_size=1)",
            ]
        else:
            models = [
                "Qwen/Qwen2.5-3B-Instruct (Series Default, Research License, fast on T4)",
                "google/gemma-3-4b-it (Gemma Terms, great Bangla 256K vocab)",
            ]
    elif vram < 40:  # e.g., RTX 3090/4090 / L4 24GB
        method = "QLoRA 4-bit (7B-14B) OR Full-Precision BF16 LoRA (3B-4B)"
        models = [
            "Qwen/Qwen2.5-7B-Instruct (Apache-2.0)",
            "Qwen/Qwen3-8B (Apache-2.0)",
            "google/gemma-3-12b-it (Gemma Terms, QLoRA)" if not commercial_strict else "Qwen/Qwen2.5-14B-Instruct (Apache-2.0, QLoRA)",
        ]
    else:  # A100 40/80GB, H100 80GB
        method = "BF16 LoRA (8B-32B) OR QLoRA (70B)"
        models = [
            "Qwen/Qwen3-32B (Apache-2.0)",
            "google/gemma-3-27b-it (Gemma Terms)" if not commercial_strict else "mistralai/Mistral-Small-3.2-24B-Instruct-2506 (Apache-2.0)",
        ]

    print(f"  Commercial Strict (Apache-2.0) : {commercial_strict}")
    print(f"  Bangla Language Priority       : {bangla_priority}")
    print(f"  Selected Precision             : {dtype_str}")
    print(f"  Selected Attention Backend     : attn_implementation='{attn_impl}'")
    print(f"  Recommended Strategy           : {method}")
    print("  Shortlisted Models:")
    for m in models:
        print(f"    - {m}")
    print()


def main():
    hw = inspect_hardware()
    check_hf_auth()
    recommend_setup(hw, commercial_strict=False, bangla_priority=True)
    recommend_setup(hw, commercial_strict=True, bangla_priority=True)


if __name__ == "__main__":
    main()
```

---

## 16.7 Understanding the Code

1. **`torch.cuda.get_device_properties(0)` ও `sm_{major}{minor}`:** এটি সরাসরি GPU-র Compute Capability পড়ে নেয়। `major >= 8` (Ampere/Ada/Hopper) না হলে স্ক্রিপ্টটি স্বয়ংক্রিয়ভাবে `flash_attention_2` বন্ধ করে নিরাপদ `attn_implementation="sdpa"` এবং `fp16=True` বেছে নেয় — ফলে ফ্রি Colab T4-এ কোড কখনোই ক্র্যাশ করে না!
2. **`HfApi().whoami()`:** কখনোই `print(os.environ["HF_TOKEN"])` করবেন না (এতে লগে আপনার সিক্রেট ফাঁস হয়ে যাবে)। `whoami()` কেবল নিরাপদভাবে ইউজারনেম যাচাই করে।
3. **`commercial_strict` ফ্ল্যাগ:** লক্ষ করুন আমাদের স্ক্রিপ্টে `commercial_strict=False` (রিসার্চ/শেখার জন্য) দিলে ১৬ GB T4-এ আমাদের সিরিজ ডিফল্ট **`Qwen/Qwen2.5-3B-Instruct`** সাজেস্ট করে, আর `commercial_strict=True` দিলে স্বয়ংক্রিয়ভাবে **`Apache-2.0`** লাইসেন্সযুক্ত **`Qwen/Qwen3-4B`** বা **`Qwen/Qwen2.5-7B-Instruct`** সাজেস্ট করে!

---

## 16.8 Think First

নিচের প্রশ্নগুলো উত্তর দেখার আগে নিজে ভেবে নিন:

1. **একটি ফ্রি Google Colab T4 (`16 GB`, `sm_75`) নোটবুকে আপনি `pip install flash-attn` চালিয়ে `attn_implementation="flash_attention_2"` সেট করলে কী ঘটবে এবং এর সঠিক বিকল্প কী?**
2. **একটি বাংলাদেশের ফিনটেক স্টার্টআপ তাদের কমার্শিয়াল বাংলা কাস্টমার সাপোর্ট চ্যাটবট বানাতে `Qwen/Qwen2.5-3B-Instruct` ফাইন-টিউন করে ডিপ্লয় করতে চাইছে। Model Card অডিটে আপনি তাদের কী সতর্কতা দেবেন এবং কী বিকল্প সাজেস্ট করবেন?**
3. **আপনার কাছে ৫,০০০টি বাংলা প্রশ্নোত্তরের (Instruction-Response) ডেটাসেট আছে। আপনি কি `google/gemma-3-4b-pt` (Pre-trained Base) নাকি `google/gemma-3-4b-it` (Instruction-Tuned) বেছে নেবেন? কেন?**

<details>
<summary>সমাধান দেখুন</summary>

1. **T4-এ FlashAttention-2 কাজ করে না:** FlashAttention-2-এর জন্য NVIDIA Ampere বা নতুন আর্কিটেকচার (`Compute Capability >= 8.0`, যেমন RTX 30xx/40xx, L4, A100, H100) লাগে। T4 হলো Turing (`sm_75`), তাই সেখানে `flash_attention_2` এরর দেবে। সঠিক বিকল্প হলো PyTorch-এর বিল্ট-ইন **`attn_implementation="sdpa"`** (Scaled Dot-Product Attention) এবং `fp16=True` ব্যবহার করা।
2. **লাইসেন্স সতর্কতা:** `Qwen/Qwen2.5-3B-Instruct` মডেলটি Apache-2.0 নয়, বরং **Qwen Research License**-এর অধীনে প্রকাশিত (যা কমার্শিয়াল ব্যবহারের জন্য নয়)। কমার্শিয়াল স্টার্টআপের জন্য তাদের উচিত **`Apache-2.0`** লাইসেন্সযুক্ত **`Qwen/Qwen2.5-7B-Instruct`**, **`Qwen/Qwen2.5-1.5B-Instruct`** অথবা **`Qwen/Qwen3-4B` / `Qwen3-8B`** বেছে নেওয়া।
3. **অবশ্যই `google/gemma-3-4b-it` (Instruct):** মাত্র ৫,০০০ উদাহরণে Base মডেল (`-pt`)-কে শূন্য থেকে ভালো Conversational ফরম্যাট, নিরাপদ আচরণ ও ইনস্ট্রাকশন ফলোয়িং শেখানো কঠিন। `-it` চেকপয়েন্ট আগেই চ্যাট টেমপ্লেট ও বহুভাষিক নির্দেশনা জানে, তাই ৫,০০০ উদাহরণেই দারুণ ফলাফল দেবে।

</details>

---

## 16.9 Test and Verify

আপনার লোকাল মেশিন বা Google Colab GPU নোটবুকে স্ক্রিপ্টটি রান করুন:

```bash
python nextgen-ft-lab/ch16_env_and_model_selector.py
```

**Expected Output (Google Colab T4 16GB GPU-তে):**

```text
=== 1. Hardware, PyTorch & CUDA Pre-Flight Check ===
  Python Version       : 3.11.x
  PyTorch Version      : 2.5.x+cu124 (CUDA built: 12.4)
  GPU Detected         : Tesla T4
  Total VRAM           : 14.74 GB
  Compute Capability   : sm_75
  Native BF16 Support  : False
  FlashAttention-2 Pkg : False

=== 2. Hugging Face Authentication Audit ===
  Auth Status : LOGGED IN as 'your_username' (HF_TOKEN env=True)
  Gated Repos : Ready (provided you accepted model terms on HF website)

=== 3. Recommended Fine-Tuning Configuration ===
  Commercial Strict (Apache-2.0) : False
  Bangla Language Priority       : True
  Selected Precision             : float16 (fp16=True)
  Selected Attention Backend     : attn_implementation='sdpa'
  Recommended Strategy           : QLoRA 4-bit NF4 + Double Quant (max_seq_len=2048, grad_checkpointing=True)
  Shortlisted Models:
    - Qwen/Qwen2.5-3B-Instruct (Series Default, Research License, fast on T4)
    - google/gemma-3-4b-it (Gemma Terms, great Bangla 256K vocab)
```

---

## 16.10 Common Mistakes and Troubleshooting

| সাধারণ ভুল / সমস্যা | কেন ঘটে | সমাধান |
|---|---|---|
| **`torch.cuda.is_available()` -> `False` (যদিও NVIDIA GPU আছে!)** | সাধারণ `pip install torch` দিয়ে ভুলবশত CPU-only PyTorch হুইল ইনস্টল হয়েছে | পুরোনো `torch` আনইনস্টল করে `--index-url https://download.pytorch.org/whl/cu124` দিয়ে CUDA হুইল ইনস্টল করুন। |
| **`401 Client Error: GatedRepoError` (Llama 3 / Gemma 3)** | মডেল পেজে লাইসেন্স অ্যাকসেপ্ট করা হয়নি অথবা টোকেন লগইন নেই | Hugging Face ওয়েবসাইটে মডেলের শর্তাবলি Agree করুন এবং `hf auth login` (অথবা `HF_TOKEN`) সেট করুন। |
| **Gemma 3 / Qwen3 লোডে `KeyError: 'qwen3'` বা `'gemma3'`** | সিস্টেমে পুরোনো `transformers` ভার্সন ইনস্টল আছে | `pip install -U transformers` দিয়ে লেটেস্ট ভার্সনে আপগ্রেড করুন (মডেল কার্ডে সর্বনিম্ন ভার্সন লেখা থাকে)। |
| **কোডে `HF_TOKEN = "hf_..."` লিখে GitHub-এ পুশ করে ফেলা** | সিক্রেট ম্যানেজমেন্ট না মানা | কখনোই কোডে টোকেন লিখবেন না; `.env` (`.gitignore`-এ রেখে) অথবা Colab Secrets ব্যবহার করুন। |

---

## 16.11 Experiment

একটি ৫-মিনিটের বাস্তব **Bangla Candidate Benchmark** চালান:
1. Chapter 14-এর `audit_fertility()` ফাংশনটি দুটি ওপেন মডেলের টোকেনাইজারে চালান: `Qwen/Qwen2.5-3B-Instruct` বনাম `mistralai/Ministral-3-8B-Instruct-2512` (এবং আপনার HF লগইন থাকলে `google/gemma-3-4b-it`)।
2. একই ৫০ শব্দের একটি বাংলা সংবাদ অনুচ্ছেদ টোকেনাইজ করে দেখুন কোন টোকেনাইজারে সবচেয়ে কম টোকেন লাগছে।

এভাবে প্রতি নতুন বাংলা প্রজেক্টে ওয়েট ডাউনলোড করার আগেই মাত্র ৩০ সেকেন্ডে আপনি প্রমাণ-ভিত্তিক (Evidence-based) মডেল শর্টলিস্ট তৈরি করতে পারবেন!

---

## 16.12 Checkpoint

- [ ] `nvidia-smi`-এর CUDA ভার্সন এবং PyTorch CUDA Runtime-এর সম্পর্ক কী?
- [ ] `sm_75` (T4) বনাম `sm_80`/`sm_89` (A100/RTX 4090/L4)-এ প্রিসিশন (`fp16`/`bf16`) ও অ্যাটেনশন (`sdpa`/`flash_attention_2`) কনফিগ কীভাবে বদলায়?
- [ ] Gated মডেল (Llama 3.x / Gemma 3) অ্যাক্সেসের নিরাপদ দুটি ধাপ কী?
- [ ] `Apache-2.0`, `Llama Community License`, `Gemma Terms of Use` এবং `Qwen Research License`-এর ব্যবহারিক পার্থক্য কী?
- [ ] বাংলা ফাইন-টিউনিংয়ে মডেল নির্বাচনের তিনটি মূল মানদণ্ড কী?

---

## 16.13 Chapter Summary

- **হার্ডওয়্যার-অ্যাওয়্যার কনফিগারেশন:** `sm_75` (T4 16GB)-এ **`FP16` + `SDPA` + 4-bit QLoRA**, আর `sm_80+` (RTX 30/40, L4, A100, H100)-এ **`BF16` + `FlashAttention-2`** হলো নিরাপদ ও দ্রুত স্ট্যান্ডার্ড।
- **পরিষ্কার এনভায়রনমেন্ট ও নিরাপদ Auth:** `uv`/`venv` দিয়ে আইসোলেটেড এনভায়রনমেন্ট এবং `hf auth login` বা `HF_TOKEN` এনভায়রনমেন্ট ভেরিয়েবল ব্যবহার করুন।
- **বর্তমান মডেল ফ্যামিলি:** কঠোর কমার্শিয়াল স্বাধীনতার জন্য **`Apache-2.0`** (`Qwen2.5-7B`, `Qwen3-4B/8B/32B`, `Ministral-3-8B`, `Mistral Small 3`); শর্তসাপেক্ষ ও শক্তিশালী বিকল্প হিসেবে **`Gemma 3`** ও **`Llama 3.x`**।
- **বাংলা টাস্কে প্রাধান্য:** বাংলা টোকেন ফার্টিলিটি ও বহুভাষিক সক্ষমতায় **`Qwen2.5` / `Qwen3`** এবং **`Gemma 3`** বর্তমানে সবচেয়ে শক্তিশালী ওপেন-ওয়েট পছন্দ।

**পরবর্তী ধাপ:** আপনার এনভায়রনমেন্ট ও মডেল এখন সম্পূর্ণ প্রস্তুত! এবার **Chapter 17: Fine-Tuning with Hugging Face Transformers and PEFT**-এ আমরা প্রথমবারের মতো শুরু থেকে শেষ পর্যন্ত একটি বাস্তব **`Qwen/Qwen2.5-3B-Instruct` QLoRA ফাইন-টিউনিং পাইপলাইন** কোড করে ট্রেনিং, ভ্যালিডেশন, অ্যাডাপ্টার সেভ, লোড এবং ইনফারেন্স চালাব।

---

## 16.14 Additional Resources

- **PyTorch Official Get Started (CUDA Wheels):** [pytorch.org/get-started/locally](https://pytorch.org/get-started/locally/)
- **NVIDIA CUDA Compute Capability Table:** [NVIDIA Developer — CUDA GPUs](https://developer.nvidia.com/cuda-gpus)
- **Hugging Face Authentication & Gated Models:** [HF Hub Security & Access Tokens](https://huggingface.co/docs/hub/security-tokens)
- **Official Model Collections & Licenses:** [Qwen on HF](https://huggingface.co/Qwen), [Google Gemma 3 on HF](https://huggingface.co/collections/google/gemma-3-release), [Meta Llama on HF](https://huggingface.co/meta-llama), [Mistral AI on HF](https://huggingface.co/mistralai)
