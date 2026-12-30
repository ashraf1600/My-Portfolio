---
title: "Chapter 6: Types of Fine-Tuning"
description: "Fine-Tuning এর সব ধরনের সম্পূর্ণ বাংলা গাইড: Full Fine-Tuning, Partial Fine-Tuning, SFT, Instruction Fine-Tuning, DAPT, TAPT, Continued Pre-Training, Preference Fine-Tuning এবং Multi-Task Fine-Tuning।"
head:
  - - meta
    - name: keywords
      content: types of fine-tuning llm bangla, full fine-tuning vs partial fine-tuning, dapt tapt continued pretraining, instruction fine-tuning sft, preference fine-tuning multi-task, llm fine-tuning chapter 6
---

# Chapter 6: Types of Fine-Tuning

## 6.1 Introduction

আগের অধ্যায়ে আপনি শিখেছেন কখন Fine-Tuning বেছে নেবেন আর কখন RAG বা Prompt Engineering যথেষ্ট। কিন্তু বাস্তবে "Fine-Tuning" কোনো একটি মাত্র পদ্ধতি নয়। আপনি যখন পেপার, ব্লগ বা ইন্টারভিউতে শোনেন কেউ বলছেন **Full Fine-Tuning**, কেউ বলছেন **DAPT/TAPT**, কেউ বলছেন **Instruction Fine-Tuning**, আবার কেউ বলছেন **Preference Fine-Tuning**, তখন প্রথমে সবগুলো গুলিয়ে যাওয়া খুব স্বাভাবিক।

এই বিভ্রান্তি দূর করার সবচেয়ে সহজ উপায় হলো একটি স্পষ্ট কাঠামো: Fine-Tuning-কে মূলত **দুটি আলাদা অক্ষে (Two Orthogonal Axes)** ভাগ করা হয়। প্রথম অক্ষটি বলে **মডেলের কতগুলো প্যারামিটার আপডেট করা হচ্ছে** (`Full`, `Partial`, `PEFT`), আর দ্বিতীয় অক্ষটি বলে **কোন ধরনের ডেটা ও অবজেক্টিভ ব্যবহার করে শেখানো হচ্ছে** (`CPT/DAPT/TAPT`, `SFT/Instruction/Multi-Task`, `Preference`)। এই অধ্যায়ে আমরা প্রতিটি ধরনকে বাস্তব উদাহরণ, **Full Fine-Tuning Architecture ডায়াগ্রাম** এবং PyTorch ইমপ্লিমেন্টেশনসহ বিস্তারিত বুঝব।

---

## 6.2 Learning Objectives

এই অধ্যায় শেষে আপনি পারবেন:

- **Classify** Fine-Tuning এর ৯টি ধরনকে Parameter-Update অক্ষ ও Data/Objective অক্ষ অনুযায়ী।
- **Explain** Full Fine-Tuning এর অভ্যন্তরীণ আর্কিটেকচার এবং কেন এতে বিশাল GPU VRAM ও কম্পিউট খরচ লাগে।
- **Distinguish** Continued Pre-Training (CPT), Domain-Adaptive Pre-Training (DAPT) এবং Task-Adaptive Pre-Training (TAPT) এর মধ্যে পার্থক্য।
- **Compare** SFT, Instruction Fine-Tuning, Multi-Task Fine-Tuning এবং Preference Fine-Tuning বাস্তব উদাহরণসহ।
- **Implement** PyTorch-এ `requires_grad` ব্যবহার করে `Qwen2.5-3B-Instruct` মডেলের Full vs Partial Fine-Tuning (Layer Freezing) প্যারামিটার ও VRAM তুলনা করা।

---

## 6.3 Understanding the Concept

### দুটি অক্ষ: কীভাবে সব ধরন একসাথে কাজ করে?

যেকোনো Fine-Tuning প্রজেক্টে আপনাকে আসলে দুটি আলাদা প্রশ্নের উত্তর দিতে হয়:
1. **Parameter Axis (কতটা ওয়েট বদলাবেন?):** সব ১০০% ওয়েট (**Full Fine-Tuning**), কিছু নির্দিষ্ট লেয়ার (**Partial Fine-Tuning**), নাকি অতি ক্ষুদ্র অতিরিক্ত অ্যাডাপ্টার (**PEFT / LoRA**, যা Part III-এ শিখব)?
2. **Data & Objective Axis (কীভাবে শেখাবেন?):** আনলেবেলড ডোমেইন টেক্সটে (**CPT / DAPT / TAPT**), লেবেলড প্রশ্ন-উত্তরে (**SFT / Instruction / Multi-Task**), নাকি `Chosen` বনাম `Rejected` তুলনায় (**Preference Fine-Tuning**)?

::: tip গুরুত্বপূর্ণ বোঝাপড়া
এই দুটি অক্ষ একে অপরের সাথে যেকোনোভাবে মিলিয়ে ব্যবহার করা যায়! যেমন: আপনি **Instruction Fine-Tuning** করতে পারেন **Full Fine-Tuning** দিয়ে (বড় GPU ক্লাস্টারে), আবার ঠিক একই **Instruction Fine-Tuning** করতে পারেন **QLoRA (PEFT)** দিয়ে (১টি ফ্রি Colab T4 GPU-তে)।
:::

---

### অক্ষ ১: কতগুলো প্যারামিটার আপডেট হচ্ছে?

#### ১. Full Fine-Tuning (১০০% প্যারামিটার আপডেট)
**Full Fine-Tuning** হলো সেই পদ্ধতি যেখানে Pre-trained মডেলের **প্রতিটি লেয়ারের প্রতিটি ওয়েট** (Token Embeddings, সব Attention Projection, সব Feed-Forward MLP এবং LM Head) ব্যাকপ্রোপাগেশনের মাধ্যমে আপডেট করা হয়।

- **বাস্তব উদাহরণ:** `Qwen2.5-3B` এর পুরো `3.09B` প্যারামিটারকেই নতুন করে আপডেট করে একটি সম্পূর্ণ নতুন `6 GB` মডেল চেকপয়েন্ট তৈরি করা।
- **সুবিধা:** সর্বোচ্চ শেখার ক্ষমতা (Maximum Expressive Capacity); বড় ডেটাসেট (১ লাখ+ উদাহরণ বা বিলিয়ন টোকেন) থাকলে গভীর পরিবর্তন আনা সম্ভব।
- **সীমাবদ্ধতা:** বিশাল GPU VRAM প্রয়োজন (মডেলের ওয়েট + গ্রেডিয়েন্ট + AdamW স্টেট মিলে প্রতি প্যারামিটারে ~16–18 bytes); **Catastrophic Forgetting** এর ঝুঁকি সবচেয়ে বেশি; প্রতিটি টাস্কের জন্য আলাদা করে পুরো `6 GB` মডেল কপি সেভ করতে হয়।

#### ২. Partial Fine-Tuning / Layer Freezing (নির্দিষ্ট লেয়ার আপডেট)
এতে মডেলের নিচের দিকের লেয়ারগুলোকে (যেগুলো সাধারণ ব্যাকরণ ও মৌলিক ভাষা বোঝে) **Freeze (`requires_grad = False`)** করে দেওয়া হয়, এবং কেবল ওপরের কয়েকটি Transformer লেয়ার অথবা `lm_head` কে ট্রেইন করা হয়।

- **বাস্তব উপমা:** একটি বহুতল ভবনের নিচের ২০ তলার ভিত্তি অক্ষত রেখে কেবল ওপরের ৩–৪ তলাকে নতুন অফিসের প্রয়োজন অনুযায়ী রেনোভেট করা।
- **উদাহরণ:** `Qwen2.5-3B` এর মোট ৩৬টি লেয়ারের মধ্যে প্রথম ৩০টি লেয়ার ফ্রিজ করে কেবল শেষ ৬টি লেয়ার (`layers.30` থেকে `layers.35`) ফাইন-টিউন করা।
- **সুবিধা:** Full FT এর তুলনায় কম VRAM, দ্রুত ট্রেনিং এবং নিচের সাধারণ ভাষা-জ্ঞান সুরক্ষিত থাকে।
- **সীমাবদ্ধতা:** সাধারণত আধুনিক **LoRA/QLoRA (PEFT)** এর চেয়ে কম কার্যকর, কারণ অনেক সময় নিচের ও মাঝের Attention লেয়ারেও সূক্ষ্ম অ্যাডাপ্টেশন দরকার হয়।

---

### অক্ষ ২: ডেটা ও ট্রেনিং অবজেক্টিভ অনুযায়ী ৭টি ধরন

#### ৩. Supervised Fine-Tuning (SFT)
সবচেয়ে বিস্তৃত লেবেলড ফাইন-টিউনিং ক্যাটাগরি। এতে প্রতিটি ইনপুটের সাথে মানুষের (বা উচ্চমানের সিস্টেমের) তৈরি একটি নির্দিষ্ট কাঙ্ক্ষিত আউটপুট `(x, y)` দেওয়া থাকে।
- **উদাহরণ:** ইনপুট = `"বাংলা ই-কমার্স রিভিউ"`, আউটপুট = `'{"sentiment": "positive", "rating": 5}'`।
- **কখন ব্যবহার করবেন:** যখন আপনার কাছে স্পষ্ট Input-Output জোড়া আছে।

#### ৪. Instruction Fine-Tuning
এটি SFT-এর একটি বিশেষ রূপ, যেখানে ডেটাসেটে কেবল একটি টাস্কের ইনপুট-আউটপুট নয়, বরং প্রাকৃতিক ভাষায় লেখা স্পষ্ট **Instruction (নির্দেশনা)** যুক্ত থাকে (যেমন FLAN বা Alpaca ডেটাসেট)।
- **উদাহরণ:**
  - `Instruction:` `"নিচের অনুচ্ছেদটি ২টি বুলেট পয়েন্টে বাংলায় সারাংশ করো।"`
  - `Input:` `"...দীর্ঘ টেক্সট..."`
  - `Output:` `"- পয়েন্ট ১\n- পয়েন্ট ২"`
- **মূল শক্তি:** নানা ধরনের নির্দেশনায় ট্রেইন হওয়ায় মডেলটি এমন নতুন নির্দেশও (Zero-shot Instruction) অনুসরণ করতে পারে, যা ট্রেনিং ডেটায় হুবহু ছিল না।

#### ৫. Continued Pre-Training (CPT)
Stage 1 Pre-training শেষ হওয়ার পর **Base Model**-কে আবার কয়েক বিলিয়ন থেকে শ'খানেক বিলিয়ন আনলেবেলড টেক্সট টোকেনের ওপর Self-Supervised Next-Token Prediction এ ট্রেইন চালিয়ে যাওয়াকে **Continued Pre-Training** বলে।
- **উদাহরণ:** ইংরেজি-প্রধান একটি Base Model-কে ৫০ বিলিয়ন পরিচ্ছন্ন বাংলা টেক্সটের ওপর CPT করে শক্তিশালী বাংলা ফাউন্ডেশন মডেল তৈরি করা, অথবা Context Window `8K` থেকে `32K`-তে বাড়ানো।
- **কখন ব্যবহার করবেন:** নতুন ভাষা যোগ করতে বা বিশাল নতুন জ্ঞানভিত্তি তৈরি করতে (তবে এতে বড় GPU ক্লাস্টার লাগে)।

#### ৬. Domain-Adaptive Pre-Training (DAPT)
Gururangan et al. (2020)-এর *"Don't Stop Pretraining"* পেপারে জনপ্রিয় হওয়া এই পদ্ধতিটি হলো মাঝারি স্কেলের **Domain-Specific Continued Pre-training**। এখানে কোনো Q&A লেবেল লাগে না; কেবল আপনার নির্দিষ্ট ডোমেইনের (যেমন মেডিকেল জার্নাল, আইনি দলিল বা টেলিকম ডকুমেন্টেশন) আনলেবেলড টেক্সটে মডেলকে আরও ট্রেইন করা হয়।
- **উদাহরণ:** বাংলাদেশের স্বাস্থ্য ও ফার্মাকোলজি সংক্রান্ত ১০০ MB আনলেবেলড বাংলা ও ইংরেজি নিবন্ধ দিয়ে Base Model-কে DAPT করা, যাতে মডেল মেডিকেল পরিভাষার ডিস্ট্রিবিউশন ভালো বোঝে।

#### ৭. Task-Adaptive Pre-Training (TAPT)
**TAPT** হলো DAPT-এর চেয়েও সূক্ষ্ম ও সংকীর্ণ একটি আনলেবেলড ধাপ। এখানে পুরো বিস্তৃত ডোমেইনের বদলে কেবল **আপনার নির্দিষ্ট টাস্কের আনলেবেলড ইনপুট টেক্সটগুলোর** ওপরই অল্প সময়ের জন্য Self-Supervised ট্রেনিং চালানো হয়, তারপর লেবেলড SFT করা হয়।
- **DAPT vs TAPT উদাহরণ:**
  - **DAPT ডেটা:** ইন্টারনেটের সব ধরনের মেডিকেল গবেষণা পেপার (বিস্তৃত ডোমেইন)।
  - **TAPT ডেটা:** শুধু আপনার হাসপাতালের ডিসচার্জ সামারি নোটের আনলেবেলড টেক্সট (হুবহু টাস্কের ডিস্ট্রিবিউশন)।
- **কখন ব্যবহার করবেন:** যখন আপনার কাছে লেবেলড ডেটা কম (যেমন ৫০০টি), কিন্তু একই ফরম্যাটের আনলেবেলড ইনপুট টেক্সট অনেক বেশি (যেমন ৫০,০০০টি) আছে।

#### ৮. Preference Fine-Tuning
Chapter 3-এ আমরা এর ঝলক দেখেছি। এখানে একক সঠিক উত্তরের বদলে প্রতিটি প্রম্পটের জন্য দুটি উত্তরের তুলনা `(prompt, chosen, rejected)` দেওয়া হয় এবং RLHF (PPO) বা DPO/ORPO/SimPO দিয়ে মডেলের পছন্দ, টোন, সততা ও নিরাপত্তা টিউন করা হয় (Part VI, Chapter 21–23 এ বিস্তারিত)।
- **উদাহরণ:** `Chosen` = ভদ্র, সংক্ষিপ্ত ও তথ্যসূত্রসহ বাংলা ব্যাখ্যা; `Rejected` = অযথা দীর্ঘ ও বানানো তথ্যযুক্ত উত্তর।

#### ৯. Multi-Task Fine-Tuning
একটি মডেলকে কেবল একটি সংকীর্ণ কাজে ট্রেইন না করে একই ট্রেনিং রানে একাধিক সম্পর্কিত টাস্কের মিশ্রিত ডেটাসেটে ট্রেইন করা।
- **উদাহরণ:** আমাদের **NextGen AI Assistant** মডেলকে একসাথে ৪টি টাস্কে ট্রেইন করা: (১) বাংলা কনসেপ্ট ব্যাখ্যা, (২) Python কোড ডিবাগিং, (৩) টেক্সট থেকে JSON এক্সট্রাকশন, এবং (৪) RAG কনটেক্সট থেকে গ্রাউন্ডেড উত্তর।
- **সুবিধা:** এক টাস্কের দক্ষতা অন্য টাস্কে সাহায্য করে (Positive Transfer) এবং Catastrophic Forgetting কমে।
- **সতর্কতা:** কোনো একটি টাস্কে ৫০,০০০ উদাহরণ আর আরেকটিতে ৫০০ উদাহরণ থাকলে বড় টাস্কটি ছোটটিকে ঢেকে ফেলবে; তাই **Temperature Sampling / Data Mixing Ratio** ঠিক রাখা জরুরি (Chapter 24-এ বিস্তারিত)।

---

### সব ৯টি ধরনের কুইক রেফারেন্স টেবিল

| ধরন | ডেটার ধরন | কতটা ওয়েট আপডেট | প্রধান লক্ষ্য | GPU খরচ |
|---|---|---|---|---|
| **Full Fine-Tuning** | যেকোনো (SFT/CPT/DPO) | ১০০% প্যারামিটার | সর্বোচ্চ অ্যাডাপ্টেশন ক্ষমতা | অত্যন্ত বেশি |
| **Partial Fine-Tuning** | যেকোনো | শুধু ওপরের `k` লেয়ার | কম খরচে আংশিক অ্যাডাপ্টেশন | মাঝারি |
| **SFT** | লেবেলড `(x, y)` | Full / Partial / PEFT | নির্দিষ্ট ইনপুট-আউটপুট শেখা | কম–মাঝারি (PEFT সহ) |
| **Instruction FT** | `(Instruction, Input, Output)` | Full / PEFT | অদেখা নির্দেশেও জেনারালাইজেশন | কম–মাঝারি |
| **Continued Pre-Training** | বিলিয়ন আনলেবেলড টোকেন | সাধারণত Full (কখনো LoRA+) | নতুন ভাষা বা লং-কনটেক্সট | অত্যন্ত বেশি |
| **DAPT** | ডোমেইন আনলেবেলড টেক্সট | Full / PEFT | ডোমেইন ভোকাবুলারি ও কনটেক্সট | মাঝারি–বেশি |
| **TAPT** | টাস্কের আনলেবেলড ইনপুট | Full / PEFT | অল্প লেবেলড ডেটার আগে প্রস্তুতি | কম–মাঝারি |
| **Preference FT** | `(prompt, chosen, rejected)` | Full / PEFT (DPO) | টোন, মান ও নিরাপত্তা অ্যালাইনমেন্ট | কম–মাঝারি (DPO) |
| **Multi-Task FT** | একাধিক টাস্কের মিশ্রণ | Full / PEFT | এক মডেলে বহু দক্ষতা ও রিটেনশন | কম–মাঝারি |

---

## 6.4 Architecture or Workflow

### Diagram 4: Full Fine-Tuning Architecture

নিচের Mermaid ডায়াগ্রামটি **Full Fine-Tuning** এর অভ্যন্তরীণ আর্কিটেকচার দেখায়, যেখানে মডেলের **১০০% প্যারামিটার** গ্র্যাডিয়েন্ট ও পূর্ণাঙ্গ AdamW অপটিমাইজার স্টেটসহ আপডেট হয়:

```mermaid
flowchart TD
    IN["Training Batch<br/>(Tokenized Prompt + Response)"] --> EMB

    subgraph Model["Pre-trained LLM (100% Parameters Unfrozen & Trainable)"]
        EMB["Token Embedding Table (W_emb)<br/>Trainable (Grad Active)"] --> L1["Transformer Layer 1 .. N/2<br/>Attention (Q,K,V,O) + MLP<br/>Trainable (Grad Active)"]
        L1 --> LN["Transformer Layer N/2+1 .. N<br/>Attention (Q,K,V,O) + MLP<br/>Trainable (Grad Active)"]
        LN --> HEAD["LM Head (W_head)<br/>Trainable (Grad Active)"]
    end

    HEAD --> LOSS["Cross-Entropy Loss"]
    LOSS -->|"Full Backpropagation<br/>100% Gradients Stored"| OPT["Full AdamW Optimizer States<br/>FP32 Master Weights + Momentum (m) + Variance (v)<br/>~16-18 Bytes per Parameter!"]
    OPT -->|"Update Every Weight<br/>W_new = W_old + ΔW"| Model
    Model --> OUT["Entire New Model Checkpoint Saved<br/>(3B Model -> ~6 GB per Task Copy)"]
```

**ডায়াগ্রাম ৪ ব্যাখ্যা:** Full Fine-Tuning এ মডেলের Embedding থেকে শুরু করে প্রতিটি Decoder লেয়ার এবং LM Head পর্যন্ত সব `N` টি লেয়ারই `requires_grad=True` অবস্থায় থাকে। এর ফলে ব্যাকপ্রোপাগেশনে প্রতিটি প্যারামিটারের জন্য Gradient এবং AdamW-এর `FP32` স্টেট মেমোরিতে রাখতে হয়, যা GPU VRAM-এর ওপর বিশাল চাপ সৃষ্টি করে এবং প্রতিটি নতুন টাস্কের জন্য পুরো মডেলের একটি সম্পূর্ণ নতুন কপি ডিস্কে সেভ করতে হয়।

---

### প্র্যাকটিক্যাল মাল্টি-স্টেজ প্রগ্রেশন (বাস্তব ইন্ডাস্ট্রি রেসিপি)

```mermaid
flowchart LR
    B["Base Model"] -->|"Optional: Domain Corpus"| D["DAPT / TAPT<br/>(Unlabeled Text)"]
    D --> S["SFT / Instruction FT<br/>(Labeled Q&A Pairs)"]
    S --> P["Preference FT (DPO)<br/>(Chosen vs Rejected)"]
    P --> R["Production Model"]
```

**ডায়াগ্রাম ব্যাখ্যা:** অনেক হাই-পারফরম্যান্স ডোমেইন সিস্টেমে একাধিক ধরনের Fine-Tuning ধারাবাহিকভাবে ব্যবহার করা হয়: প্রথমে আনলেবেলড ডোমেইন ডেটায় **DAPT/TAPT**, এরপর লেবেলড নির্দেশনায় **SFT/Instruction FT**, এবং শেষে মানুষের পছন্দে **Preference FT (DPO)**।

---

## 6.5 Mathematical Foundation

### কেন Full Fine-Tuning এত মেমোরি নেয়? (Mixed-Precision `BF16` VRAM হিসাব)

একটি `3B` (`3 × 10⁹`) প্যারামিটারের মডেলের (যেমন `Qwen2.5-3B`) **Full Fine-Tuning** করতে Mixed Precision (`BF16` weights + `FP32` AdamW optimizer) ব্যবহার করলে শুধু মডেল ও অপটিমাইজারের স্ট্যাটিক মেমোরি কত লাগে তা হিসাব করি:

```text
১. Model Weights (BF16)         = 3B × 2 bytes =  6.0 GB
২. Gradients (BF16)             = 3B × 2 bytes =  6.0 GB
৩. FP32 Master Weights (AdamW)  = 3B × 4 bytes = 12.0 GB
৪. AdamW Momentum m (FP32)      = 3B × 4 bytes = 12.0 GB
৫. AdamW Variance v (FP32)      = 3B × 4 bytes = 12.0 GB
----------------------------------------------------------
মোট Static Training Memory      = 3B × 16 bytes = 48.0 GB VRAM!
(+ Activations & KV Cache সহ প্রায় 55–65 GB VRAM প্রয়োজন)
```

এবার তুলনা করুন **Partial Fine-Tuning** (যদি শেষ ৬টি লেয়ার, অর্থাৎ ~17% = `0.5B` প্যারামিটার আনফ্রিজ করা হয়):
- Frozen `2.5B` প্যারামিটারের জন্য কোনো Gradient বা AdamW স্টেট লাগে না! লাগে শুধু `BF16` ওয়েট = `2.5B × 2 bytes = 5.0 GB`।
- Trainable `0.5B` প্যারামিটারের জন্য লাগে = `0.5B × 16 bytes = 8.0 GB`।
- মোট Static Memory = `5.0 + 8.0 = 13.0 GB` (প্রায় **৪ গুণ কম VRAM**)!

আর Part III (Chapter 8–10)-এ আপনি দেখবেন কীভাবে **LoRA ও QLoRA** দিয়ে মাত্র `0.5%–1%` প্যারামিটার ট্রেইন করে একটি `3B` বা `7B` মডেলকে মাত্র `6–10 GB` VRAM-এই ফাইন-টিউন করা সম্ভব!

---

## 6.6 Practical Implementation

নিচের Python স্ক্রিপ্টটি `Qwen/Qwen2.5-3B-Instruct` লোড করে হাতে-কলমে দেখায় কীভাবে PyTorch-এ **Full Fine-Tuning** বনাম **Partial Fine-Tuning (Layer Freezing)** কনফিগার করা হয়, এবং প্রতিটিতে ঠিক কতগুলো প্যারামিটার ও কত GB স্ট্যাটিক VRAM লাগে তা নির্ভুলভাবে হিসাব করে।

কোডটি `nextgen-ft-lab/ch06_full_vs_partial_freezing.py` নামে সেভ করুন:

```python
# nextgen-ft-lab/ch06_full_vs_partial_freezing.py
import torch
from transformers import AutoConfig, AutoModelForCausalLM

MODEL_ID = "Qwen/Qwen2.5-3B-Instruct"

def summarize_trainable(model, mode_name: str):
    total_params = 0
    trainable_params = 0
    for p in model.parameters():
        n = p.numel()
        total_params += n
        if p.requires_grad:
            trainable_params += n

    frozen_params = total_params - trainable_params
    pct = (trainable_params / total_params) * 100

    # Mixed-precision (BF16 weights + FP32 AdamW states) আনুমানিক VRAM হিসাব (GB)
    frozen_gb = (frozen_params * 2) / (1024 ** 3)
    trainable_gb = (trainable_params * 16) / (1024 ** 3)
    total_static_gb = frozen_gb + trainable_gb

    print("=" * 68)
    print(f"Mode              : {mode_name}")
    print(f"Total Parameters  : {total_params:,}")
    print(f"Trainable Params  : {trainable_params:,} ({pct:.2f}%)")
    print(f"Frozen Params     : {frozen_params:,}")
    print(f"Est. Static VRAM  : {total_static_gb:.2f} GB (BF16 + FP32 AdamW, excl. activations)")

if __name__ == "__main__":
    # Meta device-এ শুধু config থেকে আর্কিটেকচার লোড করা হচ্ছে —
    # ফলে কোনো 6GB ওয়েট ডাউনলোড বা GPU ছাড়াই ১ সেকেন্ডে সব CPU ল্যাপটপে চলবে!
    config = AutoConfig.from_pretrained(MODEL_ID)
    with torch.device("meta"):
        model = AutoModelForCausalLM.from_config(config)

    # ১. Full Fine-Tuning (সব প্যারামিটার Trainable)
    for param in model.parameters():
        param.requires_grad = True
    summarize_trainable(model, "1. Full Fine-Tuning (100% Unfrozen)")

    # ২. Partial Fine-Tuning — নিচের সব লেয়ার ফ্রিজ, কেবল শেষ ৪টি Decoder Layer + Norm + LM Head
    for param in model.parameters():
        param.requires_grad = False

    n_layers = config.num_hidden_layers  # Qwen2.5-3B এ ৩৬টি লেয়ার (0..35)
    unfreeze_from = n_layers - 4         # layers.32, 33, 34, 35

    for name, param in model.named_parameters():
        if (
            any(f"layers.{i}." in name for i in range(unfreeze_from, n_layers))
            or "model.norm" in name
            or "lm_head" in name
        ):
            param.requires_grad = True

    summarize_trainable(
        model,
        f"2. Partial Fine-Tuning (Top 4 of {n_layers} Layers + LM Head)",
    )
```

::: info কেন `with torch.device("meta"):` ব্যবহার করা হয়েছে?
PyTorch এর `meta` ডিভাইস কোনো প্রকৃত মেমোরি অ্যালোকেট না করেই মডেলের হুবহু সব লেয়ার ও প্যারামিটারের আকার তৈরি করে। ফলে আপনি সাধারণ একটি CPU ল্যাপটপেই বড় `3B`, `7B` বা এমনকি `70B` মডেলের প্যারামিটার স্ট্রাকচার ও VRAM বাজেট ১ সেকেন্ডে যাচাই করতে পারেন! (বাস্তব ট্রেনিংয়ের সময় `from_pretrained()` দিয়ে আসল ওয়েট লোড করতে হবে।)
:::

---

## 6.7 Understanding the Code

- `AutoConfig.from_pretrained(MODEL_ID)` + `AutoModelForCausalLM.from_config(config)`: সরাসরি Hugging Face Hub থেকে `Qwen2.5-3B-Instruct` এর প্রকৃত কনফিগারেশন পড়ে হুবহু ৩৬-লেয়ার আর্কিটেকচার তৈরি করে।
- `param.requires_grad = False`: PyTorch-এ কোনো টেনসরের `requires_grad` ফলস করে দিলে ব্যাকপ্রোপাগেশনে তার জন্য কোনো Gradient হিসাব বা সংরক্ষণ করা হয় না।
- `any(f"layers.{i}." in name ...)`: মডেলের প্রতিটি লেয়ারের নাম (যেমন `model.layers.34.self_attn.q_proj.weight`) মিলিয়ে কেবল শেষ ৪টি লেয়ারকে আনফ্রিজ করা হয়েছে।
- `frozen_params * 2` বনাম `trainable_params * 16`: ফ্রোজেন ওয়েট কেবল ফরওয়ার্ড পাসে লাগে (২ বাইট/প্যারামিটার), কিন্তু ট্রেইনেবল ওয়েটে ওয়েট + গ্র্যাডিয়েন্ট + AdamW স্টেট মিলিয়ে ১৬ বাইট/প্যারামিটার লাগে।

---

## 6.8 Think First

**প্রশ্ন ১:** আপনার কাছে বাংলাদেশের আইনি মামলার ৫০,০০০টি আনলেবেলড রায়ের PDF এবং মাত্র ৮০০টি মানুষের লেখা `(প্রশ্ন, আইনি সারাংশ)` জোড়া আছে। আপনি কোন কোন ধরনের Fine-Tuning কোন ক্রমে ব্যবহার করবেন?

<details>
<summary>সমাধান দেখুন</summary>

এখানে সবচেয়ে কার্যকর কৌশল হলো দুই-ধাপের পাইপলাইন:
1. প্রথমে ৫০,০০০ আনলেবেলড রায়ের টেক্সটের ওপর **DAPT / TAPT** চালিয়ে মডেলকে বাংলাদেশি আইনি পরিভাষা ও বাক্যগঠনের সাথে অভ্যস্ত করা।
2. এরপর সেই অ্যাডাপ্টেড মডেলের ওপর ৮০০টি কিউরেটেড `(প্রশ্ন, সারাংশ)` জোড়া দিয়ে **SFT / Instruction Fine-Tuning** (LoRA/QLoRA ব্যবহার করে) করা।

</details>

**প্রশ্ন ২:** আপনি যদি `lm_head` এবং শেষ ৪টি লেয়ার আনফ্রিজ করে Partial Fine-Tuning করেন, তবুও কি `Qwen2.5-3B` এর সব ডিস্ক চেকপয়েন্ট সাইজ ছোট হবে?

<details>
<summary>সমাধান দেখুন</summary>

যদি আপনি পুরো `model.save_pretrained()` করেন, তবে ডিস্কে পুরো `6 GB` মডেলই সেভ হবে। তবে আপনি কেবল `requires_grad=True` থাকা লেয়ারগুলোর ডেল্টা সেভ করতে পারলেও সেটি প্রায় `1+ GB` হবে। এর তুলনায় **LoRA (Chapter 9)** প্রতিটি অ্যাডাপ্টারকে মাত্র `10–80 MB` এ নামিয়ে আনে, যা একসাথে শত শত কাস্টম অ্যাডাপ্টার হোস্ট করাকে অত্যন্ত সহজ করে।

</details>

---

## 6.9 Test and Verify

স্ক্রিপ্টটি রান করুন (যেকোনো CPU ল্যাপটপে ১–২ সেকেন্ডেই চলবে):

```bash
python nextgen-ft-lab/ch06_full_vs_partial_freezing.py
```

**Expected Output:**

```text
====================================================================
Mode              : 1. Full Fine-Tuning (100% Unfrozen)
Total Parameters  : 3,085,938,688
Trainable Params  : 3,085,938,688 (100.00%)
Frozen Params     : 0
Est. Static VRAM  : 45.98 GB (BF16 + FP32 AdamW, excl. activations)
====================================================================
Mode              : 2. Partial Fine-Tuning (Top 4 of 36 Layers + LM Head)
Total Parameters  : 3,085,938,688
Trainable Params  : 308,332,544 (9.99%)
Frozen Params     : 2,777,606,144
Est. Static VRAM  : 9.77 GB (BF16 + FP32 AdamW, excl. activations)
```

*(লক্ষ্য করুন: শুধু ১টি `3B` মডেলের Full Fine-Tuning-এ `~46 GB` স্ট্যাটিক VRAM লাগে, যা একটি `24 GB RTX 4090` বা `16 GB T4` GPU-তে কোনোভাবেই ফিট করবে না! অথচ মাত্র ১০% প্যারামিটার আনফ্রিজ করলে স্ট্যাটিক VRAM `45.98 GB` থেকে `9.77 GB` এ নেমে আসে।)*

---

## 6.10 Common Mistakes and Troubleshooting

| সাধারণ ভুল / সমস্যা | কেন ঘটে | সমাধান |
|---|---|---|
| **Instruction মডেলকে Base ভেবে DAPT করা** | Instruct মডেলের ওপর দীর্ঘ আনলেবেলড CPT/DAPT চালালে চ্যাট ফরম্যাট ও সেফটি নষ্ট হয়ে যায় | আনলেবেলড CPT/DAPT/TAPT সর্বদা **Base Model** এ চালান, তারপর SFT করুন। |
| **Tied Embeddings ভুলে যাওয়া** | `Qwen2.5-3B` এর মতো অনেক মডেলে `embed_tokens` ও `lm_head` একই ওয়েট টেনসর শেয়ার করে (`tie_word_embeddings=True`) | `lm_head` আনফ্রিজ করলে `embed_tokens`-ও আনফ্রিজ হতে পারে; `model.config.tie_word_embeddings` চেক করুন। |
| **Multi-Task ডেটায় অনুপাত না মেলানো** | ৯৫% একটি টাস্ক ও ৫% অন্য টাস্ক দিলে ছোট টাস্কে Underfitting হয় | টাস্কগুলোর মধ্যে ব্যালেন্সড স্যাম্পলিং অনুপাত (Data Mixing) সেট করুন। |
| **Optimizer-এ সব `model.parameters()` পাস করা** | `requires_grad=False` করার পরও সব প্যারামিটার পাস করলে কিছু অপটিমাইজার অপ্রয়োজনীয় চেক করে | সর্বদা `filter(lambda p: p.requires_grad, model.parameters())` পাস করুন। |

---

## 6.11 Experiment

`ch06_full_vs_partial_freezing.py` তে `MODEL_ID` বদলে `"Qwen/Qwen2.5-7B-Instruct"` (যদি কনফিগ অ্যাক্সেস থাকে) দিয়ে রান করুন (যেহেতু `meta` ডিভাইস ব্যবহার হচ্ছে, কোনো বড় ওয়েট ডাউনলোড হবে না!)। দেখুন একটি `7B` মডেলের Full Fine-Tuning-এ `~110+ GB` স্ট্যাটিক VRAM লাগে! এই বিশাল সংখ্যাটিই আপনাকে অনুধাবন করাবে কেন Part III-এর **PEFT, LoRA এবং QLoRA** আধুনিক LLM ইঞ্জিনিয়ারিংয়ে অপরিহার্য বিপ্লব এনেছে।

---

## 6.12 Checkpoint

- [ ] Fine-Tuning-কে কোন দুটি স্বাধীন অক্ষে ভাগ করা যায়?
- [ ] Full Fine-Tuning-এ কেন একটি `3B` মডেলের জন্য ~46+ GB স্ট্যাটিক VRAM প্রয়োজন হয়?
- [ ] DAPT এবং TAPT এর মধ্যে মূল পার্থক্য কী?
- [ ] SFT এবং Instruction Fine-Tuning এর মধ্যে সম্পর্ক কী?
- [ ] Multi-Task Fine-Tuning-এ কেন ডেটা ব্যালেন্সিং গুরুত্বপূর্ণ?

---

## 6.13 Chapter Summary

- Fine-Tuning এর সব ধরনকে দুটি অক্ষে বোঝা সহজ: **কতটা প্যারামিটার আপডেট হচ্ছে** (`Full`, `Partial`, `PEFT`) এবং **কোন ডেটা/অবজেক্টিভ ব্যবহার হচ্ছে** (`CPT`, `DAPT`, `TAPT`, `SFT`, `Instruction FT`, `Multi-Task FT`, `Preference FT`)।
- **Full Fine-Tuning** সর্বোচ্চ ক্ষমতা দিলেও `~16 bytes/param` স্ট্যাটিক VRAM নেয় এবং Catastrophic Forgetting ঝুঁকি বাড়ায়।
- **DAPT ও TAPT** আনলেবেলড ডোমেইন/টাস্ক টেক্সট দিয়ে লেবেলড SFT এর আগে মডেলকে প্রস্তুত করে; আর **Preference FT** মানুষের পছন্দের সাথে আচরণ অ্যালাইন করে।
- **Partial Fine-Tuning** মেমোরি কমানোর প্রথম ধাপ দেখালেও, আধুনিক সমাধান হলো **PEFT (LoRA / QLoRA)**।

**পরবর্তী ধাপ:** Part II এখানেই শেষ হলো! এবার আমরা প্রবেশ করব **Part III: Fine-Tuning Mathematics and PEFT**-এ। **Chapter 7: Mathematical Foundation** এ আমরা Forward Propagation, Cross-Entropy Loss, Backpropagation, Gradients, AdamW, Learning Rate, Weight Decay, Batch Size, Epochs এবং Gradient Accumulation একদম হাতে-কলমে ছোট নিউমেরিক্যাল উদাহরণসহ শিখব।

---

## 6.14 Additional Resources

- **DAPT & TAPT Paper:** Gururangan et al. (2020), [*Don't Stop Pretraining: Adapt Language Models to Domains and Tasks*](https://arxiv.org/abs/2004.10964)
- **Instruction Fine-Tuning (FLAN):** Wei et al. (2022), [*Finetuned Language Models Are Zero-Shot Learners*](https://arxiv.org/abs/2109.01652)
- **Continued Pre-Training Strategies:** Ibrahim et al. (2024), [*Simple and Scalable Strategies to Continually Pre-train Large Language Models*](https://arxiv.org/abs/2403.08763)
- **Official Documentation:** [PyTorch Autograd & `requires_grad` Mechanics](https://pytorch.org/docs/stable/notes/autograd.html)
