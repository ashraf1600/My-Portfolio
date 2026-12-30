---
title: "Chapter 3: The Three Stages of LLM Development"
description: "LLM ডেভেলপমেন্টের ৩টি প্রধান ধাপ: Pre-training, Supervised Fine-Tuning (SFT), এবং Alignment & Preference Optimization। Base vs Instruct vs Chat Model পার্থক্য এবং কীভাবে Instruction-Following আচরণ তৈরি হয়।"
head:
  - - meta
    - name: keywords
      content: three stages of llm development bangla, pretraining sft alignment, base model vs instruct model vs chat model, instruction following llm, lima superficial alignment hypothesis, llm fine-tuning chapter 3
---

# Chapter 3: The Three Stages of LLM Development

## 3.1 Introduction

Chapter 2-এ আপনি দেখেছেন কীভাবে ট্রিলিয়ন টোকেনের ওপর Self-Supervised Pre-training চালিয়ে একটি **Base Model** তৈরি করা হয়। কিন্তু আপনি যদি সরাসরি সেই Base Model-কে জিজ্ঞেস করেন: *"Overfitting কাকে বলে ২ লাইনে ব্যাখ্যা করো"*, তবে এটি সুন্দর উত্তর দেওয়ার বদলে হয়তো পরের লাইনে আরও তিনটি পরীক্ষার প্রশ্ন লিখে বসবে!

কেন এমন হয়? কারণ Pre-training একটি মডেলকে কেবল **Text Continuation (বাক্য সম্পন্ন করা)** শেখায়, একজন সহায়ক **Assistant** হিসেবে নির্দেশ মানতে শেখায় না। একটি কাঁচা Base Model কে আধুনিক ChatGPT, Claude বা `Qwen2.5-Instruct` এর মতো বুদ্ধিমান ও নিরাপদ অ্যাসিস্ট্যান্টে রূপান্তর করতে তিনটি সুনির্দিষ্ট ধাপ পার করতে হয়: **Pre-training**, **Supervised Fine-Tuning (SFT)**, এবং **Alignment (Preference Optimization)**। এই অধ্যায়ে আমরা এই তিনটি ধাপ, Base বনাম Instruct বনাম Chat মডেলের পার্থক্য এবং Instruction-following আচরণ তৈরির অভ্যন্তরীণ কৌশল বিস্তারিত বুঝব।

---

## 3.2 Learning Objectives

এই অধ্যায় শেষে আপনি পারবেন:

- **Explain** LLM ডেভেলপমেন্টের তিনটি মূল ধাপ (Pre-training, SFT, Alignment) এবং প্রতিটির ডেটা ও অবজেক্টিভের পার্থক্য।
- **Analyze** কেন একটি Pre-trained Base Model সরাসরি মানুষের নির্দেশ (Instruction) অনুসরণ করতে ব্যর্থ হয়।
- **Compare** Base Model, Instruct Model এবং Chat Model (ইনপুট ফরম্যাট, আচরণ এবং উপযুক্ত ব্যবহার ক্ষেত্র)।
- **Explain** SFT কীভাবে **Superficial Alignment Hypothesis** অনুযায়ী Base Model এর ভেতরের জ্ঞানকে নির্দেশ-পালনকারী রূপে প্রকাশ করে।
- **Implement** `Qwen/Qwen2.5-3B` (Base) এবং `Qwen/Qwen2.5-3B-Instruct` (Instruct/Chat) মডেলের আচরণগত পার্থক্য হাতে-কলমে পরীক্ষা করা।

---

## 3.3 Understanding the Concept

### কেন একটি Base Model নির্দেশ (Instruction) মানে না?

একটি Base Model প্রি-ট্রেইনিংয়ের সময় ইন্টারনেটের কোটি কোটি ওয়েব পেজ, পরীক্ষার প্রশ্নপত্র, ফোরাম পোস্ট এবং বই পড়েছে। ইন্টারনেটের একটি পেজে যখন একটি প্রশ্ন লেখা থাকে, তার ঠিক নিচে সবসময় উত্তর থাকে না; অনেক সময় নিচে থাকে পরের প্রশ্নটি!

তাই Base Model-কে প্রম্পট দিলে সে কেবল **ডকুমেন্টটি স্বাভাবিকভাবে কীভাবে চলতে পারত** তা অনুমান করে:

```text
Prompt (আপনার দেওয়া ইনপুট):
"Explain overfitting in 2 sentences."

Base Model এর সম্ভাব্য আউটপুট (Document Continuation):
"Explain underfitting in 2 sentences.
Explain bias-variance tradeoff in 2 sentences.
Note: Each question carries 5 marks."

Instruct / Chat Model এর আউটপুট (Instruction Following):
"Overfitting occurs when a machine learning model memorizes training
data noise instead of learning general patterns. As a result, it
performs well on training data but poorly on unseen test data."
```

লক্ষ্য করুন: Base Model-টি মোটেও অজ্ঞ নয়; এর ওয়েটের ভেতর Overfitting সম্পর্কে পর্যাপ্ত জ্ঞান ইতিমধ্যেই আছে। কিন্তু এটি জানে না যে ব্যবহারকারী একটি **প্রশ্নপত্র বাড়াতে চায় না**, বরং একটি **সরাসরি উত্তর** আশা করছে।

---

### LLM ডেভেলপমেন্টের ৩টি ধাপ (The Three Stages)

#### Stage 1: Pre-training (জ্ঞান ও ভাষার ভিত্তি তৈরি)

Chapter 2-এ আলোচিত এই ধাপে বিপুল আনলেবেলড টেক্সটের ওপর Next-Token Prediction চালানো হয়। এর ফলাফল হলো একটি **Base Model** (যেমন `Qwen/Qwen2.5-3B`, `meta-llama/Llama-3.2-3B`)। এটি ভাষার গঠন, ফ্যাক্ট, কোড ও যুক্তির বিশাল ভাণ্ডার ধারণ করে, কিন্তু চ্যাট বা নির্দেশ পালনে পারদর্শী নয়।

#### Stage 2: Supervised Fine-Tuning — SFT (নির্দেশ মানা শেখানো)

**SFT** ধাপে Base Model-কে কয়েক হাজার থেকে কয়েক লক্ষ উচ্চমানের, কিউরেটেড `(Instruction, Ideal Response)` জোড়ার ওপর আবার ট্রেইন করা হয়। উদাহরণস্বরূপ:

```json
{
  "instruction": "Overfitting কী? ২টি সহজ বাক্যে বাংলায় ব্যাখ্যা করুন।",
  "response": "Overfitting হলো এমন একটি অবস্থা যেখানে মডেল ট্রেনিং ডেটার নয়েজসহ সব তথ্য মুখস্থ করে ফেলে। এর ফলে ট্রেনিং ডেটায় ভালো ফলাফল দিলেও নতুন অদেখা ডেটায় মডেলের পারফরম্যান্স খারাপ হয়।"
}
```

**ভেতরে কী ঘটে?** SFT-তেও গাণিতিকভাবে সেই একই Next-Token Prediction (Cross-Entropy Loss) ব্যবহৃত হয়, তবে দুটি গুরুত্বপূর্ণ পার্থক্য থাকে:
1. **Curated Distribution:** কাঁচা ইন্টারনেট ডেটার বদলে কেবল পরিচ্ছন্ন প্রশ্ন-উত্তর, কোডিং, সারাংশ ও বহু-ধাপের কথোপকথন দেখানো হয়।
2. **Completion-Only Loss (Label Masking):** বেশিরভাগ আধুনিক SFT পাইপলাইনে ব্যবহারকারীর প্রশ্নের ওপর Loss হিসাব করা হয় না; কেবল **Assistant-এর উত্তর অংশের টোকেনগুলোর** ওপর Loss হিসাব করে ওয়েট আপডেট করা হয় (Chapter 13-এ `-100` মাস্কিং কোডসহ দেখব)।

#### Stage 3: Alignment ও Preference Optimization (মানুষের পছন্দের সাথে সামঞ্জস্য)

শুধু SFT করার পর মডেল নির্দেশ মানতে শেখে, কিন্তু তখনও কিছু বড় সমস্যা থেকে যায়:
- দুটি উত্তরই ব্যাকরণগতভাবে ঠিক হতে পারে, কিন্তু একটি অনেক বেশি স্পষ্ট ও সহায়ক, আর অন্যটি অস্পষ্ট বা অপ্রাসঙ্গিকভাবে দীর্ঘ।
- মডেল ভুল তথ্য বানিয়ে বলতে পারে (Hallucination) অথবা ক্ষতিকর/অনিরাপদ প্রশ্নের উত্তর দিয়ে ফেলতে পারে।

**Alignment** ধাপে মডেলকে শুধু "একটি সঠিক উত্তর" নয়, বরং **তুলনামূলক পছন্দ (Preference)** শেখানো হয়: একই প্রম্পটের জন্য কোন উত্তরটি ভালো (**Chosen**) এবং কোন উত্তরটি খারাপ বা অনিরাপদ (**Rejected**)। **RLHF (PPO)** অথবা **DPO (Direct Preference Optimization)** এর মতো পদ্ধতি ব্যবহার করে মডেলকে **HHH নীতি (Helpful, Honest, Harmless)** অনুযায়ী টিউন করা হয় (Part VI, Chapter 21–23 এ বিস্তারিত আলোচিত হবে)।

---

### বাস্তব জীবনের উপমা (Real-World Analogy)

একজন নতুন ডাক্তার তৈরির তিনটি ধাপ কল্পনা করুন:

| LLM ধাপ | ডাক্তারের শিক্ষাজীবন | মূল অর্জন |
|---|---|---|
| **Stage 1: Pre-training** | মেডিকেল কলেজের ৫ বছর সব পাঠ্যবই পড়া | চিকিৎসা বিজ্ঞানের বিশাল জ্ঞানভাণ্ডার (Base Model) |
| **Stage 2: SFT** | সিনিয়র ডাক্তারের তত্ত্বাবধানে ইন্টার্নশিপে রোগী দেখার ফরম্যাট শেখা | কীভাবে প্রশ্ন শুনে সুশৃঙ্খল প্রেসক্রিপশন ও উত্তর দিতে হয় (Instruct Model) |
| **Stage 3: Alignment** | মেডিকেল এথিক্স, রোগীর সাথে সহানুভূতিশীল আচরণ ও নিরাপদ পরামর্শের ফিডব্যাক | সবচেয়ে নিরাপদ, সৎ ও সহায়ক উত্তর বেছে নেওয়া (Aligned Chat Model) |

---

### Instruction-Following আচরণ কীভাবে তৈরি হয়? (Superficial Alignment Hypothesis)

২০২৩ সালে Meta AI-এর বিখ্যাত **LIMA** পেপার (*Less Is More for Alignment*, Zhou et al.) একটি চমকপ্রদ প্রমাণ হাজির করে: একটি শক্তিশালী ৬৫B Base Model-কে মাত্র **১,০০০টি** অত্যন্ত উচ্চমানের কিউরেটেড ইনস্ট্রাকশন উদাহরণ দিয়ে SFT করলেই সেটি চমৎকারভাবে নির্দেশ মানতে শুরু করে!

এর পেছনের মূল ধারণাটি হলো **Superficial Alignment Hypothesis**:
- মডেলের প্রায় সমস্ত জ্ঞান, ভাষা দক্ষতা ও রিজনিং ক্ষমতা **Pre-training ধাপেই** অর্জিত হয়ে যায়।
- **SFT ও Alignment** নতুন বিশ্বজ্ঞান ঢোকানোর চেয়ে মূলত মডেলের **Style, Format এবং Output Distribution** পরিবর্তন করে, যাতে মডেল বোঝে কখন থামতে হবে (`<EOS>`), কোন টোনে কথা বলতে হবে, এবং কীভাবে প্রম্পটের উত্তর সাজাতে হবে।

::: warning গুরুত্বপূর্ণ সীমাবদ্ধতা
Superficial Alignment Hypothesis বলে না যে SFT বা Fine-Tuning কোনো নতুন ডোমেইন প্যাটার্ন শেখাতে পারে না। বরং এটি সতর্ক করে যে Pre-training এ যে তথ্য একদমই নেই, কেবল অল্প SFT উদাহরণ দিয়ে মডেলকে তা নির্ভরযোগ্যভাবে "মুখস্থ" করানো কঠিন; ডায়নামিক তথ্যের জন্য RAG প্রয়োজন (Chapter 5-এ বিস্তারিত তুলনা দেখব)।
:::

---

### Base Model vs Instruct Model vs Chat Model

| বৈশিষ্ট্য | Base Model | Instruct Model | Chat Model |
|---|---|---|---|
| **ট্রেনিং ধাপ** | শুধু Stage 1 (Pre-training) | Stage 1 + Stage 2 (SFT) | Stage 1 + Stage 2 + Stage 3 (Alignment / Multi-turn) |
| **প্রধান কাজ** | Text / Document Continuation | একক নির্দেশ পালন (Single-turn Tasks) | বহু-ধাপের সংলাপ (Multi-turn Conversation + System Role) |
| **ইনপুট ফরম্যাট** | সাধারণ Raw Text | Instruction Template (যেমন Alpaca ফরম্যাট) | Structured Chat Template (`system`, `user`, `assistant`, `<|im_end|>`) |
| **Safety ও Tone** | কোনো সেফটি ফিল্টার নেই | মাঝারি (SFT ডেটার ওপর নির্ভরশীল) | উচ্চ (RLHF / DPO দিয়ে নিরাপদ ও সহায়ক) |
| **Hugging Face উদাহরণ** | `Qwen/Qwen2.5-3B`, `Llama-3.2-3B` | `mistralai/Mistral-7B-Instruct-v0.3` | `Qwen/Qwen2.5-3B-Instruct`, `Llama-3.2-3B-Instruct` |
| **কখন Fine-Tuning এর বেস হিসেবে নেবেন** | Continued Pre-training (DAPT) বা একদম নতুন ফরম্যাট তৈরি করতে | নির্দিষ্ট টাস্ক বা ডোমেইন SFT করতে | চ্যাটবট, বাংলা টিউটর বা কাস্টম অ্যাসিস্ট্যান্ট বানাতে (খুব কম ডেটায় দ্রুত কাজ করে) |

::: info Naming Note (বাস্তব ইন্ডাস্ট্রি কনভেনশন)
বাস্তবে অনেক আধুনিক মডেল ফ্যামিলি (যেমন `Qwen2.5-3B-Instruct` বা `Llama-3.2-3B-Instruct`) নামের শেষে `-Instruct` রাখলেও এগুলো আসলে **SFT + Multi-turn Chat + Alignment** তিনটি ধাপই সম্পন্ন করা পূর্ণাঙ্গ **Chat/Instruct Model**। তাই কোনো মডেল বেছে নেওয়ার আগে সবসময় এর Hugging Face **Model Card** ও `chat_template` পরীক্ষা করা জরুরি।
:::

---

## 3.4 Architecture or Workflow

### Diagram 2: Supervised Fine-Tuning (SFT) Pipeline

```mermaid
flowchart LR
    A["Pre-trained Base Model<br/>(Document Continuation)"] --> D["SFT Training Loop<br/>(Causal LM + Label Masking)"]
    B["Curated Instruction Dataset<br/>(Prompt + Ideal Response)"] --> C["Chat Template Formatting<br/>System / User / Assistant + EOS"]
    C --> D
    D -->|"Compute Loss Only on<br/>Assistant Response Tokens"| E["SFT / Instruct Model<br/>(Follows Instructions & Stops at EOS)"]
```

**ডায়াগ্রাম ২ ব্যাখ্যা:** SFT পাইপলাইনে একটি প্রি-ট্রেইন্ড Base Model এবং কিউরেটেড `(Prompt, Response)` ডেটাসেট নেওয়া হয়। প্রথমে Chat Template ও স্পেশাল টোকেন (`EOS` সহ) দিয়ে ডেটা ফরম্যাট করা হয়। এরপর ট্রেনিং লুপে কেবল অ্যাসিস্ট্যান্টের উত্তরের অংশে Loss হিসাব করে মডেলের ওয়েট আপডেট করা হয়, যার ফলে মডেল নির্দেশ মেনে উত্তর দিতে এবং সঠিক জায়গায় থামতে শেখে।

---

### Diagram 3: Complete LLM Training and Alignment Lifecycle

```mermaid
flowchart TD
    subgraph S1["Stage 1: Pre-training"]
        D1["Trillions of Unlabeled Tokens<br/>(Web, Code, Books, Papers)"] --> T1["Self-Supervised Next-Token Prediction<br/>(Massive GPU Cluster)"]
        T1 --> M1["Base Model<br/>e.g. Qwen2.5-3B"]
    end

    subgraph S2["Stage 2: Supervised Fine-Tuning (SFT)"]
        D2["10k - 1M Curated Pairs<br/>(Instruction -> Ideal Response)"] --> T2["Supervised Fine-Tuning<br/>(Chat Template + Response Loss)"]
        M1 --> T2
        T2 --> M2["SFT / Instruct Model<br/>(Structured Instruction Following)"]
    end

    subgraph S3["Stage 3: Alignment & Preference Optimization"]
        D3["Human / AI Preference Data<br/>(Prompt, Chosen, Rejected)"] --> T3["RLHF (Reward Model + PPO)<br/>or Direct Preference Optimization (DPO)"]
        M2 --> T3
        T3 --> M3["Aligned Chat Model<br/>e.g. Qwen2.5-3B-Instruct<br/>(Helpful, Honest, Harmless)"]
    end
```

**ডায়াগ্রাম ৩ ব্যাখ্যা:** এটি একটি আধুনিক LLM তৈরির সম্পূর্ণ ৩-ধাপের জীবনচক্র। Stage 1-এ ট্রিলিয়ন আনলেবেলড টোকেন থেকে সাধারণ জ্ঞানের **Base Model** তৈরি হয়। Stage 2-এ কিউরেটেড ইনস্ট্রাকশন ডেটা দিয়ে **SFT Model** তৈরি হয়, যা ফরম্যাট ও নির্দেশ বুঝতে শেখে। সবশেষে Stage 3-এ `Chosen` বনাম `Rejected` প্রেফারেন্স ডেটার ওপর RLHF বা DPO চালিয়ে চূড়ান্ত নিরাপদ ও মানসম্পন্ন **Aligned Chat Model** তৈরি করা হয়।

---

## 3.5 Mathematical Foundation

তিনটি ধাপের মূল গাণিতিক পার্থক্য লুকিয়ে আছে **কোন টোকেনের ওপর এবং কী অবজেক্টিভে Loss হিসাব হচ্ছে** তার মধ্যে:

### ১. Stage 1 (Pre-training) Objective
পুরো ডকুমেন্টের সব `T` টি টোকেনের ওপর Loss হিসাব হয়:

```text
L_pretrain(θ) = -(1 / T) × ∑_{t=1}^{T} ln P_θ(xₜ | x_{<t})
```

### ২. Stage 2 (SFT with Completion Masking) Objective
ইনপুট যদি হয় Prompt `p = (p₁, ..., pₘ)` এবং উত্তর হয় Response `r = (r₁, ..., rₙ)`, তবে Prompt টোকেনগুলো মাস্ক করে কেবল Response টোকেন `r` এর ওপর Loss হিসাব করা হয়:

```text
L_SFT(θ) = -(1 / n) × ∑_{j=1}^{n} ln P_θ(rⱼ | p, r_{<j})
```

এখানে লক্ষ্য করুন: মডেল `p` (প্রশ্ন) পুরোটা কনটেক্সট হিসেবে দেখে, কিন্তু প্রশ্ন মুখস্থ করার জন্য কোনো গ্র্যাডিয়েন্ট আপডেট হয় না; পুরো শিখন ক্ষমতা ব্যয় হয় সঠিক উত্তর `r` তৈরি করতে।

### ৩. Stage 3 (Preference Alignment Intuition) Objective
একই প্রম্পট `p` এর জন্য ভালো উত্তর `y_w` (Chosen / Winner) এবং খারাপ উত্তর `y_l` (Rejected / Loser) দেওয়া থাকলে Alignment মডেলকে শেখায়:

```text
P_θ(y_w | p)  >>  P_θ(y_l | p)
```

অর্থাৎ মডেলের প্যারামিটার এমনভাবে অ্যাডজাস্ট করা হয় যেন `Chosen` উত্তরের সম্ভাবনা বাড়ে এবং `Rejected` উত্তরের সম্ভাবনা কমে, কিন্তু মডেল যেন তার মূল SFT জ্ঞান হারিয়ে না ফেলে (যাকে **KL Divergence Penalty** দিয়ে নিয়ন্ত্রণ করা হয়; Chapter 22 ও 23-এ এর পূর্ণাঙ্গ ডেরিভেশন দেখব)।

---

## 3.6 Practical Implementation

এখন আমরা বাস্তবে একই `Qwen2.5-3B` ফ্যামিলির দুটি মডেল (**Base Model** বনাম **Instruct/Chat Model**) একই প্রম্পটে চালিয়ে দেখব কেন SFT ও Alignment এতটা আমূল পরিবর্তন আনে।

নিচের কোডটি `nextgen-ft-lab/ch03_base_vs_instruct.py` নামে সেভ করুন:

```python
# nextgen-ft-lab/ch03_base_vs_instruct.py
import gc
import torch
from transformers import AutoTokenizer, AutoModelForCausalLM

PROMPT = "Explain overfitting in machine learning in 2 simple sentences."
device = "cuda" if torch.cuda.is_available() else "cpu"
dtype = torch.bfloat16 if (device == "cuda" and torch.cuda.is_bf16_supported()) else torch.float32

def run_generation(model_id: str, use_chat_template: bool):
    print("=" * 72)
    print(f"Model: {model_id} | Chat Template: {use_chat_template}")
    print("=" * 72)

    tokenizer = AutoTokenizer.from_pretrained(model_id)
    model = AutoModelForCausalLM.from_pretrained(
        model_id,
        torch_dtype=dtype,
        device_map="auto" if device == "cuda" else None,
    )
    model.eval()

    if use_chat_template:
        messages = [
            {"role": "system", "content": "You are a concise ML educator."},
            {"role": "user", "content": PROMPT},
        ]
        formatted_prompt = tokenizer.apply_chat_template(
            messages, tokenize=False, add_generation_prompt=True
        )
    else:
        formatted_prompt = PROMPT

    print(f"[Formatted Input]\n{formatted_prompt}\n")
    inputs = tokenizer(formatted_prompt, return_tensors="pt").to(model.device)

    with torch.no_grad():
        output_ids = model.generate(
            **inputs,
            max_new_tokens=90,
            do_sample=False,  # Deterministic (Greedy) decoding for fair comparison
            pad_token_id=tokenizer.eos_token_id,
        )

    # কেবল নতুন জেনারেট হওয়া টোকেনগুলো ডিকোড করা
    new_tokens = output_ids[0][inputs["input_ids"].shape[1]:]
    response = tokenizer.decode(new_tokens, skip_special_tokens=True)
    print(f"[Model Output]\n{response.strip()}\n")

    # পরবর্তী মডেল লোডের আগে GPU VRAM মুক্ত করা
    del model
    gc.collect()
    if torch.cuda.is_available():
        torch.cuda.empty_cache()

if __name__ == "__main__":
    # ১. Stage 1 Base Model (Raw text continuation)
    run_generation("Qwen/Qwen2.5-3B", use_chat_template=False)

    # ২. Stage 1 + 2 + 3 Aligned Instruct/Chat Model
    run_generation("Qwen/Qwen2.5-3B-Instruct", use_chat_template=True)
```

::: info হার্ডওয়্যার নোট
এই কোডটি পর্যায়ক্রমে একটির পর একটি মডেল লোড করে এবং `gc.collect()` ও `torch.cuda.empty_cache()` দিয়ে VRAM খালি করে, ফলে একটি `16GB` ফ্রি Google Colab T4 GPU-তেই নিরাপদে চলে। আরও দ্রুত ও কম র‍্যামে চালাতে চাইলে `3B` এর বদলে `Qwen/Qwen2.5-0.5B` বনাম `Qwen/Qwen2.5-0.5B-Instruct` দিয়েও একই পার্থক্য দেখতে পারবেন।
:::

---

## 3.7 Understanding the Code

- `tokenizer.apply_chat_template(..., add_generation_prompt=True)`: Instruct/Chat মডেলগুলো নির্দিষ্ট স্পেশাল টোকেন (`<|im_start|>user\n...<|im_end|>\n<|im_start|>assistant\n`) দিয়ে ট্রেইন করা হয়। `add_generation_prompt=True` দিলে শেষে `<|im_start|>assistant\n` যুক্ত হয়, যা মডেলকে সংকেত দেয় "এখন তোমার উত্তর দেওয়ার পালা"।
- `do_sample=False`: র‍্যান্ডম স্যাম্পলিং বন্ধ রেখে Greedy Decoding ব্যবহার করা হয়েছে, যাতে প্রতিবার রান করলে Base বনাম Instruct মডেলের আচরণগত পার্থক্য স্থিরভাবে তুলনা করা যায়।
- `output_ids[0][inputs["input_ids"].shape[1]:]`: `model.generate()` প্রম্পটসহ পুরো সিকোয়েন্স রিটার্ন করে; এই স্লাইসিং দিয়ে কেবল নতুন তৈরি হওয়া উত্তরটুকু আলাদা করা হয়েছে।
- `del model` + `torch.cuda.empty_cache()`: দুটি ৩B মডেল একসাথে GPU-তে রাখলে ১২GB+ VRAM লেগে যেত; প্রথমটি মুক্ত করে দ্বিতীয়টি লোড করায় ৬GB VRAM-এই কাজ হয়ে যায়।

---

## 3.8 Think First

**প্রশ্ন ১:** যদি আপনি `Qwen/Qwen2.5-3B-Instruct` মডেলকে `apply_chat_template()` ছাড়াই শুধু কাঁচা টেক্সট (Raw Prompt) পাঠান, তবে কী সমস্যা হতে পারে?

<details>
<summary>সমাধান দেখুন</summary>

মডেলটি ChatML স্পেশাল টোকেন (`<|im_start|>user`, `<|im_start|>assistant`) দেখে উত্তর দেওয়া শুরু ও `<|im_end|>` দেখে থামা শিখেছে। Chat Template বাদ দিয়ে কাঁচা টেক্সট দিলে মডেল বুঝতে বিভ্রান্ত হতে পারে যে ইউজারের ইনপুট শেষ হয়েছে কিনা; ফলে এটি উত্তর দেওয়ার বদলে ইউজারের প্রম্পটটিকেই আরও লম্বা করতে পারে অথবা দুর্বল ফরম্যাটে উত্তর দিতে পারে।

</details>

**প্রশ্ন ২:** আপনি একটি বাংলা মেডিকেল টেক্সটবুকের ৫০,০০০ পৃষ্ঠা পড়ে মডেলের মধ্যে নতুন বাংলা মেডিকেল ভোকাবুলারি ও কনসেপ্ট বাড়াতে চান (কোনো Q&A জোড়া নেই, শুধু প্রবন্ধ)। আপনার কোন মডেল থেকে শুরু করা উচিত এবং এটি কোন ধাপের কাছাকাছি?

<details>
<summary>সমাধান দেখুন</summary>

এ ক্ষেত্রে **Base Model** (যেমন `Qwen/Qwen2.5-3B`) থেকে শুরু করে **Continued Pre-training / Domain-Adaptive Pre-Training (DAPT)** চালানো সবচেয়ে কার্যকর (Chapter 6-এ বিস্তারিত)। এরপর ডোমেইন-অ্যাডাপ্টেড সেই মডেলটির ওপর কিউরেটেড বাংলা মেডিকেল Q&A দিয়ে SFT করলে সেরা ফল পাওয়া যায়।

</details>

**প্রশ্ন ৩:** SFT মডেল ইতিমধ্যেই প্রশ্নের উত্তর দিতে পারে; তবে বড় ল্যাবগুলো কেন অতিরিক্ত সময় ও ডেটা খরচ করে Stage 3 (Alignment) করে?

<details>
<summary>সমাধান দেখুন</summary>

SFT কেবল মডেলকে "সঠিক উদাহরণ নকল করতে" শেখায়, কিন্তু মডেলকে স্পষ্টভাবে শেখায় না **কোন ধরনের উত্তর এড়িয়ে চলতে হবে** (যেমন ক্ষতিকর নির্দেশ, পক্ষপাতদুষ্ট মন্তব্য, অতিরিক্ত বাচালতা বা হ্যালুসিনেশন)। Stage 3 (RLHF/DPO) সরাসরি `Chosen` বনাম `Rejected` তুলনার মাধ্যমে এই সূক্ষ্ম গুণগত পার্থক্য ও নিরাপত্তা নিশ্চিত করে।

</details>

---

## 3.9 Test and Verify

স্ক্রিপ্টটি রান করুন:

```bash
python nextgen-ft-lab/ch03_base_vs_instruct.py
```

**Expected Output (সম্ভাব্য আউটপুট):**

```text
========================================================================
Model: Qwen/Qwen2.5-3B | Chat Template: False
========================================================================
[Formatted Input]
Explain overfitting in machine learning in 2 simple sentences.

[Model Output]
Explain underfitting in machine learning in 2 simple sentences.
Explain the bias-variance tradeoff in machine learning in 2 simple sentences.
What is cross-validation and why is it used?

========================================================================
Model: Qwen/Qwen2.5-3B-Instruct | Chat Template: True
========================================================================
[Formatted Input]
<|im_start|>system
You are a concise ML educator.<|im_end|>
<|im_start|>user
Explain overfitting in machine learning in 2 simple sentences.<|im_end|>
<|im_start|>assistant

[Model Output]
Overfitting happens when a machine learning model learns the noise and
specific details of the training data too closely rather than general
patterns. As a result, it achieves high accuracy on training data but
performs poorly on new, unseen data.
```

*(একই ৩B প্যারামিটার আর্কিটেকচার হওয়া সত্ত্বেও শুধু SFT ও Alignment এর কারণে আচরণের আকাশ-পাতাল পার্থক্যটি স্পষ্টভাবে চোখে পড়ছে।)*

---

## 3.10 Common Mistakes and Troubleshooting

| সাধারণ ভুল / সমস্যা | কেন ঘটে | সমাধান |
|---|---|---|
| **Base Model-কে চ্যাটবট হিসেবে ডিপ্লয় করা** | প্রি-ট্রেইন্ড মডেল নির্দেশ অনুসরণে ট্রেইন করা নয় | সরাসরি চ্যাট বা RAG অ্যাপে সবসময় `-Instruct` বা `-Chat` ভ্যারিয়েন্ট ব্যবহার করুন। |
| **Instruct মডেলে ভুল Chat Template** | Llama 3 এর টেমপ্লেট Qwen2.5-এ বা হাতে স্ট্রিং জোড়া দেওয়া | সর্বদা `tokenizer.apply_chat_template()` ব্যবহার করুন, ম্যানুয়াল স্ট্রিং কনক্যাটেনেশন এড়িয়ে চলুন। |
| **Base Model-এ `apply_chat_template()` কল করা** | অনেক Base মডেলের টোকেনাইজারে `chat_template` ডিফাইন করা থাকে না (`ValueError`) | Base মডেলে কাঁচা টেক্সট বা Few-shot প্রম্পট দিন; অথবা SFT করার সময় নিজে স্ট্যান্ডার্ড ChatML টেমপ্লেট সেট করুন। |
| **SFT ডেটায় শুধু পরিমাণ বাড়ানো, মান না দেখা** | নোংরা বা অসংগত SFT ডেটা মডেলের প্রি-ট্রেইন্ড ক্ষমতাকেও নষ্ট করে | LIMA নীতির আলোকে হাজার হাজার নোংরা উদাহরণের চেয়ে কম সংখ্যক কিন্তু অত্যন্ত পরিচ্ছন্ন ও নির্ভুল ডেটা তৈরি করুন। |

---

## 3.11 Experiment

**Few-Shot Prompting দিয়ে Base Model কে সাময়িকভাবে নিয়ন্ত্রণ করা:**

1. `ch03_base_vs_instruct.py` তে `Qwen/Qwen2.5-3B` (Base Model) এর জন্য `PROMPT` পরিবর্তন করে নিচের ২টি উদাহরণযুক্ত (2-Shot) প্রম্পট দিন:
   ```python
   PROMPT = (
       "Q: What is a token?\nA: A token is a basic unit of text processed by an LLM.\n\n"
       "Q: What is a GPU?\nA: A GPU is a processor optimized for parallel matrix math.\n\n"
       "Q: Explain overfitting in 1 sentence.\nA:"
   )
   ```
2. রান করে দেখুন Base Model এবার সুন্দরভাবে `A:` প্যাটার্ন অনুসরণ করে উত্তর দিচ্ছে!
3. **শিক্ষা:** Few-shot উদাহরণ দিয়ে Base Model থেকেও কাজ আদায় করা যায়, কিন্তু এতে প্রতিবার প্রম্পটে অনেক টোকেন নষ্ট হয় এবং মডেল `Q:` লিখে নিজেই পরের প্রশ্ন শুরু করে দিতে পারে। SFT এই সীমাবদ্ধতা চিরতরে দূর করে।

---

## 3.12 Checkpoint

- [ ] Base Model কেন সরাসরি প্রশ্নের উত্তর না দিয়ে অনেক সময় নতুন প্রশ্ন জেনারেট করে?
- [ ] Pre-training, SFT এবং Alignment এই তিন ধাপের ডেটা ফরম্যাট ও লক্ষ্য কী?
- [ ] SFT-তে কেন Prompt অংশ মাস্ক করে শুধু Response অংশে Loss হিসাব করা হয়?
- [ ] Superficial Alignment Hypothesis (LIMA) আমাদের ডেটা কোয়ালিটি সম্পর্কে কী শেখায়?
- [ ] কখন Base Model আর কখন Instruct/Chat Model থেকে Fine-Tuning শুরু করা উচিত?

---

## 3.13 Chapter Summary

- একটি প্রোডাকশন-রেডি চ্যাট LLM তিনটি ধাপে তৈরি হয়: **Stage 1: Pre-training** (জ্ঞান ও ভাষা -> Base Model), **Stage 2: SFT** (নির্দেশ ও ফরম্যাট -> Instruct Model), এবং **Stage 3: Alignment** (নিরাপত্তা ও মানুষের পছন্দ -> Aligned Chat Model)।
- **Base Model** ডকুমেন্ট কন্টিনিউয়েশন করে, তাই এটি সরাসরি ইনস্ট্রাকশন অনুসরণে নির্ভরযোগ্য নয়।
- **SFT** কিউরেটেড `(Prompt, Response)` ও **Chat Template** এর মাধ্যমে Base Model এর ভেতরের জ্ঞানকে সুশৃঙ্খল ও নির্দেশ-পালনকারী রূপে রূপান্তর করে।
- **Alignment (RLHF / DPO)** `Chosen` বনাম `Rejected` তুলনার মাধ্যমে মডেলকে আরও সহায়ক, সৎ এবং নিরাপদ করে তোলে।

**পরবর্তী ধাপ:** Part I (LLM ও ট্রেনিং ফাউন্ডেশন) এখানেই শেষ হলো! Part II-এর প্রথম অধ্যায় **Chapter 4: What Is Fine-Tuning?** এ আমরা গভীরভাবে বুঝব Fine-Tuning কখন ও কীভাবে মডেলের ডোমেইন, টাস্ক ও আচরণ বদলায়, এবং **Catastrophic Forgetting**, **Overfitting** ও **Underfitting** কী।

---

## 3.14 Additional Resources

- **InstructGPT (3-Stage RLHF Foundation):** Ouyang et al. (2022), [*Training language models to follow instructions with human feedback*](https://arxiv.org/abs/2203.02155)
- **Superficial Alignment Hypothesis (LIMA):** Zhou et al. (2023), [*LIMA: Less Is More for Alignment*](https://arxiv.org/abs/2305.11206)
- **Direct Preference Optimization (DPO):** Rafailov et al. (2023), [*Direct Preference Optimization: Your Language Model is Secretly a Reward Model*](https://arxiv.org/abs/2305.18290)
- **Official Documentation:** [Hugging Face Chat Templates Guide](https://huggingface.co/docs/transformers/main/en/chat_templating) এবং [Qwen2.5 Model Family Docs](https://qwen.readthedocs.io/en/latest/)
