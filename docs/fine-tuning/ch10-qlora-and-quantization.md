---
title: "Chapter 10: QLoRA and Quantization"
description: "Quantization এবং QLoRA এর সম্পূর্ণ বাংলা ডিপ-ডাইভ: FP32/FP16/BF16/INT8/INT4, Quantization vs Fine-Tuning, BitsAndBytes, 4-bit NormalFloat (NF4), Double Quantization, Paged Optimizers, QLoRA Architecture, GPU VRAM Estimation এবং প্র্যাকটিক্যাল কোড।"
head:
  - - meta
    - name: keywords
      content: qlora quantization bangla, nf4 normalfloat double quantization, paged optimizers bitsandbytes, fp16 bf16 int8 int4 llm, qlora vram calculator, llm fine-tuning chapter 10
---

# Chapter 10: QLoRA and Quantization

## 10.1 Introduction

Chapter 9-এ **LoRA** ব্যবহার করে আমরা Optimizer ও Gradient মেমোরি `~99%` কমিয়ে ফেলেছিলাম। কিন্তু একটি বড় বাধা তখনো রয়ে গেছে: মূল Frozen Base Model (`W₀`) নিজেই `BF16`/`FP16` ফরম্যাটে প্রতি বিলিয়ন প্যারামিটারে `2 GB VRAM` দখল করে। অর্থাৎ একটি `7B` মডেলের বেস ওয়েটই নেয় `~15 GB`, আর একটি `14B` বা `70B` মডেল তো `16 GB` ফ্রি Google Colab T4 বা `24 GB RTX 4090` GPU-তে লোডই করা যাবে না!

২০২৩ সালে University of Washington-এর Tim Dettmers ও তাঁর দল **QLoRA (Quantized LoRA)** প্রকাশ করে এই শেষ মেমোরি দেয়ালটিও ভেঙে দেন। তাঁরা দেখান যে **4-bit NormalFloat (NF4)**, **Double Quantization** এবং **Paged Optimizers** একত্র করে একটি বিশাল `65B` মডেলকেও মাত্র একটি `48 GB` GPU-তে — আর `7B`/`8B` মডেলকে একটি `16 GB` ফ্রি Colab T4 GPU-তে — প্রায় ১৬-বিট ফাইন-টিউনিংয়ের সমমানের দক্ষতায় ট্রেইন করা সম্ভব! এই অধ্যায়ে আমরা Quantization ও QLoRA-র প্রতিটি কারিগরি স্তর বিস্তারিত শিখব।

---

## 10.2 Learning Objectives

এই অধ্যায় শেষে আপনি পারবেন:

- **Explain** Quantization কী এবং `FP32`, `FP16`, `BF16`, `INT8` ও `INT4` ডেটা টাইপগুলোর বিট-লেআউট ও ট্রেড-অফ।
- **Distinguish** Quantization (কম্প্রেশন কৌশল) এবং Fine-Tuning (শেখার কৌশল) এর মৌলিক পার্থক্য।
- **Explain** QLoRA-র তিনটি মূল উদ্ভাবন: **4-bit NormalFloat (NF4)**, **Double Quantization** এবং **Paged Optimizers**।
- **Trace** QLoRA ফরওয়ার্ড ও ব্যাকওয়ার্ড পাসে কীভাবে **Storage Dtype (`NF4`)** এবং **Compute Dtype (`BF16`/`FP16`)** একসাথে কাজ করে।
- **Estimate** `3B`, `7B`, এবং `14B` মডেলের জন্য Full FT বনাম LoRA বনাম QLoRA-র GPU VRAM চাহিদা।
- **Implement** PyTorch-এ Absmax Quantization এবং Hugging Face `BitsAndBytesConfig` দিয়ে প্রোডাকশন-রেডি QLoRA লোডিং পাইপলাইন।

---

## 10.3 Understanding the Concept

### Quantization কী?

**Quantization** হলো নিউরাল নেটওয়ার্কের উচ্চ-প্রিসিশন ফ্লোটিং-পয়েন্ট ওয়েটগুলোকে (যেমন ৩২-বিট বা ১৬-বিট দশমিক সংখ্যা) কম বিটের পূর্ণসংখ্যা বা সংকুচিত ফরম্যাটে (যেমন ৮-বিট বা ৪-বিট) রূপান্তর করার কৌশল, যাতে মডেলের মেমোরি ও ব্যান্ডউইথ চাহিদা নাটকীয়ভাবে কমে যায়।

### বাস্তব জীবনের উপমা (Real-World Analogy)

ধরুন আপনার কাছে একটি বিশাল `50 MB` আনকম্প্রেসড RAW ছবি আছে (`FP32`)। আপনি সেটি হোয়াটসঅ্যাপে পাঠাতে বা মোবাইলের মেমোরি বাঁচাতে একটি উচ্চমানের `4 MB` JPEG/WebP (`INT4 / NF4`) ছবিতে রূপান্তর করলেন। ফাইলটির সাইজ `8×` কমে গেল, অথচ মানুষের চোখে ছবির মূল বিষয়বস্তু ও সৌন্দর্য প্রায় একই রয়ে গেল!

### Quantization বনাম Fine-Tuning (কখনোই গুলিয়ে ফেলবেন না!)

| বিষয় | Quantization | Fine-Tuning |
|---|---|---|
| **মূল কাজ** | ওয়েটগুলোর বিট-সংখ্যা কমিয়ে মেমোরি ও স্টোরেজ সংকুচিত করা (Compression) | নতুন ডেটায় ওয়েট/অ্যাডাপ্টার আপডেট করে নতুন দক্ষতা বা আচরণ শেখানো (Adaptation) |
| **কোনো নতুন দক্ষতা শেখায়?** | **না** (শুধু বিদ্যমান মডেলকে ছোট করে) | **হ্যাঁ** (টাস্ক, ফরম্যাট, ডোমেইন বা স্টাইল শেখায়) |
| **QLoRA কী করে?** | মূল Frozen বেস মডেলকে **4-bit NF4** এ কোয়ান্টাইজ করে রাখে | সেই কোয়ান্টাইজড বেস মডেলের ওপর **BF16/FP16 LoRA অ্যাডাপ্টার** ফাইন-টিউন করে! |

---

### ডেটা টাইপ তুলনা: `FP32` বনাম `FP16` বনাম `BF16` বনাম `INT8` বনাম `INT4`

| ডেটা টাইপ | বিট সংখ্যা | বাইট / প্যারামিটার | বিট বিন্যাস (Sign / Exp / Mantissa) | `7B` মডেলের ওয়েট সাইজ | ব্যবহার ও বিশেষত্ব |
|---|---|---|---|---|---|
| **`FP32`** | 32-bit | `4.0 B` | 1 / 8 / 23 | `~28.0 GB` | সর্বোচ্চ প্রিসিশন; Optimizer States ও Master Weights এ ব্যবহৃত |
| **`FP16`** | 16-bit | `2.0 B` | 1 / 5 / 10 | `~14.0 GB` | দ্রুত, তবে রেঞ্জ ছোট (`max 65,504`) -> Overflow/`NaN` এড়াতে GradScaler লাগে; T4 GPU-তে ব্যবহৃত |
| **`BF16`** | 16-bit | `2.0 B` | 1 / 8 / 7 | `~14.0 GB` | **LLM ট্রেনিংয়ের সেরা পছন্দ!** `FP32` এর সমান বিশাল রেঞ্জ (8 exponent bits), তাই Overflow হয় না; Ampere+ GPU (RTX 30xx/40xx, A100, H100, L4) লাগে |
| **`INT8`** | 8-bit | `1.0 B` | 256 discrete levels | `~7.0 GB` | ২× কম মেমোরি; `LLM.int8()` ইনফারেন্স ও 8-bit AdamW অপটিমাইজারে ব্যবহৃত |
| **`INT4 / NF4`** | 4-bit | `0.5 B` | 16 discrete levels | `~3.5 GB` | **৮× কম মেমোরি (`FP32` এর তুলনায়)**; QLoRA-র মূল ভিত্তি! |

::: tip `BF16` বনাম `FP16` কোনটা বাছবেন?
আপনার GPU যদি **RTX 3090/4090, L4, A100 বা H100** (CUDA Compute Capability `>= 8.0`) হয়, তবে সর্বদা **`BF16`** ব্যবহার করুন। আর যদি ফ্রি **Google Colab T4** (Compute Capability `7.5`) হয়, তবে T4 নেটিভ `BF16` সাপোর্ট করে না, তাই সেখানে **`FP16`** ব্যবহার করতে হবে।
:::

---

### QLoRA-র ৩টি যুগান্তকারী উদ্ভাবন (Dettmers et al., 2023)

কেন শুধু সাধারণ `INT4` দিয়ে কোয়ান্টাইজ না করে QLoRA বিশেষ প্রযুক্তি তৈরি করল? এর পেছনে আছে তিনটি চতুর উদ্ভাবন:

#### ১. 4-bit NormalFloat (`NF4`)
সাধারণ `INT4` ১৬টি সংখ্যাকে সমান দূরত্বে (`-8, -7, ..., +7`) ভাগ করে (**Uniform Quantization**)। কিন্তু একটি প্রি-ট্রেইন্ড LLM এর ওয়েটগুলো সমানভাবে ছড়ানো থাকে না; এগুলো প্রায় সম্পূর্ণভাবে **Zero-Centered Normal (Gaussian) Distribution `N(0, σ²)`** মেনে চলে (অর্থাৎ বেশিরভাগ ওয়েট `0`-এর কাছাকাছি ঘন হয়ে থাকে, আর দুই প্রান্তে খুব কম ওয়েট থাকে)।

- সাধারণ `INT4` প্রান্তের ফাঁকা জায়গায় অনেকগুলো বিন নষ্ট করে এবং মাঝের ঘন জায়গায় প্রিসিশন হারায়।
- **NF4 (NormalFloat 4-bit)** স্ট্যান্ডার্ড নরমাল ডিস্ট্রিবিউশনের কোয়ান্টাইল (Quantiles) অনুযায়ী ১৬টি মান এমনভাবে বসায় যেন **প্রতিটি বিনে সমান সংখ্যক ওয়েট পড়ে**। ফলে এটি নরমালি ডিস্ট্রিবিউটেড ওয়েটের জন্য তথ্য-তাত্ত্বিকভাবে সর্বোত্তম (Information-Theoretically Optimal) ৪-বিট ডেটা টাইপ!

#### ২. Double Quantization (`bnb_4bit_use_double_quant=True`)
৪-বিট কোয়ান্টাইজেশনে নির্ভুলতা ধরে রাখতে ওয়েটগুলোকে `64` টি করে ছোট ব্লকে ভাগ করা হয়, এবং প্রতিটি ব্লকের জন্য একটি `32-bit FP32` স্কেলিং ফ্যাক্টর (**Quantization Constant**, `c₁`) রাখতে হয়। প্রতি ৬৪টি প্যারামিটারে ৩২ বিট মানে প্রতিটি প্যারামিটারে অতিরিক্ত `32 / 64 = 0.5 bits` খরচ!

**Double Quantization** এই `FP32` স্কেলিং কনস্ট্যান্ট `c₁`-গুলোকেও দ্বিতীয়বার `8-bit FP8`-এ কোয়ান্টাইজ করে (`256` ব্লকের গ্রুপে)। এতে অতিরিক্ত খরচ `0.5 bits` থেকে কমে মাত্র **`0.127 bits/param`** হয়ে যায় — অর্থাৎ প্রতি প্যারামিটারে `~0.37 bits` সাশ্রয় (একটি `65B` মডেলে প্রায় `~3 GB` এবং `7B` মডেলে `~0.35 GB` অতিরিক্ত VRAM সাশ্রয়)!

#### ৩. Paged Optimizers (`paged_adamw_8bit` / `paged_adamw_32bit`)
ট্রেনিংয়ের সময় হঠাৎ কোনো দীর্ঘ সিকোয়েন্সের (যেমন `2,048` টোকেন) ব্যাচ এলে Activation মেমোরি মুহূর্তের জন্য বেড়ে গিয়ে GPU OOM ক্র্যাশ হতে পারে। **Paged Optimizers** NVIDIA-র Unified Memory ফিচার ব্যবহার করে স্বয়ংক্রিয়ভাবে Optimizer State-গুলোর কিছু অংশ সাময়িকভাবে **GPU VRAM থেকে CPU RAM-এ সরিয়ে (Page Out)** রাখে, এবং Optimizer Step এর সময় আবার GPU-তে ফিরিয়ে আনে! এতে মেমোরি স্পাইকের কারণে ট্রেনিং ক্র্যাশ হওয়া বন্ধ হয়।

---

### QLoRA কীভাবে কাজ করে? (Storage Dtype বনাম Compute Dtype)

QLoRA-র সবচেয়ে গুরুত্বপূর্ণ অভ্যন্তরীণ নীতিটি মনে রাখুন:
- **Storage Data Type (`NF4`):** বেস মডেলের `W₀` মেমোরিতে ৪-বিট `NF4` হিসেবে সংরক্ষিত থাকে (`~0.5 bytes/param`)।
- **Compute Data Type (`BF16` বা `FP16`):** যেকোনো লেয়ারে ম্যাট্রিক্স গুণ করার ঠিক আগমুহূর্তে সেই একটি লেয়ারের `W₀` কে তাৎক্ষণিকভাবে (**On-the-fly**) `NF4` থেকে `BF16`/`FP16`-এ **Dequantize** করা হয়, গুণ সম্পন্ন হয়, এবং সাথে সাথেই `BF16` কপিটি মেমোরি থেকে মুছে ফেলা হয়!
- **LoRA Adapters (`A` ও `B`):** এগুলো সর্বদা `BF16`/`FP16` (বা `FP32`) প্রিসিশনে থাকে এবং কেবল এগুলোর ওপরেই গ্র্যাডিয়েন্ট আপডেট হয়।

---

### Limitations ও Trade-offs (QLoRA এর সীমাবদ্ধতা)

- **ট্রেনিং স্পিড ধীর:** প্রতিটি ফরওয়ার্ড ও ব্যাকওয়ার্ড পাসে লেয়ার-বাই-লেয়ার `NF4 -> BF16` ডিকোয়ান্টাইজ করতে হওয়ায় QLoRA সাধারণ `BF16` LoRA এর তুলনায় প্রতি স্টেপে প্রায় **২৫%–৩৫% ধীর** হতে পারে। (আপনার GPU-তে পর্যাপ্ত VRAM থাকলে, যেমন `24 GB` GPU তে `3B` মডেল, তবে `BF16` LoRA দ্রুততর!)
- **মার্জিং সতর্কতা:** সরাসরি `4-bit` কোয়ান্টাইজড বেস মডেলে LoRA মার্জ করলে ডিকোয়ান্টাইজ-রিকোয়ান্টাইজ এররের কারণে কোয়ালিটি কমে যেতে পারে। তাই প্রোডাকশনে মার্জ করার সময় মূল `BF16/FP16` বেস মডেল লোড করে তাতে LoRA অ্যাডাপ্টার মার্জ করা উচিত (Chapter 27-এ কোডসহ দেখব)।
- **হার্ডওয়্যার নির্ভরতা:** `bitsandbytes` ৪-বিট NF4 কার্নেল মূলত NVIDIA CUDA GPU-র জন্য অপ্টিমাইজড।

---

## 10.4 Architecture or Workflow

### Diagram 6: QLoRA Architecture (NF4 + Double Quant + Paged Optimizer)

```mermaid
flowchart TD
    X["Input Activation x (BF16 / FP16)"] --> DEQUANT
    X --> LORA_A

    subgraph QuantBase["Frozen 4-bit Quantized Base Branch (0.5 Bytes/Param)"]
        NF4["Frozen Base Weight W₀<br/>Stored in 4-bit NormalFloat (NF4)"] --> DEQUANT["On-the-fly Dequantize<br/>NF4 -> BF16/FP16 (Layer-by-Layer)"]
        DQ["Double-Quantized Scales<br/>c₁ (FP8) + c₂ (FP32)"] --> DEQUANT
        DEQUANT --> MATMUL["Base MatMul: W₀_bf16 · x"]
    end

    subgraph TrainLoRA["Trainable LoRA Branch (BF16 / FP16)"]
        LORA_A["Matrix A (r × k)"] --> LORA_B["Matrix B (d × r)"]
        LORA_B --> SCALE["× (α / r)"]
    end

    MATMUL --> ADD(("+ Elementwise Add"))
    SCALE --> ADD
    ADD --> OUT["Layer Output h (BF16 / FP16)"]

    OUT -.->|"Backprop Gradients Flow ONLY to A & B<br/>(W₀ stays Frozen in 4-bit)"| POPT["Paged AdamW Optimizer<br/>Auto-Pages to CPU RAM on Memory Spikes"]
    POPT -.->|"Update A & B Only"| TrainLoRA
```

**ডায়াগ্রাম ৬ ব্যাখ্যা:** QLoRA আর্কিটেকচারে মূল প্রি-ট্রেইন্ড ওয়েট `W₀` ৪-বিট `NF4` এবং Double-Quantized স্কেলসহ GPU VRAM-এ অত্যন্ত অল্প জায়গায় বসে থাকে। কম্পিউটেশনের মুহূর্তে কেবল সক্রিয় লেয়ারটি `BF16`/`FP16`-এ ডিকোয়ান্টাইজ হয়ে ইনপুট `x` এর সাথে গুণ হয়, এবং সমান্তরাল `BF16` LoRA শাখার আউটপুটের সাথে যোগ হয়। ব্যাকপ্রোপাগেশনে `W₀` কখনোই আপডেট হয় না; কেবল LoRA-র `A` ও `B` ম্যাট্রিক্স Paged AdamW অপটিমাইজারের মাধ্যমে আপডেট হয়।

---

## 10.5 Mathematical Foundation

### ১. Absmax Quantization ও Dequantization (নিউমেরিক্যাল উদাহরণ)

একটি ফ্লোটিং-পয়েন্ট ওয়েট ভেক্টর `w` কে `b`-বিট সাইনড পূর্ণসংখ্যায় (যেমন `INT8`: রেঞ্জ `[-127, +127]`) কোয়ান্টাইজ করার সূত্র:

```text
Scale Factor (c)    = max(|w|) / 127
Quantized (w_int8)  = round(w / c)
Dequantized (w_hat) = w_int8 × c
```

**ছোট উদাহরণ:** ধরুন ৪টি ওয়েট হলো `w = [-0.50, 0.12, 0.80, -0.05]`:
1. `max(|w|) = 0.80` -> `c = 0.80 / 127 ≈ 0.006299`
2. কোয়ান্টাইজ করলে:
   - `-0.50 / 0.006299 = -79.37 -> -79`
   - ` 0.12 / 0.006299 = +19.05 -> +19`
   - ` 0.80 / 0.006299 = +127.0 -> +127`
   - `-0.05 / 0.006299 =  -7.94 -> -8`
3. ডিকোয়ান্টাইজ (`w_int8 × c`): `[-0.4976, 0.1197, 0.8000, -0.0504]`
4. সর্বোচ্চ এরর মাত্র **`0.0024`**, অথচ মেমোরি কমে গেছে **৪ গুণ** (`FP32` -> `INT8`)!

### ২. QLoRA ফরওয়ার্ড পাস সমীকরণ
একটি একক লেয়ারে QLoRA-র গাণিতিক রূপ:

```text
Y_BF16 = X_BF16 · DoubleDequant(c₁_FP8, c₂_FP32, W₀_NF4)ᵀ
         + (α / r) · X_BF16 · A_BF16ᵀ · B_BF16ᵀ
```

### ৩. GPU Static VRAM তুলনা: Full FT vs LoRA vs QLoRA

*(ধরে নেওয়া হয়েছে `1%` LoRA trainable parameters; Activation ও KV-cache এর জন্য অতিরিক্ত `2–5 GB` হেডরুম ধরতে হবে)*

| মডেল সাইজ | Full FT (`BF16 + FP32 AdamW`) | LoRA (`BF16 Base + 1% Adapter`) | QLoRA (`4-bit NF4 + Double Quant + 1% Adapter`) | ন্যূনতম GPU (QLoRA) |
|---|---|---|---|---|
| **`Qwen2.5-3B` (3.09B)** | `~46.0 GB` | `~6.2 GB` | **`~2.1 GB`** | **8 GB GPU / Colab T4 (16 GB)** |
| **`Qwen2.5-7B` (7.62B)** | `~113.5 GB` | `~15.3 GB` | **`~5.1 GB`** | **12–16 GB GPU (Colab T4)** |
| **`Qwen2.5-14B` (14.7B)** | `~219.0 GB` | `~29.6 GB` | **`~9.7 GB`** | **16–24 GB GPU (T4 / RTX 4090)** |
| **`70B` Model** | `~1,043 GB` | `~141.0 GB` | **`~45.5 GB`** | **1× A100 80 GB / 2× 4090** |

---

## 10.6 Practical Implementation

নিচের স্ক্রিপ্টে দুটি অংশ রয়েছে:
- **Part A (সব CPU ল্যাপটপে চলে):** শূন্য থেকে PyTorch-এ `FP32 -> INT8` এবং `INT4` Absmax Quantization ও Quantization Error পরিমাপ।
- **Part B (Production QLoRA Setup):** Hugging Face `transformers` + `bitsandbytes` + `peft` দিয়ে `Qwen/Qwen2.5-3B-Instruct` এর প্রোডাকশন QLoRA (`NF4 + Double Quant + BF16/FP16 auto-detect + prepare_model_for_kbit_training`) কনফিগারেশন।

GPU মেশিনে প্রয়োজনীয় লাইব্রেরি:

```bash
pip install -U torch transformers peft bitsandbytes>=0.43.0 accelerate
```

কোডটি `nextgen-ft-lab/ch10_quantization_and_qlora_config.py` নামে সেভ করুন:

```python
# nextgen-ft-lab/ch10_quantization_and_qlora_config.py
import torch

def absmax_quantize_demo(weights: torch.Tensor, bits: int):
    """Symmetric Absmax Quantization & Dequantization (CPU-তেও চলে)।"""
    qmax = (2 ** (bits - 1)) - 1  # INT8 -> 127, INT4 -> 7
    scale = weights.abs().max() / qmax
    q_weights = torch.clamp(torch.round(weights / scale), -qmax, qmax).to(torch.int8)
    dequant = q_weights.float() * scale
    mae = (weights - dequant).abs().mean().item()
    max_err = (weights - dequant).abs().max().item()
    return q_weights, dequant, mae, max_err

def build_qlora_config():
    """প্রোডাকশন-রেডি QLoRA BitsAndBytesConfig এবং LoraConfig তৈরি করে।"""
    from transformers import BitsAndBytesConfig
    from peft import LoraConfig, TaskType

    # Ampere+ GPU (RTX 30xx/40xx, A100, L4) এ BF16, আর T4 GPU তে FP16 স্বয়ংক্রিয়ভাবে নির্বাচন
    use_bf16 = torch.cuda.is_available() and torch.cuda.is_bf16_supported()
    compute_dtype = torch.bfloat16 if use_bf16 else torch.float16

    bnb_config = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_quant_type="nf4",                # NormalFloat 4-bit (QLoRA Innovation #1)
        bnb_4bit_use_double_quant=True,           # Double Quantization (QLoRA Innovation #2)
        bnb_4bit_compute_dtype=compute_dtype,     # On-the-fly dequantization compute dtype
    )

    lora_config = LoraConfig(
        task_type=TaskType.CAUSAL_LM,
        r=16,
        lora_alpha=32,
        lora_dropout=0.05,
        bias="none",
        target_modules=[
            "q_proj", "k_proj", "v_proj", "o_proj",
            "gate_proj", "up_proj", "down_proj",
        ],
    )
    return bnb_config, lora_config, compute_dtype

if __name__ == "__main__":
    print("=== Part A: Absmax Quantization Error Demo (Normal Weights) ===")
    torch.manual_seed(42)
    # প্রি-ট্রেইন্ড LLM ওয়েটের মতো Zero-Centered Normal Distribution
    w = torch.randn(1024, 1024) * 0.02
    fp32_mb = w.numel() * 4 / (1024 ** 2)

    for bits in [8, 4]:
        _, _, mae, max_err = absmax_quantize_demo(w, bits=bits)
        comp_mb = w.numel() * (bits / 8) / (1024 ** 2)
        print(
            f"  INT{bits}: Size {fp32_mb:.2f} MB -> {comp_mb:.2f} MB "
            f"({fp32_mb/comp_mb:.0f}x smaller) | MAE: {mae:.6f} | MaxErr: {max_err:.6f}"
        )

    print("\n=== Part B: Production QLoRA Configuration (Qwen2.5-3B-Instruct) ===")
    try:
        bnb_cfg, lora_cfg, comp_dt = build_qlora_config()
        print(f"CUDA Available : {torch.cuda.is_available()} | Selected Compute Dtype: {comp_dt}")
        print(f"BnB 4-bit Type : {bnb_cfg.bnb_4bit_quant_type} | Double Quant: {bnb_cfg.bnb_4bit_use_double_quant}")
        print(f"LoRA Config    : r={lora_cfg.r}, alpha={lora_cfg.lora_alpha}, targets={len(lora_cfg.target_modules)} modules")

        if torch.cuda.is_available():
            from transformers import AutoModelForCausalLM
            from peft import prepare_model_for_kbit_training, get_peft_model

            MODEL_ID = "Qwen/Qwen2.5-3B-Instruct"
            print(f"\nLoading {MODEL_ID} in 4-bit NF4 on GPU...")
            model = AutoModelForCausalLM.from_pretrained(
                MODEL_ID,
                quantization_config=bnb_cfg,
                device_map="auto",
            )
            # Gradient Checkpointing ও LayerNorm FP32 কাস্টিং স্থিতিশীল করে
            model = prepare_model_for_kbit_training(model)
            model = get_peft_model(model, lora_cfg)
            model.print_trainable_parameters()
            alloc_gb = torch.cuda.memory_allocated() / (1024 ** 3)
            print(f"Actual GPU VRAM Allocated (4-bit Base + LoRA): {alloc_gb:.2f} GB")
        else:
            print("No CUDA GPU detected -> Skipping 4-bit model load (run on Colab T4/GPU to see live ~2.2 GB VRAM!).")
    except ImportError as e:
        print(f"Install bitsandbytes & peft on a GPU machine for Part B: {e}")
```

---

## 10.7 Understanding the Code

- `bnb_4bit_quant_type="nf4"`: সাধারণ `fp4` এর বদলে NormalFloat 4-bit চালু করে, যা নরমালি ডিস্ট্রিবিউটেড LLM ওয়েটে সর্বনিম্ন কোয়ান্টাইজেশন এরর দেয়।
- `bnb_4bit_use_double_quant=True`: স্কেলিং কনস্ট্যান্টগুলোর ওপর দ্বিতীয় দফা কোয়ান্টাইজেশন চালিয়ে আরও মেমোরি বাঁচায়।
- `bnb_4bit_compute_dtype=compute_dtype`: এই লাইনটি সবচেয়ে বেশি ভুলে যাওয়া হয়! এটি না দিলে ডিফল্টভাবে `float32` এ ডিকোয়ান্টাইজ হয়ে ট্রেনিং ২–৩ গুণ ধীর হয়ে যায়।
- `prepare_model_for_kbit_training(model)`: এই হেল্পার ফাংশনটি তিনটি গুরুত্বপূর্ণ কাজ একসাথে করে: (১) সব বেস ওয়েট ফ্রিজ করে, (২) স্থিতিশীলতার জন্য `LayerNorm/RMSNorm` কে `FP32`-তে কাস্ট করে, এবং (৩) অ্যাক্টিভেশন মেমোরি বাঁচাতে **Gradient Checkpointing** সক্ষম করে।

---

## 10.8 Think First

**প্রশ্ন ১:** যদি আপনার একটি `24 GB RTX 4090` GPU থাকে এবং আপনি `Qwen2.5-3B-Instruct` ফাইন-টিউন করতে চান, তবে আপনার কি **BF16 LoRA** নাকি **4-bit QLoRA** বেছে নেওয়া উচিত?

<details>
<summary>সমাধান দেখুন</summary>

`Qwen2.5-3B` এর `BF16` LoRA স্ট্যাটিক VRAM মাত্র `~6.2 GB` (অ্যাক্টিভেশনসহ `~10–12 GB`), যা `24 GB` GPU-তে অনায়াসেই ফিট করে। তাই এখানে **BF16 LoRA** বেছে নেওয়া ভালো, কারণ এতে `NF4 -> BF16` ডিকোয়ান্টাইজেশন ওভারহেড না থাকায় ট্রেনিং ২৫%–৩৫% দ্রুত হবে এবং কোনো ৪-বিট কোয়ান্টাইজেশন এরর থাকবে না। কিন্তু `7B` বা `14B` মডেল হলে অথবা `16 GB T4` GPU হলে **QLoRA** সেরা পছন্দ।

</details>

**প্রশ্ন ২:** QLoRA ট্রেনিংয়ের সময় আপনি `optim="paged_adamw_8bit"` ব্যবহার করছেন। এটি কি মডেলের মূল `W₀` ওয়েটের মেমোরি কমায়, নাকি LoRA অ্যাডাপ্টারের Optimizer মেমোরি ও স্পাইক ম্যানেজ করে?

<details>
<summary>সমাধান দেখুন</summary>

মূল `W₀` ওয়েট ইতিমধ্যেই Frozen (`4-bit NF4`) থাকায় এর কোনো Optimizer স্টেটই নেই! `paged_adamw_8bit` কেবল ট্রেইনেবল LoRA অ্যাডাপ্টারের (`A` ও `B`) Optimizer স্টেটগুলোকে ৮-বিটে রাখে এবং লম্বা সিকোয়েন্সের অ্যাক্টিভেশন স্পাইকের সময় সাময়িকভাবে CPU RAM-এ পেজ-আউট করে OOM ক্র্যাশ ঠেকায়।

</details>

---

## 10.9 Test and Verify

স্ক্রিপ্টটি রান করুন:

```bash
python nextgen-ft-lab/ch10_quantization_and_qlora_config.py
```

**Expected Output (Colab T4 16GB GPU-তে):**

```text
=== Part A: Absmax Quantization Error Demo (Normal Weights) ===
  INT8: Size 4.00 MB -> 1.00 MB (4x smaller) | MAE: 0.000181 | MaxErr: 0.000365
  INT4: Size 4.00 MB -> 0.50 MB (8x smaller) | MAE: 0.003284 | MaxErr: 0.006620

=== Part B: Production QLoRA Configuration (Qwen2.5-3B-Instruct) ===
CUDA Available : True | Selected Compute Dtype: torch.float16
BnB 4-bit Type : nf4 | Double Quant: True
LoRA Config    : r=16, alpha=32, targets=7 modules

Loading Qwen/Qwen2.5-3B-Instruct in 4-bit NF4 on GPU...
trainable params: 29,933,568 || all params: 3,115,872,256 || trainable%: 0.9607
Actual GPU VRAM Allocated (4-bit Base + LoRA): 2.24 GB
```

*(একটি ৩ বিলিয়ন প্যারামিটারের আধুনিক LLM, যার Full Fine-Tuning-এ লাগত ~46 GB VRAM, সেটি QLoRA-তে লোড হয়ে নিল মাত্র `2.24 GB` VRAM!)*

---

## 10.10 Common Mistakes and Troubleshooting

| সাধারণ ভুল / সমস্যা | কেন ঘটে | সমাধান |
|---|---|---|
| **T4 GPU-তে `bf16=True` দিয়ে ক্র্যাশ** | NVIDIA T4 (`sm_75`) নেটিভ BF16 সাপোর্ট করে না | `torch.cuda.is_bf16_supported()` চেক করে T4-এ `fp16=True` ও `bnb_4bit_compute_dtype=torch.float16` ব্যবহার করুন। |
| **`bnb_4bit_compute_dtype` সেট না করা** | ডিফল্ট `float32` এ ডিকোয়ান্টাইজ হয়ে ট্রেনিং মারাত্মক ধীর হয় | সর্বদা `torch.bfloat16` বা `torch.float16` স্পষ্টভাবে সেট করুন। |
| **`4-bit` মডেলের ওপর সরাসরি `merge_and_unload()`** | কোয়ান্টাইজড ওয়েটে মার্জ করলে প্রিসিশন নষ্ট হয়ে মডেল খারাপ উত্তর দেয় | কেবল LoRA অ্যাডাপ্টার সেভ করুন; মার্জ করতে চাইলে পরে `BF16`/`FP16` বেস মডেলে অ্যাডাপ্টার লোড করে মার্জ করুন। |
| **Windows-এ `bitsandbytes` ইনস্টল এরর** | পুরোনো `bitsandbytes` ভার্সন শুধু Linux সাপোর্ট করত | `bitsandbytes >= 0.43.0` ইনস্টল করুন (অথবা Linux / WSL2 / Google Colab ব্যবহার করুন)। |

---

## 10.11 Experiment

`ch10_quantization_and_qlora_config.py` এর Part A-তে একটি চরম **Outlier** যোগ করে দেখুন কেন সাধারণ Uniform Quantization বড় LLM-এ সমস্যা করে:
1. `w[0, 0] = 5.0` (যেখানে বাকি সব ওয়েট `~0.02`) বসিয়ে রান করুন।
2. দেখবেন একটি মাত্র Outlier এর কারণে `INT4` এর `MAE` প্রায় **৫০ গুণ** বেড়ে গেছে! কারণ `scale = max(|w|) / 7` বিশাল হয়ে বাকি সব ওয়েটকে শূন্যে চ্যাপ্টা করে দেয়। এই সমস্যা দূর করতেই বাস্তবে পুরো ম্যাট্রিক্সের বদলে `64` প্যারামিটারের ছোট **Block-wise Quantization** ও **NF4** ব্যবহৃত হয়।

---

## 10.12 Checkpoint

- [ ] Quantization এবং Fine-Tuning এর মধ্যে মূল পার্থক্য কী?
- [ ] কেন `BF16` সাধারণ `FP16` এর চেয়ে LLM ট্রেনিংয়ে বেশি স্থিতিশীল?
- [ ] সাধারণ `INT4` এর বদলে `NF4` (NormalFloat) কেন LLM ওয়েটের জন্য বেশি নির্ভুল?
- [ ] Double Quantization এবং Paged Optimizers কীভাবে আলাদা আলাদাভাবে মেমোরি সমস্যা সমাধান করে?
- [ ] QLoRA-তে Storage Dtype ও Compute Dtype এর ভূমিকা কী?

---

## 10.13 Chapter Summary

- **Quantization** ওয়েটের বিট-সংখ্যা (`FP32 -> BF16 -> INT8 -> NF4`) কমিয়ে মেমোরি ও ব্যান্ডউইথ সাশ্রয় করে; এটি কোনো নতুন দক্ষতা শেখায় না।
- **QLoRA** তিনটি উদ্ভাবনের সমন্বয়ে কাজ করে: **4-bit NormalFloat (NF4)**, **Double Quantization**, এবং **Paged Optimizers**।
- QLoRA-তে বেস ওয়েট `NF4`-এ সংরক্ষিত থাকে, কম্পিউটেশনের সময় `BF16`/`FP16`-এ ডিকোয়ান্টাইজ হয়, এবং কেবল `BF16`/`FP16` LoRA অ্যাডাপ্টার ট্রেইন হয়।
- এর ফলে `7B` মডেলের স্ট্যাটিক VRAM `~114 GB` (Full FT) থেকে কমে মাত্র `~5.1 GB`-এ নেমে আসে, যা একটি ফ্রি `16 GB` Colab T4 GPU-তেও ফাইন-টিউনিং সম্ভব করে।

**পরবর্তী ধাপ:** Part III-এর শেষ অধ্যায় **Chapter 11: Other PEFT Techniques** এ আমরা LoRA ও QLoRA-র বাইরের গুরুত্বপূর্ণ PEFT মেথডগুলো (**DoRA, IA3, BitFit, Prefix Tuning, Prompt Tuning, P-Tuning, Adapter Tuning**) শিখব এবং কখন কোন মেথডটি সেরা তা একটি সম্পূর্ণ তুলনামূলক ম্যাট্রিক্সে দেখব।

---

## 10.14 Additional Resources

- **QLoRA Original Paper:** Dettmers et al. (2023), [*QLoRA: Efficient Finetuning of Quantized LLMs*](https://arxiv.org/abs/2305.14314)
- **8-bit Quantization & Outliers Paper:** Dettmers et al. (2022), [*LLM.int8(): 8-bit Matrix Multiplication for Transformers at Scale*](https://arxiv.org/abs/2208.07339)
- **Official Documentation:** [Hugging Face BitsAndBytes 4-bit Quantization Guide](https://huggingface.co/docs/transformers/quantization/bitsandbytes) এবং [PEFT Quantization / QLoRA Docs](https://huggingface.co/docs/peft/developer_guides/quantization)
