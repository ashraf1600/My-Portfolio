---
title: "Chapter 15: Hugging Face Ecosystem"
description: "Hugging Face LLM Fine-Tuning ইকোসিস্টেমের সম্পূর্ণ বাংলা গাইড: Transformers, Datasets (Apache Arrow), Rust Tokenizers, PEFT, TRL, Accelerate, BitsAndBytes, Safetensors, Model Hub এবং Model Cards কীভাবে একসাথে কাজ করে।"
head:
  - - meta
    - name: keywords
      content: hugging face ecosystem bangla, transformers datasets tokenizers peft trl, accelerate bitsandbytes safetensors, huggingface model hub model cards, apache arrow streaming datasets, llm fine-tuning chapter 15
---

# Chapter 15: Hugging Face Ecosystem

## 15.1 Introduction

Part I থেকে Part IV পর্যন্ত আমরা LLM-এর ভেতরের আর্কিটেকচার, ফাইন-টিউনিংয়ের গণিত (LoRA, QLoRA, DoRA, IA3) এবং সম্পূর্ণ ডেটা ইঞ্জিনিয়ারিং পাইপলাইন আয়ত্ত করেছি। এবার সময় এসেছে **বাস্তব কোড লিখে মডেল ফাইন-টিউন করার** — আর এখানেই শুরু হচ্ছে **Part V: Fine-Tuning Implementation Ecosystem**।

আধুনিক ওপেন-ওয়েট LLM ফাইন-টিউনিংয়ের প্রায় ৯০% প্রোজেক্টই **Hugging Face Ecosystem**-এর ওপর দাঁড়িয়ে আছে। কিন্তু নতুন শিক্ষার্থীদের কাছে এই ইকোসিস্টেমটি শুরুতে বিভ্রান্তিকর মনে হয়: *`transformers` থাকতে আবার `trl` কেন? `accelerate` কী করে? `safetensors` কেন `.bin`-এর বদলে এসেছে? `datasets` কি শুধু `pandas`-এর বিকল্প?*

এই অধ্যায়ে আমরা Hugging Face-এর ১০টি মূল স্তম্ভ — **`transformers`, `datasets`, `tokenizers`, `peft`, `trl`, `accelerate`, `bitsandbytes`, `safetensors`, Model Hub এবং Model Cards** — আলাদাভাবে এবং কীভাবে এরা একসাথে একটি নিখুঁত ফাইন-টিউনিং ইঞ্জিন হিসেবে কাজ করে তা গভীরভাবে শিখব।

---

## 15.2 Learning Objectives

এই অধ্যায় শেষে আপনি পারবেন:

- **Explain** Hugging Face ইকোসিস্টেমের ১০টি মূল কম্পোনেন্টের স্বতন্ত্র দায়িত্ব এবং কেন প্রতিটি লাইব্রেরি আলাদাভাবে তৈরি করা হয়েছে।
- **Trace** একটি এন্ড-টু-এন্ড QLoRA ফাইন-টিউনিং জবে কীভাবে `datasets`, `tokenizers`, `bitsandbytes`, `transformers`, `peft`, `trl`, `accelerate` ও `safetensors` একে অপরের সাথে ডেটা আদান-প্রদান করে।
- **Explain** কেন **Apache Arrow (`datasets`)** বিশাল ডেটাসেটে RAM বাঁচায় এবং কেন **`.safetensors`** ফরম্যাট পুরোনো PyTorch `.bin` (`pickle`) ফাইলের চেয়ে নিরাপদ ও দ্রুত।
- **Audit** যেকোনো ওপেন-ওয়েট মডেল ডাউনলোড করার আগে তার **Model Card**, লাইসেন্স, ফাইল শার্ড এবং রেভিশন পিন (Commit Hash) যাচাই করতে।
- **Implement** একটি ইকোসিস্টেম অডিট স্ক্রিপ্ট যা লাইব্রেরি ভার্সন, `Qwen2.5-3B-Instruct`-এর Model Card, `datasets` Arrow পাইপলাইন, Rust Fast Tokenizer এবং `safetensors` সেভ/লোড যাচাই করে।

---

## 15.3 Understanding the Concept

### বাস্তব জীবনের উপমা (Real-World Analogy)

একটি আধুনিক গাড়ি তৈরির কারখানার (Assembly Line) কথা ভাবুন:
- **Model Hub & Model Cards:** হলো গ্লোবাল ওয়্যারহাউস ও প্রতিটি ইঞ্জিনের অফিশিয়াল স্পেসিফিকেশন শিট।
- **`datasets` & `tokenizers`:** কাঁচামাল পরিবহনকারী দ্রুতগতির কনভেয়ার বেল্ট ও প্রিসিশন কাটিং মেশিন।
- **`safetensors`:** নিরাপদ, সিলগালা ও দ্রুত-খোলা যায় এমন স্টিল কনটেইনার (যেখানে কোনো গোপন বিস্ফোরক বা ক্ষতিকর কোড লুকানো অসম্ভব)।
- **`transformers`:** মূল ইঞ্জিন ও চেসিস ফ্রেমওয়ার্ক।
- **`bitsandbytes`:** ইঞ্জিনকে কম জায়গায় (4-bit) আঁটানোর কম্প্রেশন ইউনিট।
- **`peft`:** মূল ইঞ্জিন না কেটে তার ওপর লাগানো হালকা টার্বো-অ্যাডাপ্টার (`LoRA`)।
- **`trl`:** বিশেষায়িত রোবট অপারেটর যে SFT, DPO ও RLHF ট্রেনিং পরিচালনা করে।
- **`accelerate`:** বিদ্যুৎ ও পাওয়ার ডিস্ট্রিবিউশন সিস্টেম — আপনার কাছে ১টি GPU থাকুক বা ৮টি GPU-র ক্লাস্টার, একই কোড স্বয়ংক্রিয়ভাবে মানিয়ে চালায়!

---

### ইকোসিস্টেমের ১০টি মূল স্তম্ভের বিস্তারিত বিশ্লেষণ

#### ১. `transformers` (কোর মডেল ও ট্রেনিং ফাউন্ডেশন)
- **কাজ:** হাজার হাজার মডেল আর্কিটেকচারের (`Qwen2ForCausalLM`, `LlamaForCausalLM`, `Gemma2ForCausalLM`) অভিন্ন Python ইন্টারফেস (`AutoConfig`, `AutoTokenizer`, `AutoModelForCausalLM`), বেস `Trainer` ক্লাস, `TrainingArguments` এবং `model.generate()` ইনফারেন্স ইঞ্জিন সরবরাহ করে।
- **কেন জরুরি:** `Auto*` ক্লাস থাকার কারণে কেবল `MODEL_ID` বদলালেই একই কোড Qwen2.5 থেকে Llama বা Mistral-এ চলে যায়!

#### ২. `datasets` (Apache Arrow ভিত্তিক ডেটা ইঞ্জিন)
- **কাজ:** `JSONL`, `CSV`, `Parquet` বা Hub থেকে ডেটাসেট লোড, ফিল্টার (`.filter()`), ট্রান্সফর্ম (`.map()`) এবং স্প্লিট করা।
- **ভেতরে কী ঘটে:** সাধারণ Python লিস্ট বা `pandas` পুরো ডেটা RAM-এ লোড করে, কিন্তু Hugging Face `datasets` ব্যাকএন্ডে **Apache Arrow** ফরম্যাটে ডিস্কে **Memory-Mapped (`mmap`)** করে রাখে! ফলে `16 GB RAM`-এর ল্যাপটপেও আপনি `100 GB` ডেটাসেট ক্র্যাশ ছাড়াই ব্যবহার করতে পারেন — আর `streaming=True` দিলে ডিস্কে পুরো ডেটা ডাউনলোড না করেই অন-দ্য-ফ্লাই ট্রেনিং করা যায়।

#### ৩. `tokenizers` (Rust-ব্যাকড অতি-দ্রুত টোকেনাইজার)
- **কাজ:** Chapter 14-এ আমরা যে BPE/WordPiece/Unigram/SentencePiece শিখেছি, সেগুলোর অতি-দ্রুত **Rust** ইমপ্লিমেন্টেশন।
- **কেন আলাদা লাইব্রেরি:** খাঁটি Python-এ লক্ষ লক্ষ বাক্য টোকেনাইজ করতে ঘণ্টা লেগে যেত; Rust-ব্যাকড `use_fast=True` টোকেনাইজার মাল্টি-থ্রেডিংয়ে **১০× থেকে ১০০× বেশি দ্রুত** চলে এবং ডেটা প্রিপ্রসেসিংয়ে CPU বটলনেক দূর করে।

#### ৪. `peft` (Parameter-Efficient Fine-Tuning)
- **কাজ:** যেকোনো `transformers` মডেলে মাত্র কয়েক লাইন কোডে **LoRA, DoRA, IA3, Prefix/Prompt Tuning** যুক্ত করা (`get_peft_model()`), কেবল ছোট অ্যাডাপ্টার সেভ করা (`adapter_model.safetensors` + `adapter_config.json`), এবং ইনফারেন্সের আগে `merge_and_unload()` দিয়ে মূল ওয়েটে মার্জ করা।

#### ৫. `trl` (Transformer Reinforcement Learning)
- **কাজ:** `transformers`-এর সাধারণ `Trainer`-এর ওপর তৈরি পোস্ট-ট্রেইনিং স্পেশালিস্ট লাইব্রেরি।
- **মূল ট্রেনারসমূহ:**
  - `SFTTrainer` + `SFTConfig` (Supervised Fine-Tuning — Chat Template, Sequence Packing ও Completion-Only Loss বিল্ট-ইন!)
  - `DPOTrainer`, `ORPOTrainer`, `KTOTrainer` (Preference Alignment — Part VI-এ বিস্তারিত শিখব)
  - `PPOTrainer`, `GRPOTrainer`, `RewardTrainer` (RLHF ও Reasoning RL)
- **কেন `Trainer`-এর বদলে `SFTTrainer`:** সাধারণ `Trainer`-এ Chat Template অ্যাপ্লাই, প্যাকিং ও লস মাস্কিং সব হাতে লিখতে হয়; `trl` এগুলো প্রোডাকশন-টেস্টেড আকারে রেডিমেড দেয় (Chapter 17 ও 18-এ আমরা দুটোর পার্থক্য হাতে-কলমে দেখব)।

#### ৬. `accelerate` (হার্ডওয়্যার ও ডিস্ট্রিবিউটেড ট্রেনিং অ্যাবস্ট্রাকশন)
- **কাজ:** আপনার একই PyTorch ট্রেনিং কোডকে কোড পরিবর্তন ছাড়াই **Single GPU, Multi-GPU DDP, FSDP (Fully Sharded Data Parallel) এবং DeepSpeed ZeRO**-তে চালাতে দেয়। এছাড়া `device_map="auto"` দিয়ে বড় মডেলের লেয়ারগুলো একাধিক GPU (বা GPU + CPU)-তে স্বয়ংক্রিয়ভাবে বণ্টন করে।
- **CLI ব্যবহার:** `accelerate config` দিয়ে হার্ডওয়্যার প্রোফাইল সেট করে `accelerate launch train.py` চালালেই মাল্টি-GPU ট্রেনিং শুরু হয়।

#### ৭. `bitsandbytes` (লো-বিট কোয়ান্টাইজেশন ও ৮-বিট অপটিমাইজার)
- **কাজ:** Chapter 10-এ আমরা যে **4-bit NF4**, **Double Quantization**, **8-bit `LLM.int8()`** এবং **`paged_adamw_8bit`** অপটিমাইজার শিখেছি, সেগুলোর কাস্টম CUDA কার্নেল সরবরাহ করে। `transformers`-এর `BitsAndBytesConfig` ব্যাকএন্ডে সরাসরি `bitsandbytes` কল করে।

#### ৮. `safetensors` (নিরাপদ ও জিরো-কপি ওয়েট ফরম্যাট)
- **কেন তৈরি হলো:** আগে PyTorch ওয়েট সেভ হতো `pytorch_model.bin` (Python `pickle` ফরম্যাট)-এ। কিন্তু `pickle` ফাইল লোড করার সময় ভেতরে লুকানো **ক্ষতিকর Python কোড স্বয়ংক্রিয়ভাবে রান (Arbitrary Code Execution)** হয়ে যেতে পারে!
- **`safetensors`-এর ৩টি বিশাল সুবিধা:**
  1. **১০০% নিরাপদ:** এতে কেবল JSON হেডার + কাঁচা টেনসর বাইট থাকে — কোনো কোড এক্সিকিউট হওয়া অসম্ভব।
  2. **Zero-Copy Lazy Loading:** পুরো ফাইল CPU RAM-এ কপি না করেই সরাসরি নির্দিষ্ট টেনসর GPU-তে ম্যাপ করে লোড করে, ফলে মডেল লোডিং **২×–৫× দ্রুত** হয়।
  3. **Sharding সাপোর্ট:** বড় মডেলকে `~5 GB`-এর ছোট শার্ডে (`model-00001-of-00002.safetensors`) ও একটি ম্যাপ ফাইলে (`model.safetensors.index.json`) ভাগ করে রাখে।

#### ৯. Model Hub (`huggingface_hub`)
- **কাজ:** AI মডেল, ডেটাসেট ও ডেমোর (Spaces) জন্য **Git + Git-LFS ভিত্তিক "GitHub"**।
- **প্রোডাকশন বেস্ট প্র্যাকটিস:** প্রোডাকশন কোডে কখনোই কেবল `"Qwen/Qwen2.5-3B-Instruct"`-এর `main` ব্রাঞ্চের ওপর অন্ধ নির্ভর না করে গুরুত্বপূর্ণ রিলিজে নির্দিষ্ট **`revision="<commit_sha>"`** পিন করা উচিত, যাতে আপস্ট্রিমে কনফিগ বা টেমপ্লেট বদলে গেলেও আপনার ট্রেনিং ১০০% **Reproducible** থাকে।

#### ১০. Model Cards (`README.md`)
প্রতিটি ভালো মডেল রিপোজিটরির `README.md` ফাইলই হলো তার **Model Card**। কোনো মডেল ডাউনলোড বা ফাইন-টিউন করার আগে Model Card-এ এই ৫টি বিষয় অবশ্যই যাচাই করবেন:
1. **License:** কমার্শিয়াল ব্যবহারের অনুমতি আছে কিনা (`Apache-2.0` বনাম গবেষণা-ভিত্তিক বা কাস্টম লাইসেন্স)।
2. **Base বনাম Instruct:** আপনি কি Base মডেল নিচ্ছেন নাকি Instruct/Chat মডেল?
3. **Architecture ও Context Length:** `max_position_embeddings`, Chat Template ফরম্যাট, এবং বহুভাষিক (বাংলা) সাপোর্ট।
4. **Known Limitations ও Safety:** মডেলের সীমাবদ্ধতা ও রিকমেন্ডেড স্যাম্পলিং প্যারামিটার (যেমন `temperature`, `top_p`, `repetition_penalty`)।
5. **Recommended Library Versions:** অনেক নতুন আর্কিটেকচার (যেমন Qwen2.5, Gemma 2, Llama 3.2) পুরোনো `transformers` ভার্সনে লোড হয় না।

---

## 15.4 Architecture or Workflow

নিচের **Diagram 9: Hugging Face Training Workflow**-এ দেখুন কীভাবে ১০টি কম্পোনেন্ট একসাথে যুক্ত হয়ে একটি সম্পূর্ণ QLoRA ফাইন-টিউনিং পাইপলাইন গঠন করে:

```mermaid
flowchart TB
    subgraph HUB["1. Hugging Face Hub & Governance"]
        MC["Model Card Audit<br/>(License, Arch, Revision SHA)"]
        REPO["Model Hub Repo<br/>(Qwen2.5-3B-Instruct .safetensors)"]
        DREPO["Dataset Hub / Local JSONL<br/>(train.jsonl, val.jsonl)"]
        MC --> REPO
    end

    subgraph DATA["2. Data & Tokenization Layer"]
        DS["datasets Library<br/>(Apache Arrow mmap / Streaming)"]
        TOK["tokenizers (Rust Fast)<br/>(ChatML Template + Token IDs)"]
        DREPO --> DS --> TOK
    end

    subgraph MODEL["3. Model, Quantization & PEFT Layer"]
        ST["safetensors Loader<br/>(Zero-Copy Safe Weights)"]
        BNB["bitsandbytes<br/>(4-bit NF4 + Double Quant)"]
        TF["transformers<br/>(AutoModelForCausalLM)"]
        PEFT["peft<br/>(LoRA / DoRA Adapters)"]
        REPO --> ST --> TF
        BNB --> TF --> PEFT
    end

    subgraph TRAIN["4. Training & Hardware Execution Layer"]
        TRL["trl (SFTTrainer / DPOTrainer)<br/>(Packing, -100 Masking, Loss Loop)"]
        ACC["accelerate<br/>(Mixed Precision BF16/FP16, DDP / FSDP / ZeRO)"]
        TOK --> TRL
        PEFT --> TRL
        ACC --> TRL
    end

    TRL --> OUT["5. Saved Output Artifacts<br/>(adapter_model.safetensors + adapter_config.json)"]
    OUT -->|"push_to_hub() + New Model Card"| HUB
```

**ডায়াগ্রাম ব্যাখ্যা:**
ডায়াগ্রামটি বাম থেকে ডানে ও ওপর থেকে নিচে স্পষ্টভাবে প্রতিটি লাইব্রেরির সীমানা দেখায়। **স্তর ১ (Hub & Model Card)** থেকে যাচাইকৃত মডেল ও ডেটা আসে। **স্তর ২ (`datasets` + `tokenizers`)** Apache Arrow ও Rust-এর মাধ্যমে অতি দ্রুত টোকেনাইজড ব্যাচ তৈরি করে। **স্তর ৩ (`safetensors` + `bitsandbytes` + `transformers` + `peft`)** নিরাপদে ৪-বিট কোয়ান্টাইজড বেস মডেল লোড করে তার ওপর LoRA অ্যাডাপ্টার বসায়। **স্তর ৪ (`trl` + `accelerate`)** পুরো ট্রেনিং লুপ ও হার্ডওয়্যার ডিস্ট্রিবিউশন পরিচালনা করে এবং শেষে কেবল হালকা অ্যাডাপ্টার আর্টিফ্যাক্ট (`adapter_model.safetensors`) ডিস্কে বা Hub-এ সংরক্ষণ করে।

---

## 15.5 Quantitative Scaling & Efficiency Foundation

এই অধ্যায়ের ইকোসিস্টেম লাইব্রেরিগুলো কেন এতটা পার্থক্য গড়ে দেয়, তা নিচের তিনটি ব্যবহারিক মেমোরি ও স্কেলিং সমীকরণ দিয়ে বোঝা যায়:

### ১. Apache Arrow Memory-Mapping (`datasets`) বনাম In-Memory Loading
```text
সাধারণ Python/JSON লোড RAM ব্যবহার ≈ 3× থেকে 5× Raw File Size  (Python object overhead)
Apache Arrow mmap RAM ব্যবহার     ≈ কেবল Active Batch + OS Page Cache (প্রায় ধ্রুবক!)
```
অর্থাৎ একটি `10 GB` JSONL ডেটাসেট সাধারণ `json.load()`-এ `35–50 GB RAM` খেয়ে ক্র্যাশ করতে পারে, অথচ `datasets` সেটিকে Arrow-তে রূপান্তর করলে `2 GB`-এরও কম RAM-এ নির্বিঘ্নে ট্রেইন করা যায়।

### ২. Sharded `safetensors` লোডিং ও Peak RAM
```text
একটি M-বিলিয়ন মডেলের BF16 ওয়েট ফাইল সাইজ ≈ 2 × M GB
  -> Qwen2.5-3B-Instruct (3.09B) ≈ 6.18 GB (দুটি ~3.1 GB .safetensors শার্ডে বিভক্ত)
```
`safetensors` প্রতিটি শার্ড সরাসরি টার্গেট ডিভাইসে (`device_map="auto"`) জিরো-কপি ম্যাপ করে লোড করায় পুরোনো `torch.load()`-এর মতো `2×` ডুপ্লিকেট CPU RAM স্পাইক তৈরি হয় না।

### ৩. `accelerate` মাল্টি-GPU স্কেলিং: DDP বনাম FSDP
ধরুন আপনার কাছে `N` টি GPU আছে এবং একটি ট্রেনিং জবের মোট মডেল + অপটিমাইজার মেমোরি `M_total`:

```text
DDP  (Distributed Data Parallel): প্রতি GPU মেমোরি = M_total      (থ্রুপুট ≈ N×, মেমোরি কমে না)
FSDP / DeepSpeed ZeRO-3         : প্রতি GPU মেমোরি ≈ M_total / N  (মডেল, গ্র্যাডিয়েন্ট ও অপটিমাইজার N ভাগে ভাগ!)
```
অর্থাৎ মডেল যদি ১টি GPU-তে আঁটে, তবে **DDP** সবচেয়ে দ্রুত; আর মডেল যদি ১টি GPU-তে না আঁটে, তবে `accelerate`-এর **FSDP / ZeRO-3** কনফিগ চালু করে `N` টি GPU-র সম্মিলিত VRAM ব্যবহার করা হয়।

---

## 15.6 Practical Implementation

এবার আমরা একটি স্বয়ংসম্পূর্ণ ইকোসিস্টেম ইনস্পেকশন ও ভেরিফিকেশন স্ক্রিপ্ট (`nextgen-ft-lab/ch15_hf_ecosystem_inspector.py`) লিখব যা:
1. আপনার এনভায়রনমেন্টে থাকা সব Hugging Face লাইব্রেরির ভার্সন ও সামঞ্জস্যতা অডিট করবে।
2. `huggingface_hub` দিয়ে **`Qwen/Qwen2.5-3B-Instruct`**-এর আসল **Model Card** মেটাডাটা, লাইসেন্স, Commit SHA এবং `.safetensors` শার্ড ফাইলগুলোর তালিকা দেখবে (একটিও বড় মডেল ফাইল ডাউনলোড না করেই!)।
3. **`datasets`** (Apache Arrow) + Rust **`tokenizers`** (`is_fast=True`) পাইপলাইন চালিয়ে Chapter 12-এ তৈরি ডেটা (অথবা ফলব্যাক ডেটা) ম্যাপ করবে।
4. **`safetensors`** ব্যবহার করে একটি ডামি LoRA অ্যাডাপ্টার সেভ ও জিরো-কপি মেটাডেটা ইন্সপেক্ট করে দেখাবে।

প্রথমে প্রয়োজনীয় লাইব্রেরিগুলো ইনস্টল আছে কিনা নিশ্চিত করুন:

```bash
pip install "transformers>=4.45.0" "datasets>=3.0.0" "tokenizers>=0.20.0" \
            "peft>=0.13.0" "trl>=0.11.0" "accelerate>=1.0.0" \
            "safetensors>=0.4.5" "huggingface_hub>=0.25.0"
```

ফাইল তৈরি করুন: `nextgen-ft-lab/ch15_hf_ecosystem_inspector.py`

```python
"""
Chapter 15: Hugging Face Ecosystem Inspector & Compatibility Audit
Inspects: Installed versions, Hub Model Card & Safetensors shards (no 6GB download),
Apache Arrow `datasets` + Rust Fast `tokenizers` pipeline, and `safetensors` I/O.
"""

import importlib.metadata
from pathlib import Path

import torch
from datasets import Dataset, load_dataset
from huggingface_hub import HfApi, ModelCard
from safetensors import safe_open
from safetensors.torch import save_file
from transformers import AutoTokenizer

MODEL_ID = "Qwen/Qwen2.5-3B-Instruct"


def audit_installed_packages():
    print("=== 1. Installed Hugging Face & PyTorch Stack ===")
    packages = [
        "torch",
        "transformers",
        "datasets",
        "tokenizers",
        "peft",
        "trl",
        "accelerate",
        "bitsandbytes",
        "safetensors",
        "huggingface_hub",
    ]
    for pkg in packages:
        try:
            ver = importlib.metadata.version(pkg)
            print(f"  {pkg:<18}: {ver}")
        except importlib.metadata.PackageNotFoundError:
            print(f"  {pkg:<18}: NOT INSTALLED")
    print()


def audit_hub_and_model_card(model_id: str):
    print(f"=== 2. Hub & Model Card Audit: {model_id} ===")
    api = HfApi()
    info = api.model_info(model_id, files_metadata=True)

    # Extract safetensors shards & total weight size without downloading weights!
    st_files = [s for s in info.siblings if s.rfilename.endswith(".safetensors")]
    total_gb = sum((s.size or 0) for s in st_files) / (1024 ** 3)

    print(f"  Pinned Commit SHA : {info.sha}")
    print(f"  Gated Repo?       : {info.gated}")
    print(f"  Safetensors Shards: {len(st_files)} files ({total_gb:.2f} GB total)")
    for s in st_files:
        sz_gb = (s.size or 0) / (1024 ** 3)
        print(f"    - {s.rfilename} ({sz_gb:.2f} GB)")

    # Read Model Card YAML metadata (license, language, base_model, tags)
    card = ModelCard.load(model_id)
    meta = card.data.to_dict()
    print(f"  Model Card License: {meta.get('license', 'CHECK README MANUALLY')}")
    print(f"  Pipeline Tag      : {meta.get('pipeline_tag', 'N/A')}")
    print(f"  Base Model Field  : {meta.get('base_model', 'N/A')}\n")


def demo_arrow_datasets_and_fast_tokenizer(model_id: str):
    print("=== 3. Apache Arrow `datasets` + Rust Fast `tokenizers` ===")
    ch12_path = Path("nextgen-ft-lab/data_ch12/train.jsonl")
    if ch12_path.exists():
        ds = load_dataset("json", data_files=str(ch12_path), split="train")
        source_note = f"Loaded Chapter 12 JSONL ({ch12_path})"
    else:
        ds = Dataset.from_list(
            [
                {
                    "instruction": "Safetensors কেন নিরাপদ?",
                    "output": "Safetensors কেবল কাঁচা টেনসর বাইট ও JSON হেডার রাখে, কোনো pickle কোড চালায় না।",
                },
                {
                    "instruction": "Hugging Face Accelerate কী করে?",
                    "output": "Accelerate একই ট্রেনিং কোডকে Single GPU, DDP, FSDP এবং DeepSpeed-এ চালাতে দেয়।",
                },
            ]
        )
        source_note = "Created in-memory fallback Arrow Dataset"

    tokenizer = AutoTokenizer.from_pretrained(model_id, use_fast=True)
    print(f"  Data Source       : {source_note}")
    print(f"  Arrow Rows        : {len(ds)} | Columns: {ds.column_names}")
    print(f"  Rust Fast Tok?    : {tokenizer.is_fast} ({type(tokenizer).__name__})")

    def format_and_count(batch):
        texts = [
            f"{ins}\n{out}" for ins, out in zip(batch["instruction"], batch["output"])
        ]
        enc = tokenizer(texts, add_special_tokens=False)
        return {"token_count": [len(ids) for ids in enc["input_ids"]]}

    # Batched .map() runs Rust tokenizer in parallel across the Arrow table!
    ds_mapped = ds.map(format_and_count, batched=True)
    print(f"  Sample Token Cnts : {ds_mapped['token_count']}\n")


def demo_safetensors_io():
    print("=== 4. Safetensors Zero-Copy Save & Header Inspection ===")
    out_dir = Path("nextgen-ft-lab/artifacts_ch15")
    out_dir.mkdir(parents=True, exist_ok=True)
    st_path = out_dir / "demo_lora_adapter.safetensors"

    # Simulate a tiny LoRA A & B adapter pair in BF16
    tensors = {
        "base_model.layers.0.q_proj.lora_A.weight": torch.randn(16, 2048, dtype=torch.bfloat16),
        "base_model.layers.0.q_proj.lora_B.weight": torch.zeros(2048, 16, dtype=torch.bfloat16),
    }
    metadata = {"format": "pt", "base_model": MODEL_ID, "rank": "16"}
    save_file(tensors, str(st_path), metadata=metadata)

    # Read metadata & tensor shapes WITHOUT loading tensor bytes into RAM!
    with safe_open(str(st_path), framework="pt", device="cpu") as f:
        print(f"  Saved File        : {st_path} ({st_path.stat().st_size / 1024:.1f} KB)")
        print(f"  Header Metadata   : {f.metadata()}")
        for key in f.keys():
            sl = f.get_slice(key)
            print(f"    - {key} | shape={sl.get_shape()} | dtype={sl.get_dtype()}")


def main():
    audit_installed_packages()
    audit_hub_and_model_card(MODEL_ID)
    demo_arrow_datasets_and_fast_tokenizer(MODEL_ID)
    demo_safetensors_io()


if __name__ == "__main__":
    main()
```

---

## 15.7 Understanding the Code

1. **`api.model_info(..., files_metadata=True)`:** এটি `6 GB`-এর মডেল ডাউনলোড না করেই মাত্র একটি ছোট API কলেই বলে দেয় রিপোটি Gated কিনা, কয়টি `.safetensors` শার্ড আছে, মোট সাইজ কত GB এবং সর্বশেষ **Pinned Commit SHA** কী!
2. **`ds.map(..., batched=True)`:** `batched=True` দিলে `datasets` একবারে ১,০০০টি করে স্যাম্পল Rust Fast Tokenizer-এ পাঠায়, ফলে এক এক করে টোকেনাইজ করার চেয়ে ২০×–৫০× বেশি দ্রুত প্রিপ্রসেসিং হয়।
3. **`safe_open(...)` ও `f.get_slice(key)`:** `safetensors`-এর জাদুটা এখানেই দেখুন — `get_slice()` কেবল ফাইলের শুরুর ছোট JSON হেডার পড়ে টেনসরের `shape` ও `dtype` বলে দেয়, এক বাইটও ওয়েট RAM-এ লোড না করে!
4. **প্যাকেজ ভার্সন অডিট:** ফাইন-টিউনিং প্রোজেক্টে `transformers`, `peft`, `trl` এবং `accelerate`-এর ভার্সন অমিল হলে অদ্ভুত API এরর আসে; তাই যেকোনো নতুন Colab বা সার্ভার এনভায়রনমেন্টে প্রথমে এই অডিট রান করা পেশাদার অভ্যাস।

---

## 15.8 Think First

নিচের প্রশ্নগুলো উত্তর দেখার আগে নিজে ভেবে নিন:

1. **কেন কোনো অচেনা Hugging Face রিপোজিটরি থেকে `.bin` (`pickle`) ফাইল লোড করা নিরাপত্তার জন্য ঝুঁকিপূর্ণ, অথচ `.safetensors` ফাইল লোড করা নিরাপদ?**
2. **আপনি `trl`-এর `SFTTrainer` ব্যবহার করে ফাইন-টিউন করছেন। আপনার কি আলাদা করে `peft` বা `accelerate` ইনস্টল থাকতে হবে? এদের সম্পর্ক কী?**
3. **প্রোডাকশন ট্রেনিং পাইপলাইনে `from_pretrained("Qwen/Qwen2.5-3B-Instruct")` লেখার চেয়ে `from_pretrained("Qwen/Qwen2.5-3B-Instruct", revision="<commit_sha>")` লেখা কেন বেশি নির্ভরযোগ্য?**

<details>
<summary>সমাধান দেখুন</summary>

1. **Arbitrary Code Execution ঝুঁকি:** PyTorch-এর `.bin` ফাইল Python-এর `pickle` মডিউল দিয়ে ডিসিরিয়ালাইজ হয়, যা লোডের সময় `__reduce__` হুক ব্যবহার করে যেকোনো ক্ষতিকর সিস্টেম কমান্ড চালিয়ে দিতে পারে! কিন্তু `safetensors` কেবল একটি সরল JSON হেডার এবং কাঁচা বাইনারি টেনসর ডেটা পড়ে — এতে কোনো কোড এক্সিকিউট করার পথই নেই।
2. **হ্যাঁ, এরা লেয়ার্ড (Modular) ইকোসিস্টেম:** `trl`-এর `SFTTrainer` ভেতরে ভেতরে `transformers.Trainer` ইনহেরিট করে, LoRA অ্যাপ্লাই করার জন্য `peft` ডাকে, ৪-বিট লোডের জন্য `bitsandbytes` ব্যবহার করে এবং GPU ডিস্ট্রিবিউশনের জন্য `accelerate` চালায়! অর্থাৎ `trl` অন্য লাইব্রেরিগুলোকে প্রতিস্থাপন করে না, বরং তাদের একত্র করে সহজ ইন্টারফেস দেয়।
3. **Reproducibility:** Hub রিপোজিটরি আসলে Git রেপো; মডেল নির্মাতারা পরে `tokenizer_config.json` (যেমন Chat Template) বা ওয়েট আপডেট করতে পারেন। `revision="<commit_sha>"` পিন করলে ৬ মাস পরেও ঠিক সেই একই ওয়েট ও টেমপ্লেট ডাউনলোড হবে।

</details>

---

## 15.9 Test and Verify

স্ক্রিপ্টটি রান করুন (ইন্টারনেট সংযোগসহ, CPU-তেই কয়েক সেকেন্ডে সম্পন্ন হবে):

```bash
python nextgen-ft-lab/ch15_hf_ecosystem_inspector.py
```

**Expected Output (আনুমানিক আউটপুট):**

```text
=== 1. Installed Hugging Face & PyTorch Stack ===
  torch             : 2.5.x
  transformers      : 4.46.x
  datasets          : 3.x.x
  tokenizers        : 0.20.x
  peft              : 0.13.x
  trl               : 0.12.x
  accelerate        : 1.x.x
  bitsandbytes      : 0.44.x (or NOT INSTALLED on CPU-only Mac/Win)
  safetensors       : 0.4.x
  huggingface_hub   : 0.26.x

=== 2. Hub & Model Card Audit: Qwen/Qwen2.5-3B-Instruct ===
  Pinned Commit SHA : aa8e72537993ba99e69dfaafa59ed015b17504d1
  Gated Repo?       : False
  Safetensors Shards: 2 files (5.75 GB total)
    - model-00001-of-00002.safetensors (3.70 GB)
    - model-00002-of-00002.safetensors (2.05 GB)
  Model Card License: other (Qwen Research License -> Check README!)
  Pipeline Tag      : text-generation
  Base Model Field  : Qwen/Qwen2.5-3B

=== 3. Apache Arrow `datasets` + Rust Fast `tokenizers` ===
  Data Source       : Loaded Chapter 12 JSONL (nextgen-ft-lab/data_ch12/train.jsonl)
  Arrow Rows        : 4 | Columns: ['id', 'source_doc_id', 'category', 'license', 'instruction', 'output']
  Rust Fast Tok?    : True (Qwen2TokenizerFast)
  Sample Token Cnts : [68, 72, 61, 69]

=== 4. Safetensors Zero-Copy Save & Header Inspection ===
  Saved File        : nextgen-ft-lab/artifacts_ch15/demo_lora_adapter.safetensors (128.2 KB)
  Header Metadata   : {'base_model': 'Qwen/Qwen2.5-3B-Instruct', 'format': 'pt', 'rank': '16'}
    - base_model.layers.0.q_proj.lora_A.weight | shape=[16, 2048] | dtype=BF16
    - base_model.layers.0.q_proj.lora_B.weight | shape=[2048, 16] | dtype=BF16
```

::: warning লক্ষ্য করুন Model Card অডিটের দারুণ বাস্তব উদাহরণ!
উপরের আউটপুটে `Qwen/Qwen2.5-3B-Instruct`-এর লাইসেন্স ফিল্ডে দেখাচ্ছে **`other` (Qwen Research License)**, অথচ `Qwen/Qwen2.5-7B-Instruct` এবং `Qwen/Qwen2.5-1.5B-Instruct`-এর লাইসেন্স হলো **`Apache-2.0`**! এই এক মিনিটের Model Card অডিটই আপনাকে প্রোডাকশন কমার্শিয়াল প্রোজেক্টে আইনি ঝামেলা থেকে বাঁচিয়ে দেবে — ঠিক এই কারণেই Chapter 16-এ আমরা লাইসেন্স ও মডেল সিলেকশন বিস্তারিত পড়ব!
:::

---

## 15.10 Common Mistakes and Troubleshooting

| সাধারণ ভুল / সমস্যা | কেন ঘটে | সমাধান |
|---|---|---|
| **`ImportError` বা `TypeError` (`SFTConfig` / `TrainingArguments` আর্গুমেন্ট অমিল)** | `trl`, `transformers` ও `peft`-এর ভার্সন পরস্পরের সাথে অসামঞ্জস্যপূর্ণ | ভার্চুয়াল এনভায়রনমেন্টে একসাথে সামঞ্জস্যপূর্ণ পিন করা ভার্সন (`requirements.txt`) ইনস্টল করুন। |
| **`trust_remote_code=True` অন্ধভাবে ব্যবহার করা** | অচেনা Hub রেপোর কাস্টম Python ফাইল আপনার মেশিনে রান হয়ে যায় | কেবল বিশ্বস্ত অফিসিয়াল অর্গানাইজেশনের কোড রিভিউ করেই ব্যবহার করুন; আধুনিক `transformers`-এ Qwen2.5/Llama3/Gemma2-এর জন্য `trust_remote_code=True` আর লাগেই না! |
| **ডিস্ক স্পেস ফুল (`~/.cache/huggingface` ভরে যাওয়া)** | একাধিক বড় মডেল ডাউনলোড হয়ে ডিফল্ট ক্যাশ ড্রাইভ ভরে ফেলা | এনভায়রনমেন্ট ভেরিয়েবল `HF_HOME=/path/to/large_disk` সেট করুন এবং `huggingface-cli delete-cache` দিয়ে পুরোনো ক্যাশ পরিষ্কার করুন। |
| **ধীরগতির মডেল ডাউনলোড** | ডিফল্ট Python HTTP ক্লায়েন্ট একক কানেকশনে বড় শার্ড টানে | `pip install hf_transfer` এবং `HF_HUB_ENABLE_HF_TRANSFER=1` (অথবা নতুন `hf_xet` ব্যাকএন্ড) চালু করলে ডাউনলোড গতি ৩×–১০× বাড়ে। |

---

## 15.11 Experiment

`ch15_hf_ecosystem_inspector.py` স্ক্রিপ্টের `MODEL_ID` পরিবর্তন করে নিচের দুটি মডেলের ওপর চালিয়ে Model Card ও `.safetensors` শার্ড তুলনা করুন:
1. `MODEL_ID = "Qwen/Qwen2.5-7B-Instruct"` — দেখুন এর লাইসেন্স (`apache-2.0`), শার্ড সংখ্যা (`4 files`) এবং মোট GB কত!
2. `MODEL_ID = "Qwen/Qwen2.5-1.5B-Instruct"` — দেখুন এটি মাত্র `1` টি `.safetensors` ফাইলে (`~2.88 GB`) `apache-2.0` লাইসেন্সে পাওয়া যায়।

একটিও ওয়েট ডাউনলোড না করেই মাত্র ৫ সেকেন্ডে আপনি প্রোজেক্টের জন্য লাইসেন্স ও স্টোরেজ যাচাই করে ফেলতে পারলেন!

---

## 15.12 Checkpoint

- [ ] `transformers`, `datasets`, `tokenizers`, `peft`, `trl`, `accelerate`, `bitsandbytes` এবং `safetensors` — প্রতিটির মূল কাজ এক বাক্যে বলতে পারবেন?
- [ ] কেন `datasets` লাইব্রেরি Apache Arrow Memory-Mapping ব্যবহার করে?
- [ ] কেন `.bin` (`pickle`)-এর বদলে `.safetensors` আধুনিক স্ট্যান্ডার্ড?
- [ ] মডেল ডাউনলোড করার আগে Model Card-এ কোন ৫টি বিষয় যাচাই করা উচিত?
- [ ] `accelerate`-এ কখন DDP এবং কখন FSDP / DeepSpeed ZeRO ব্যবহার করা হয়?

---

## 15.13 Chapter Summary

- **মডুলার ইকোসিস্টেম:** Hugging Face কোনো একটি মনোলিথিক লাইব্রেরি নয়, বরং ১০টি বিশেষায়িত ও পরস্পর-সমন্বিত টুলের স্ট্যাক।
- **ডেটা ও টোকেনাইজেশন:** `datasets` (Apache Arrow mmap/streaming) ও `tokenizers` (Rust Fast) বিশাল ডেটাসেটকে ন্যূনতম RAM ও সর্বোচ্চ গতিতে প্রস্তুত করে।
- **নিরাপদ ও হালকা মডেলিং:** `safetensors` জিরো-কপি নিরাপদ লোডিং দেয়, `bitsandbytes` ৪-বিট কোয়ান্টাইজেশন করে, এবং `peft` কেবল ছোট অ্যাডাপ্টার ট্রেইন করে।
- **পোস্ট-ট্রেইনিং ও স্কেলিং:** `trl` (`SFTTrainer`/`DPOTrainer`) পোস্ট-ট্রেইনিং সহজ করে এবং `accelerate` একই কোড ১ থেকে বহু GPU-তে স্কেল করে।
- **গভর্ন্যান্স:** Model Hub-এ `revision` পিন করা এবং ট্রেনিংয়ের আগে Model Card-এর লাইসেন্স ও স্পেক অডিট করা প্রোডাকশন শৃঙ্খলার অংশ।

**পরবর্তী ধাপ:** ইকোসিস্টেম এখন পরিষ্কার! এবার **Chapter 16: Environment and Model Selection**-এ আমরা শিখব বাস্তব হার্ডওয়্যার (GPU/VRAM, CUDA, PyTorch, Colab/RunPod/লোকাল এনভায়রনমেন্ট), Hugging Face Authentication (Gated মডেল অ্যাক্সেস), এবং বর্তমান ওপেন-ওয়েট মডেল ফ্যামিলি (**Qwen2.5, Llama 3.x, Gemma 2/3, Mistral**)-এর মধ্যে থেকে আপনার হার্ডওয়্যার, লাইসেন্স এবং **বাংলা টাস্কের জন্য সেরা বেস মডেল** কীভাবে নির্বাচন করবেন।

---

## 15.14 Additional Resources

- **Hugging Face Transformers Docs:** [Official Transformers Documentation](https://huggingface.co/docs/transformers/)
- **Datasets & Apache Arrow Architecture:** [Hugging Face Datasets About Arrow](https://huggingface.co/docs/datasets/about_arrow)
- **Safetensors Security & Design:** [Safetensors Official Docs](https://huggingface.co/docs/safetensors/)
- **PEFT, TRL & Accelerate Official Guides:** [PEFT](https://huggingface.co/docs/peft/), [TRL](https://huggingface.co/docs/trl/), [Accelerate](https://huggingface.co/docs/accelerate/)
- **Model Cards & Hub Documentation:** [Hugging Face Hub Model Cards Guide](https://huggingface.co/docs/hub/model-cards)
