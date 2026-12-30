---
title: "Chapter 9: LoRA — Low-Rank Adaptation"
description: "LoRA (Low-Rank Adaptation) এর সম্পূর্ণ বাংলা ডিপ-ডাইভ: Frozen Weight W₀, Low-Rank Matrices A ও B, Rank (r), Alpha (α), Scaling Factor (α/r), Target Modules, LoRA Dropout, গাণিতিক ডেরিভেশন, নিউমেরিক্যাল উদাহরণ, Weight Merging এবং PyTorch + PEFT ইমপ্লিমেন্টেশন।"
head:
  - - meta
    - name: keywords
      content: lora low rank adaptation bangla, lora rank alpha scaling factor, lora target modules q_proj v_proj mlp, lora math derivation example, merge lora weights zero latency, llm fine-tuning chapter 9
---

# Chapter 9: LoRA — Low-Rank Adaptation

## 9.1 Introduction

Chapter 8-এ আমরা দেখেছি PEFT কীভাবে `99%` প্যারামিটার ফ্রিজ রেখে মেমোরি ও স্টোরেজ নাটকীয়ভাবে কমিয়ে আনে। কিন্তু প্রারম্ভিক Serial Adapter গুলোর একটি বড় সমস্যা ছিল: এগুলো মডেলের ভেতরে অতিরিক্ত লেয়ার ও নন-লিনিয়ারিটি যোগ করায় **Inference Latency** বেড়ে যেত।

২০২১ সালে Microsoft Research-এর Edward Hu ও তাঁর সহকর্মীরা প্রকাশ করেন যুগান্তকারী পেপার **LoRA (Low-Rank Adaptation of Large Language Models)**। LoRA এই সমস্যার এমন একটি চতুর গাণিতিক সমাধান দিয়েছে যে আজ প্রায় প্রতিটি ওপেন-সোর্স এবং এন্টারপ্রাইজ LLM Fine-Tuning পাইপলাইনের কেন্দ্রে রয়েছে LoRA। এটি শুধু ট্রেনিং প্যারামিটার `99%` কমায় না, বরং ট্রেনিং শেষে মূল ওয়েটের সাথে মার্জ হয়ে **ইনফারেন্সে শূন্য অতিরিক্ত লেটেন্সি (Zero Inference Overhead)** দেয়! এই অধ্যায়ে আমরা LoRA-র ভেতরের প্রতিটি ম্যাট্রিক্স, প্যারামিটার (`r`, `α`, `target_modules`, `dropout`), গাণিতিক ডেরিভেশন এবং PyTorch ইমপ্লিমেন্টেশন গভীরভাবে শিখব।

---

## 9.2 Learning Objectives

এই অধ্যায় শেষে আপনি পারবেন:

- **Explain** LoRA কীভাবে ওয়েট আপডেট `ΔW` কে দুটি ক্ষুদ্র লো-র‍্যাঙ্ক ম্যাট্রিক্স `B` এবং `A` এর গুণফলে (`ΔW = B · A`) প্রকাশ করে।
- **Derive** LoRA-র ফরওয়ার্ড পাস `h = W₀x + (α / r) · B(Ax)` এবং শূন্য-লেটেন্সি ওয়েট মার্জিং (`W_merged = W₀ + (α / r) · BA`)।
- **Configure** `rank (r)`, `lora_alpha (α)`, `lora_dropout` এবং `target_modules` (Attention-only বনাম All-Linear) কাজের ধরন অনুযায়ী।
- **Calculate** একটি সম্পূর্ণ `d × k` লেয়ার এবং পুরো `Qwen2.5-3B` মডেলের LoRA ট্রেইনেবল প্যারামিটার সংখ্যা।
- **Implement** PyTorch দিয়ে শূন্য থেকে একটি `LoRALinear` লেয়ার (মার্জিং ভেরিফিকেশনসহ) এবং Hugging Face `peft` দিয়ে `LoraConfig` কনফিগারেশন।

---

## 9.3 Understanding the Concept

### মূল ধারণা: Full Weight Update (`ΔW`) বনাম Low-Rank Update (`B · A`)

Chapter 4-এ আমরা দেখেছি, যেকোনো Fine-Tuning মূলত প্রি-ট্রেইন্ড ওয়েট `W₀` (আকার `d × k`) এর সাথে একটি পরিবর্তন ম্যাট্রিক্স `ΔW` (আকার `d × k`) যোগ করে:

```text
W_tuned = W₀ + ΔW
```

Full Fine-Tuning-এ পুরো `d × k` আকারের `ΔW` সরাসরি শেখা হয়। যেমন `d = 4096, k = 4096` হলে একটি মাত্র লেয়ারেই `ΔW` এর প্যারামিটার সংখ্যা `16,777,216` (প্রায় ১.৬৮ কোটি)।

**LoRA-র মূল অন্তর্দৃষ্টি (Low-Rank Hypothesis):** Chapter 8-এর Intrinsic Dimensionality অনুযায়ী, `ΔW` ম্যাট্রিক্সটি আসলে পূর্ণ র‍্যাঙ্কের হওয়ার প্রয়োজন নেই; এর **Intrinsic Rank** অনেক কম! তাই পুরো `ΔW` (`d × k`) সরাসরি না শিখে LoRA একে দুটি অত্যন্ত চিকন (low-rank) ম্যাট্রিক্সের গুণফল হিসেবে প্রকাশ করে:

- **`A` (Down-projection matrix):** আকার `r × k`
- **`B` (Up-projection matrix):** আকার `d × r`
- এখানে `r` (Rank) হলো একটি ছোট পূর্ণসংখ্যা (`r << min(d, k)`, যেমন `8, 16, 32`)।

```text
ΔW (d × k)  ≈  B (d × r)  ×  A (r × k)

যদি d = 4096, k = 4096 এবং r = 16 হয়:
  Full ΔW  = 4096 × 4096                   = 16,777,216 params
  LoRA A+B = (16 × 4096) + (4096 × 16)     =    131,072 params (মাত্র 0.78%!)
```

### বাস্তব জীবনের উপমা (Real-World Analogy)

ধরুন একজন আর্কিটেক্টের কাছে একটি বিশাল ভবনের মূল নীলনকশা (`W₀`) আছে। আপনি ভবনটির কয়েকটি ঘরের লাইটিং ও ইন্টেরিয়র বদলাতে চান। পুরো ভবনের নীলনকশা নতুন করে আঁকার (Full `ΔW`) বদলে, আপনি মূল নীলনকশার ওপর একটি **স্বচ্ছ ট্রেসিং পেপার** (LoRA `B · A`) বসিয়ে কেবল পরিবর্তনের দাগগুলো আঁকলেন।
- কাজ শেষে আপনি চাইলে ট্রেসিং পেপারটি সরিয়ে আগের মূল নকশায় ফিরে যেতে পারেন (Adapter Unload)।
- অন্য ক্লায়েন্টের জন্য আলাদা ট্রেসিং পেপার বসাতে পারেন (Multi-Adapter Swap)।
- আর নকশা ফাইনাল হয়ে গেলে ট্রেসিং পেপারের দাগগুলো মূল নকশায় স্থায়ীভাবে মিশিয়ে দিতে পারেন (**Weight Merging**), যাতে পরবর্তীতে দেখতে কোনো বাড়তি স্তর না থাকে!

---

### LoRA-র ৬টি মূল হাইপারপ্যারামিটার ও কনসেপ্ট

#### ১. Frozen Weights (`W₀`) ও Initialization (`A` বনাম `B`)
- `W₀` সম্পূর্ণ **Frozen (`requires_grad = False`)** থাকে।
- **`A`** কে **Random Gaussian / Kaiming Uniform** দিয়ে ইনিশিয়ালাইজ করা হয়।
- **`B`** কে সম্পূর্ণ **শূন্য (`Zeros`)** দিয়ে ইনিশিয়ালাইজ করা হয়।
- **কেন?** ট্রেনিংয়ের Step 0-তে `ΔW = B · A = 0 · A = 0` হয়। ফলে ট্রেনিংয়ের শুরুতে মডেলের আউটপুট হুবহু প্রি-ট্রেইন্ড মডেলের সমান থাকে (`h = W₀x + 0`), কোনো র‍্যান্ডম নয়েজ যোগ হয় না, এবং প্রথম ব্যাকওয়ার্ড পাস থেকেই `B` ও `A` উভয়ই মসৃণভাবে শিখতে শুরু করে!

#### ২. Rank (`r`)
**Rank (`r`)** নির্ধারণ করে অ্যাডাপ্টারটির তথ্য ধারণক্ষমতা (Capacity) কতটা হবে।
- **কম Rank (`r = 4` বা `8`):** খুব সাধারণ ফরম্যাট বা স্টাইল পরিবর্তনের জন্য যথেষ্ট; কম প্যারামিটার, কম Overfitting ঝুঁকি।
- **মাঝারি Rank (`r = 16` বা `32`):** অধিকাংশ Instruction Tuning, বাংলা ডোমেইন অ্যাডাপ্টেশন ও কোডিং টাস্কের জন্য ইন্ডাস্ট্রি সুইট-স্পট।
- **উচ্চ Rank (`r = 64` বা `128`):** জটিল ডোমেইন রিজনিং বা বিশাল ডেটাসেটের জন্য। (খুব বড় `r` নিলে VRAM ও Overfitting দুটোই বাড়ে।)

#### ৩. Alpha (`α`) এবং Scaling Factor (`α / r`)
LoRA-তে লো-র‍্যাঙ্ক আপডেটকে সরাসরি যোগ না করে একটি **Scaling Factor (`s = α / r`)** দিয়ে গুণ করা হয়:

```text
h = W₀ · x  +  (α / r) · B · (A · x)
```

**কেন `α / r` দরকার?** ধরুন আপনি `r = 8` থেকে বাড়িয়ে `r = 32` করলেন। Rank বাড়ালে `B · A` এর প্রতিটি এলিমেন্টের যোগফলের মাত্রা বেড়ে যায়। `α / r` দিয়ে ভাগ করার ফলে অ্যাডাপ্টারের আউটপুটের স্কেল স্থিতিশীল থাকে, তাই Rank বদলালেও আপনাকে প্রতিবার Learning Rate নতুন করে টিউন করতে হয় না।
- **বাস্তব কনভেনশন:** সাধারণত `lora_alpha = 2 × r` (যেমন `r = 16, alpha = 32` -> স্কেলিং `2.0`) অথবা `lora_alpha = r` (স্কেলিং `1.0`) ব্যবহার করা হয়।
- **rsLoRA নোট:** খুব বড় Rank (`r >= 64`) এ `α / r` অনেক ছোট হয়ে শেখা ধীর করে দেয়; Kalajdzievski (2023) এর **rsLoRA (Rank-Stabilized LoRA)** সেখানে `α / √r` স্কেলিং ব্যবহার করে (`use_rslora=True` in PEFT)।

#### ৪. Target Modules (কোন লেয়ারে LoRA বসাবেন?)
Transformer এর প্রতিটি Decoder লেয়ারে মূলত ৭টি প্রধান Linear Projection থাকে:
- **Self-Attention Projections (4টি):** `q_proj`, `k_proj`, `v_proj`, `o_proj`
- **Feed-Forward / MLP Projections (3টি):** `gate_proj`, `up_proj`, `down_proj` (Qwen2.5 ও Llama 3 এর SwiGLU MLP-তে)

মূল LoRA পেপারে (2021) শুধু `q_proj` এবং `v_proj` ব্যবহার করা হয়েছিল। কিন্তু পরবর্তীতে Dettmers et al. (2023, QLoRA পেপার) এবং অসংখ্য ইন্ডাস্ট্রি এক্সপেরিমেন্ট প্রমাণ করেছে যে, **সব ৭টি Linear Module (`All-Linear`) এ LoRA বসালে** একই বা কম Rank (`r=16`) নিয়েই ফলাফল Full Fine-Tuning এর অনেক কাছাকাছি পৌঁছায়, বিশেষ করে জটিল ডোমেইন ও বাংলা ভাষার কাজে!

#### ৫. LoRA Dropout
LoRA শাখার ইনপুট `x` এর ওপর প্রয়োগ করা স্ট্যান্ডার্ড Dropout (`B · A · Dropout(x)`)। ডেটাসেট ছোট হলে (যেমন ৫০০–৩,০০০ উদাহরণ) `lora_dropout = 0.05` বা `0.1` রাখলে Overfitting কমে। বড় ডেটাসেটে বা Unsloth সর্বোচ্চ স্পিডের জন্য অনেক সময় `lora_dropout = 0.0` রাখা হয়।

#### ৬. LoRA কীভাবে মডেলের আচরণ পরিবর্তন করে?
প্রতিটি ফরওয়ার্ড পাসে `W₀` এর শক্তিশালী সাধারণ ফিচারগুলোর সাথে `(α/r)BA` একটি সুনির্দিষ্ট দিকনির্দেশনা (directional steering) যোগ করে। এটি Attention হেডগুলোকে আপনার টাস্কের গুরুত্বপূর্ণ টোকেনগুলোতে (যেমন বাংলা প্রশ্ন বা JSON কী-ওয়ার্ড) বেশি ফোকাস করতে এবং MLP লেয়ারগুলোকে কাঙ্ক্ষিত স্টাইল ও উত্তর তৈরিতে চালিত করে, অথচ `W₀` অক্ষত থাকায় প্রি-ট্রেইন্ড জ্ঞান অটুট থাকে।

::: warning সৎ সীমাবদ্ধতা
LoRA অধিকাংশ SFT ও ডোমেইন স্টাইল টাস্কে Full Fine-Tuning-এর কাছাকাছি বা সমতুল্য ফল দিলেও, এটি **সর্বদা Full Fine-Tuning-এর হুবহু সমান নয়**। বিশেষ করে যখন প্রচুর নতুন ফ্যাকচুয়াল জ্ঞান বা সম্পূর্ণ নতুন কোনো ভাষা বিলিয়ন টোকেনে শেখাতে হয়, তখন লো-র‍্যাঙ্ক ক্যাপাসিটি সীমাবদ্ধতা দেখাতে পারে।
:::

---

## 9.4 Architecture or Workflow

### Diagram 5: LoRA (Low-Rank Adaptation) Architecture

নিচের Mermaid ডায়াগ্রামটি **LoRA**-র প্যারালাল ফরওয়ার্ড পাস, ইনিশিয়ালাইজেশন এবং শূন্য-লেটেন্সি মার্জিং প্রবাহ দেখায়:

```mermaid
flowchart TD
    X["Input Activation x<br/>Shape: (Batch, Seq_Len, k)"] --> W0
    X --> DROP

    subgraph Frozen["Frozen Pre-trained Branch"]
        W0["Frozen Weight Matrix W₀<br/>Shape: (d × k)<br/>requires_grad = False"]
    end

    subgraph LoRABranch["Trainable LoRA Branch (Only ~0.5% - 1.5% Params)"]
        DROP["LoRA Dropout<br/>(p = 0.05)"] --> A["Matrix A (Down-Project)<br/>Shape: (r × k)<br/>Init: Random Gaussian / Kaiming"]
        A --> B["Matrix B (Up-Project)<br/>Shape: (d × r)<br/>Init: Zeros (So ΔW = 0 at Step 0)"]
        B --> SCALE["Multiply by Scaling Factor<br/>× (α / r)"]
    end

    W0 --> ADD(("+ Elementwise Add"))
    SCALE --> ADD
    ADD --> H["Output h = W₀x + (α/r)·B(Ax)<br/>Shape: (Batch, Seq_Len, d)"]

    W0 -.->|"After Training: Merge Once"| MERGE["W_merged = W₀ + (α/r)·BA<br/>Zero Extra Inference Latency!"]
    SCALE -.->|"After Training: Merge Once"| MERGE
```

**ডায়াগ্রাম ৫ ব্যাখ্যা:** ইনপুট `x` একসাথে দুটি সমান্তরাল পথে যায়। বাম পথের `W₀` ফ্রোজেন থাকে; ডান পথে `x` প্রথমে `Dropout` পেরিয়ে ছোট ম্যাট্রিক্স `A` (`k -> r`) এবং এরপর `B` (`r -> d`) দিয়ে গিয়ে `α/r` দিয়ে স্কেল হয়। দুটি পথের আউটপুট যোগ হয়ে চূড়ান্ত আউটপুট `h` তৈরি করে। ট্রেনিং শেষে কোনো নন-লিনিয়ারিটি না থাকায় ডিস্ট্রিবিউটিভ সূত্র ব্যবহার করে `(α/r)BA` কে সরাসরি `W₀`-এর সাথে যোগ (`W_merged`) করে দেওয়া যায়, ফলে ইনফারেন্সে কোনো অতিরিক্ত গণনা লাগে না।

---

## 9.5 Mathematical Foundation

### ১. Forward Pass ও Weight Merging প্রমাণ

লিনিয়ার অ্যালজেব্রার ডিস্ট্রিবিউটিভ নিয়ম অনুযায়ী:

```text
h = W₀ · x + (α / r) · B · (A · x)
  = ( W₀ + (α / r) · (B · A) ) · x
  = W_merged · x
```

যেহেতু `A` এবং `B`-এর মাঝে কোনো ReLU বা GELU নেই, তাই ট্রেনিংয়ের সময় `B(Ax)` আলাদাভাবে হিসাব করে (যাতে কখনোই বিশাল `d × k` গ্র্যাডিয়েন্ট ম্যাট্রিক্স তৈরি না হয়) ট্রেনিং শেষে একবার `W_merged = W₀ + (α/r)·BA` হিসাব করে সেভ করলে ফলাফল গাণিতিকভাবে **১০০% অভিন্ন** হয়!

### ২. Backpropagation Gradients (কেন মেমোরি কম লাগে?)
ধরুন আউটপুট `h` এর সাপেক্ষে লস গ্র্যাডিয়েন্ট হলো `g = ∂L / ∂h` (আকার `d`) এবং ইন্টারমিডিয়েট ভেক্টর `u = A · x` (আকার `r`)। তবে:

```text
∂L / ∂B = (α / r) · g · uᵀ          -> Shape: (d × r)  (খুব ছোট!)
∂L / ∂A = (α / r) · (Bᵀ · g) · xᵀ   -> Shape: (r × k)  (খুব ছোট!)
∂L / ∂W₀ = হিসাব করা হয় না!           (Frozen -> 0 Optimizer Memory!)
```

### ৩. হাতে-কলমে নিউমেরিক্যাল উদাহরণ (`4 × 4` লেয়ার, `r = 1`, `α = 2`)

ধরুন:
- ইনপুট ভেক্টর `x = [1, 2, 0, -1]ᵀ`
- Frozen ওয়েট `W₀` (সহজতার জন্য Identity ম্যাট্রিক্স `I₄`): `W₀ · x = [1, 2, 0, -1]ᵀ`
- লো-র‍্যাঙ্ক `r = 1`, `α = 2` -> স্কেলিং ফ্যাক্টর `s = α / r = 2 / 1 = 2.0`
- ট্রেনিংয়ের পর শেখা ম্যাট্রিক্স `A` (`1 × 4`) = `[0.5, 0.5, 0.0, 0.0]` এবং `B` (`4 × 1`) = `[1.0, 0.0, -1.0, 0.5]ᵀ`

**পদ্ধতি ১ (Unmerged LoRA Forward Pass):**
1. প্রথমে `u = A · x = (0.5)(1) + (0.5)(2) + 0 + 0 = 1.5` (মাত্র ১টি স্কেলার সংখ্যা!)
2. এরপর `B · u = [1.5, 0.0, -1.5, 0.75]ᵀ`
3. স্কেলিং `s · (B · u) = 2.0 × [1.5, 0.0, -1.5, 0.75]ᵀ = [3.0, 0.0, -3.0, 1.5]ᵀ`
4. চূড়ান্ত আউটপুট `h = W₀x + s·B(Ax) = [1, 2, 0, -1]ᵀ + [3.0, 0.0, -3.0, 1.5]ᵀ = [4.0, 2.0, -3.0, 0.5]ᵀ`

**পদ্ধতি ২ (Merged Weight `W_merged = W₀ + s·BA`):**
- `s · B · A = 2.0 × [1.0, 0.0, -1.0, 0.5]ᵀ · [0.5, 0.5, 0.0, 0.0]`:
  ```text
  Row 0: [ 1.0,  1.0, 0, 0]
  Row 1: [ 0.0,  0.0, 0, 0]
  Row 2: [-1.0, -1.0, 0, 0]
  Row 3: [ 0.5,  0.5, 0, 0]
  ```
- `W_merged = I₄ + s·BA` দিয়ে `x = [1, 2, 0, -1]ᵀ` গুণ করলে পাওয়া যায়:
  - Row 0: `(2)(1) + (1)(2) = 4.0`
  - Row 1: `(1)(2) = 2.0`
  - Row 2: `(-1)(1) + (-1)(2) = -3.0`
  - Row 3: `(0.5)(1) + (0.5)(2) + (1)(-1) = 0.5`
  -> ফলাফল: **`[4.0, 2.0, -3.0, 0.5]ᵀ`** — হুবহু সমান!

---

### ৪. `Qwen2.5-3B` (3.09B) মডেলের LoRA প্যারামিটার তুলনা

| কনফিগারেশন | Target Modules | Rank (`r`) | Trainable Params | % of Total (`3.09B`) | অ্যাডাপ্টার সাইজ (`BF16`) |
|---|---|---|---|---|---|
| **Attention Only (Light)** | `q_proj, v_proj` | `8` | `~3.7M` | `0.12%` | `~7.4 MB` |
| **Attention Only** | `q_proj, k_proj, v_proj, o_proj` | `16` | `~14.7M` | `0.48%` | `~29 MB` |
| **All-Linear (Recommended)** | Attention (4) + MLP (3) | `16` | `~29.9M` | `0.97%` | `~60 MB` |
| **All-Linear (High Capacity)** | Attention (4) + MLP (3) | `32` | `~59.9M` | `1.94%` | `~120 MB` |

---

## 9.6 Practical Implementation

নিচের Python স্ক্রিপ্টটিতে দুটি অংশ আছে:
- **Part A:** শূন্য থেকে PyTorch-এ একটি সম্পূর্ণ `LoRALinear` ক্লাস তৈরি করে `merge_weights()` এর গাণিতিক অভিন্নতা প্রমাণ করা।
- **Part B:** অফিসিয়াল Hugging Face **`peft`** লাইব্রেরি (`LoraConfig`, `get_peft_model`) দিয়ে `Qwen/Qwen2.5-3B-Instruct` মডেলে Attention-Only বনাম All-Linear LoRA-র প্রকৃত প্যারামিটার সংখ্যা যাচাই করা।

প্রয়োজনীয় লাইব্রেরি না থাকলে ইনস্টল করুন:

```bash
pip install -U torch transformers peft>=0.13.0
```

কোডটি `nextgen-ft-lab/ch09_lora_from_scratch_and_peft.py` নামে সেভ করুন:

```python
# nextgen-ft-lab/ch09_lora_from_scratch_and_peft.py
import math
import torch
import torch.nn as nn
from transformers import AutoConfig, AutoModelForCausalLM
from peft import LoraConfig, TaskType, get_peft_model

class LoRALinear(nn.Module):
    """PyTorch দিয়ে শূন্য থেকে তৈরি LoRA Linear Layer (Zero-Latency Merging সহ)।"""
    def __init__(self, base_linear: nn.Linear, r: int = 8, alpha: int = 16, dropout: float = 0.05):
        super().__init__()
        self.base = base_linear
        for p in self.base.parameters():
            p.requires_grad = False  # মূল ওয়েট W₀ সম্পূর্ণ Frozen

        in_features = base_linear.in_features
        out_features = base_linear.out_features
        self.r = r
        self.scaling = alpha / r
        self.merged = False

        self.dropout = nn.Dropout(p=dropout)
        # Matrix A (r × k): Kaiming Uniform init | Matrix B (d × r): Zero init
        self.lora_A = nn.Parameter(torch.empty(r, in_features))
        self.lora_B = nn.Parameter(torch.zeros(out_features, r))
        nn.init.kaiming_uniform_(self.lora_A, a=math.sqrt(5))

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        if self.merged:
            return self.base(x)  # মার্জ হয়ে গেলে শূন্য অতিরিক্ত গণনা!
        base_out = self.base(x)
        # প্রথমে x · Aᵀ (ছোট r-dim ভেক্টর), তারপর · Bᵀ — বিশাল d×k গুণ এড়ানো হচ্ছে
        lora_out = (self.dropout(x) @ self.lora_A.T) @ self.lora_B.T
        return base_out + self.scaling * lora_out

    @torch.no_grad()
    def merge_weights(self):
        """W_merged = W₀ + (alpha / r) * (B @ A) — ইনফারেন্সে ০ লেটেন্সি।"""
        if not self.merged:
            delta_w = self.scaling * (self.lora_B @ self.lora_A)
            self.base.weight.add_(delta_w)
            self.merged = True

if __name__ == "__main__":
    print("=== Part A: Custom LoRALinear & Merge Verification ===")
    torch.manual_seed(42)
    base_lin = nn.Linear(2048, 2048, bias=False)
    lora_lin = LoRALinear(base_lin, r=16, alpha=32, dropout=0.0)
    lora_lin.eval()

    # ট্রেনিং হয়ে গেছে ধরে নিয়ে B-তে কিছু নন-জিরো মান বসাই
    with torch.no_grad():
        lora_lin.lora_B.normal_(mean=0.0, std=0.02)

    x = torch.randn(2, 5, 2048)
    out_unmerged = lora_lin(x)

    lora_lin.merge_weights()
    out_merged = lora_lin(x)

    max_diff = (out_unmerged - out_merged).abs().max().item()
    print(f"LoRA Parameters (r=16) : {lora_lin.lora_A.numel() + lora_lin.lora_B.numel():,} vs Base {base_lin.weight.numel():,}")
    print(f"Unmerged vs Merged Diff: {max_diff:.2e} (Mathematically Identical!)")

    print("\n=== Part B: Official PEFT LoraConfig on Qwen2.5-3B-Instruct ===")
    MODEL_ID = "Qwen/Qwen2.5-3B-Instruct"
    config = AutoConfig.from_pretrained(MODEL_ID)

    configs = {
        "Attention Only (q_proj, v_proj | r=8)": LoraConfig(
            task_type=TaskType.CAUSAL_LM,
            r=8,
            lora_alpha=16,
            lora_dropout=0.05,
            target_modules=["q_proj", "v_proj"],
        ),
        "All-Linear Attention+MLP (Recommended | r=16)": LoraConfig(
            task_type=TaskType.CAUSAL_LM,
            r=16,
            lora_alpha=32,
            lora_dropout=0.05,
            target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
        ),
    }

    for label, lcfg in configs.items():
        with torch.device("meta"):
            base_model = AutoModelForCausalLM.from_config(config)
        peft_model = get_peft_model(base_model, lcfg)
        print(f"\n[{label}]")
        peft_model.print_trainable_parameters()
```

---

## 9.7 Understanding the Code

- `(self.dropout(x) @ self.lora_A.T) @ self.lora_B.T`: লক্ষ্য করুন, আমরা কখনোই ফরওয়ার্ড পাসে `(B @ A)` আগে গুণ করে তারপর `x` দিয়ে গুণ করিনি! আগে `x @ Aᵀ` করলে মধ্যবর্তী টেনসরটি মাত্র `r = 16` ডাইমেনশনের হয়, যা কম্পিউট ও মেমোরি দুই-ই বিশাল হারে বাঁচায়।
- `merge_weights()`: `self.base.weight.add_(self.scaling * (self.lora_B @ self.lora_A))` সরাসরি `W₀`-এ ইন-প্লেস যোগ করে দেয়। এরপর `self.merged = True` থাকায় `forward()` শুধু একটি সাধারণ `nn.Linear` হিসেবে চলে!
- `peft_model.print_trainable_parameters()`: Hugging Face `peft` লাইব্রেরির বিল্ট-ইন হেল্পার, যা যেকোনো মডেল ও `LoraConfig` এর এক্স্যাক্ট ট্রেইনেবল প্যারামিটার ও শতাংশ প্রিন্ট করে।

---

## 9.8 Think First

**প্রশ্ন ১:** যদি আপনি `r = 16` এবং `lora_alpha = 32` দিয়ে একটি মডেল ফাইন-টিউন করার পর ইনফারেন্সের সময় ভুল করে `alpha = 16` ব্যবহার করেন, তবে আউটপুটে কী প্রভাব পড়বে?

<details>
<summary>সমাধান দেখুন</summary>

ট্রেনিংয়ের সময় অ্যাডাপ্টারটি `s = 32 / 16 = 2.0` স্কেল ধরে শিখেছিল। ইনফারেন্সে `alpha = 16` দিলে স্কেলিং কমে `1.0` (অর্ধেক) হয়ে যাবে, ফলে অ্যাডাপ্টারের প্রভাব অর্ধেক দুর্বল হয়ে পড়বে এবং মডেল আন্ডার-অ্যাডাপ্টেড আচরণ করবে। তবে স্বস্তির বিষয় হলো, `peft` লাইব্রেরি `adapter_config.json` ফাইলে `r` ও `lora_alpha` স্বয়ংক্রিয়ভাবে সেভ করে রাখে।

</details>

**প্রশ্ন ২:** `Qwen2.5-3B` এর মতো মডেলে কি `embed_tokens` ও `lm_head` এ সাধারণত LoRA বসানো হয়, নাকি কেবল Transformer Linear লেয়ারগুলোতে? কখন `embed_tokens` আনফ্রিজ করা দরকার হয়?

<details>
<summary>সমাধান দেখুন</summary>

স্ট্যান্ডার্ড SFT-তে কেবল Attention ও MLP Linear লেয়ারগুলোতেই (`All-Linear`) LoRA বসানো হয়। তবে আপনি যদি টোকেনাইজারে **নতুন স্পেশাল টোকেন** যোগ করেন (যেমন নতুন চ্যাট টোকেন বা নতুন বাংলা ডোমেইন টোকেন), তবে নতুন টোকেনগুলোর এমবেডিং শেখাতে `modules_to_save=["embed_tokens", "lm_head"]` ব্যবহার করতে হয় (Chapter 13 ও 17-এ বিস্তারিত)।

</details>

---

## 9.9 Test and Verify

স্ক্রিপ্টটি রান করুন:

```bash
python nextgen-ft-lab/ch09_lora_from_scratch_and_peft.py
```

**Expected Output:**

```text
=== Part A: Custom LoRALinear & Merge Verification ===
LoRA Parameters (r=16) : 65,536 vs Base 4,194,304
Unmerged vs Merged Diff: 4.77e-07 (Mathematically Identical!)

=== Part B: Official PEFT LoraConfig on Qwen2.5-3B-Instruct ===

[Attention Only (q_proj, v_proj | r=8)]
trainable params: 3,686,400 || all params: 3,089,625,088 || trainable%: 0.1193

[All-Linear Attention+MLP (Recommended | r=16)]
trainable params: 29,933,568 || all params: 3,115,872,256 || trainable%: 0.9607
```

---

## 9.10 Common Mistakes and Troubleshooting

| সাধারণ ভুল / সমস্যা | কেন ঘটে | সমাধান |
|---|---|---|
| **শুধু `q_proj, v_proj` দিয়ে জটিল ডোমেইনে দুর্বল ফলাফল** | MLP লেয়ারগুলো অনেক ডোমেইন ও ভাষার প্যাটার্ন ধারণ করে; শুধু `q,v` তে ক্যাপাসিটি কম পড়ে | প্রোডাকশনে `target_modules="all-linear"` (বা সব ৭টি Attention+MLP মডিউল) ব্যবহার করুন। |
| **ভুল Module Name দেওয়া (`ValueError: Target modules not found`)** | GPT-2 তে নাম `c_attn`, Falcon এ `query_key_value`, আর Qwen2.5/Llama-তে `q_proj` | `print(model)` দিয়ে মডেলের প্রকৃত লেয়ারের নাম দেখুন অথবা PEFT-এ `target_modules="all-linear"` ব্যবহার করুন। |
| **Merged মডেলে Dropout রেখে যাচাই করা** | `train()` মোডে Dropout র‍্যান্ডমলি নিউরন বন্ধ করে, তাই Unmerged ও Merged ফলাফল মিলবে না | মার্জ ভেরিফাই ও ইনফারেন্সের আগে সবসময় `model.eval()` কল করুন। |
| **অতিরিক্ত বড় Rank (`r=256`) ছোট ডেটায় ব্যবহার** | কয়েকশ উদাহরণে বিশাল Rank দ্রুত Overfit করে এবং VRAM নষ্ট করে | ছোট ডেটাসেটে `r = 8` বা `16` দিয়ে শুরু করুন এবং Validation Loss দেখে তবেই বাড়ান। |

---

## 9.11 Experiment

`ch09_lora_from_scratch_and_peft.py` এর Part B-তে `r=64, lora_alpha=128` এবং `target_modules="all-linear"` সেট করে রান করুন। দেখুন `Qwen2.5-3B-Instruct` এ ট্রেইনেবল প্যারামিটার `~0.96%` থেকে বেড়ে `~3.7%` (`~119M`) হয় এবং অ্যাডাপ্টারের ডিস্ক সাইজ ~60 MB থেকে বেড়ে ~240 MB হয়। এভাবে যেকোনো প্রজেক্ট শুরু করার আগে ১ সেকেন্ডে আপনার প্যারামিটার বাজেট প্রাক-হিসাব করতে পারবেন।

---

## 9.12 Checkpoint

- [ ] LoRA-তে `W₀`, `A`, এবং `B` ম্যাট্রিক্সগুলোর আকার ও `requires_grad` অবস্থা কী কী?
- [ ] কেন `A` কে র‍্যান্ডম এবং `B` কে শূন্য (`Zeros`) দিয়ে ইনিশিয়ালাইজ করা হয়?
- [ ] Scaling Factor `α / r` এর কাজ কী এবং `r=16` হলে সাধারণত `α` কত রাখা হয়?
- [ ] কেন `All-Linear` (Attention + MLP) প্রায়ই শুধু `q_proj, v_proj` এর চেয়ে ভালো ফলাফল দেয়?
- [ ] LoRA-তে মার্জ করার পর কেন Inference Latency একদমই বাড়ে না?

---

## 9.13 Chapter Summary

- **LoRA** মূল প্রি-ট্রেইন্ড ওয়েট `W₀` ফ্রিজ রেখে এর সমান্তরালে দুটি লো-র‍্যাঙ্ক ম্যাট্রিক্স `A (r×k)` ও `B (d×r)` ট্রেইন করে: `h = W₀x + (α/r)B(Ax)`।
- `B = 0` ইনিশিয়ালাইজেশন নিশ্চিত করে যে ট্রেনিংয়ের শুরুতে প্রি-ট্রেইন্ড মডেলের আচরণ অক্ষত থাকে।
- **All-Linear** (`q, k, v, o, gate, up, down`) মডিউলে `r = 16, α = 32` হলো অধিকাংশ বাস্তব Fine-Tuning টাস্কের জন্য শক্তিশালী ডিফল্ট।
- কোনো নন-লিনিয়ারিটি না থাকায় ট্রেনিং শেষে `W_merged = W₀ + (α/r)BA` করে নিলে ইনফারেন্সে **Zero Overhead** পাওয়া যায়।

**পরবর্তী ধাপ:** LoRA দিয়ে আমরা একটি `3B` মডেলের স্ট্যাটিক VRAM `46 GB` থেকে `~6.2 GB` তে নামিয়ে এনেছি। কিন্তু যদি আপনি একটি **`7B`, `14B` বা `70B`** মডেলকে মাত্র একটি `16 GB` ফ্রি Colab T4 বা `24 GB` লোকাল GPU-তে ফাইন-টিউন করতে চান, তবে Frozen `W₀` এর `14 GB` বা `140 GB` ওয়েট নিজেই VRAM ভরে ফেলবে! এই শেষ দেয়ালটি ভাঙার কৌশল আমরা শিখব **Chapter 10: QLoRA and Quantization**-এ (`4-bit NF4`, `Double Quantization`, `Paged Optimizers` এবং **Diagram 6: QLoRA Architecture**)।

---

## 9.14 Additional Resources

- **LoRA Original Paper:** Hu et al. (2021), [*LoRA: Low-Rank Adaptation of Large Language Models*](https://arxiv.org/abs/2106.09685)
- **Rank-Stabilized LoRA (rsLoRA):** Kalajdzievski (2023), [*A Rank Stabilization Scaling Factor for Fine-Tuning with LoRA*](https://arxiv.org/abs/2312.03732)
- **All-Linear Target Modules Empirical Proof:** Dettmers et al. (2023), [*QLoRA: Efficient Finetuning of Quantized LLMs*](https://arxiv.org/abs/2305.14314)
- **Official Documentation:** [Hugging Face PEFT — LoRA Guide](https://huggingface.co/docs/peft/conceptual_guides/lora)
