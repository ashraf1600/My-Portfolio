---
title: "Chapter 2: How LLMs Are Trained"
description: "একটি Large Language Model শূন্য থেকে কীভাবে ট্রেইন করা হয়: Data Collection, Cleaning ও Deduplication, Self-Supervised Pre-training, Cross-Entropy Loss, Backpropagation, AdamW, LR Scheduling, Checkpoints, Validation এবং From-Scratch vs Pre-trained Adaptation।"
head:
  - - meta
    - name: keywords
      content: how llms are trained bangla, llm pretraining pipeline, self supervised learning llm, adamw learning rate warmup cosine decay, perplexity validation loss, llm fine-tuning chapter 2
---

# Chapter 2: How LLMs Are Trained

## 2.1 Introduction

Chapter 1-এ আমরা দেখেছি একটি Decoder-only LLM এর ভেতরের গঠন কেমন এবং এটি কীভাবে `Logits -> Softmax` প্রক্রিয়ায় পরবর্তী টোকেন অনুমান করে। কিন্তু একটি সদ্য তৈরি করা নিউরাল নেটওয়ার্কের সব Weights শুরুতে থাকে সম্পূর্ণ এলোমেলো (Random)। সেই এলোমেলো সংখ্যাগুলো কীভাবে ট্রিলিয়ন টোকেন পড়ে কোডিং, অনুবাদ এবং যুক্তি বোঝার ক্ষমতা অর্জন করে?

এই অধ্যায়ে আমরা পুরো **LLM Pre-training Pipeline** ধাপে ধাপে বিশ্লেষণ করব। ডেটা সংগ্রহ ও ডুপ্লিকেট ছাঁটাই থেকে শুরু করে Self-Supervised Objective, Cross-Entropy Loss, Backpropagation, `AdamW` অপটিমাইজার, Learning-Rate Scheduling, Checkpointing এবং Validation Perplexity পর্যন্ত প্রতিটি অংশ আপনি বুঝতে পারবেন। পাশাপাশি পরিষ্কার হবে, কেন শূন্য থেকে মডেল ট্রেইন (Training from Scratch) করার বদলে প্রায় সব বাস্তব প্রজেক্টে প্রি-ট্রেইন্ড মডেল অ্যাডাপ্ট (Fine-Tuning) করা হয়।

---

## 2.2 Learning Objectives

এই অধ্যায় শেষে আপনি পারবেন:

- **Explain** সম্পূর্ণ LLM Pre-training পাইপলাইন: Data Collection থেকে Validation ও Checkpointing পর্যন্ত।
- **Analyze** কেন Data Cleaning ও Deduplication মডেলের কোয়ালিটি এবং মেমোরাইজেশন রোধে অত্যন্ত গুরুত্বপূর্ণ।
- **Demonstrate** Self-Supervised Learning এ কীভাবে কোনো ম্যানুয়াল লেবেল ছাড়াই কাঁচা টেক্সট থেকে `(Input, Target)` জোড়া তৈরি হয়।
- **Explain** Cross-Entropy Loss, Backpropagation, `AdamW` (Decoupled Weight Decay), এবং Warmup + Cosine Learning-Rate Scheduling এর ভূমিকা।
- **Compare** Training from Scratch বনাম Adapting a Pre-trained Model (ডেটা, GPU খরচ, সময় ও ব্যবহার ক্ষেত্র)।
- **Implement** PyTorch-এ একটি মিনিমাল Causal LM ট্রেনিং লুপ (Shifted Labels, `AdamW`, Cosine LR Schedule, Perplexity এবং Checkpoint Save/Load)।

---

## 2.3 Understanding the Concept

### Pre-training কী এবং এটি কীভাবে কাজ করে?

**Pre-training** হলো একটি এলোমেলোভাবে ইনিশিয়ালাইজ করা (randomly initialized) LLM কে বিশাল পরিমাণ সাধারণ টেক্সট ডেটার (সাধারণত কয়েক ট্রিলিয়ন টোকেন) ওপর Self-Supervised পদ্ধতিতে ট্রেইন করার প্রথম ধাপ। এই ধাপের লক্ষ্য কোনো নির্দিষ্ট কাজ (যেমন কাস্টমার সাপোর্ট বা চ্যাট) শেখানো নয়, বরং ভাষার ব্যাকরণ, বিশ্বজ্ঞান, কোডিং সিনট্যাক্স এবং রিজনিংয়ের সাধারণ ভিত্তি তৈরি করা।

### বাস্তব জীবনের উপমা (Real-World Analogy)

একটি LLM-কে প্রি-ট্রেইন করাকে একজন শিক্ষার্থীর **স্কুল থেকে বিশ্ববিদ্যালয় পর্যন্ত সাধারণ শিক্ষার** সাথে তুলনা করা যায়। ১২ থেকে ১৬ বছর ধরে হাজারো বই পড়ে সে ভাষা, গণিত, বিজ্ঞান এবং যুক্তির মৌলিক ভিত্তি তৈরি করে। এই দীর্ঘ সাধারণ শিক্ষাই হলো **Pre-training**।

অন্যদিকে, বিশ্ববিদ্যালয় শেষে মাত্র ৬ মাসে তাকে নির্দিষ্ট কোনো কোম্পানির সফটওয়্যার আর্কিটেকচার বা মেডিকেল রিপোর্টিং শেখানো হলো **Fine-Tuning**। প্রতিবার নতুন একটি টাস্কের জন্য কাউকে প্রথম শ্রেণি থেকে আবার পড়ানো যেমন অযৌক্তিক, তেমনি প্রতিবার শূন্য থেকে একটি LLM ট্রেইন করাও বাস্তবে প্রায় অসম্ভব ও ব্যয়বহুল।

---

### সম্পূর্ণ Pre-training পাইপলাইনের ৮টি ধাপ

#### ১. Data Collection (ডেটা সংগ্রহ)

Pre-training এর জন্য প্রয়োজন বৈচিত্র্যময় এবং বিশাল টেক্সট কর্পাস। আধুনিক ওপেন-ওয়েট মডেলগুলো (যেমন Llama 3 বা Qwen2.5) `10 Trillion` থেকে `18 Trillion` টোকেনের ওপর প্রি-ট্রেইন করা হয়। প্রধান উৎসগুলোর মধ্যে থাকে:

- **Web Crawls:** Common Crawl বা কিউরেটেড ওয়েব ডেটাসেট (যেমন FineWeb, RefinedWeb)।
- **Encyclopedias ও Books:** Wikipedia, ওপেন-অ্যাক্সেস বই ও একাডেমিক পেপার (arXiv, PubMed)।
- **Source Code:** GitHub ও অন্যান্য ওপেন-সোর্স কোড রিপোজিটরি (কোড ডেটা মডেলের লজিক্যাল রিজনিং উল্লেখযোগ্যভাবে বাড়ায়)।
- **Multilingual Corpus:** বাংলাসহ বিভিন্ন ভাষার সংবাদ, সাহিত্য ও টেকনিক্যাল আর্টিকেল।

#### ২. Data Cleaning ও Deduplication (পরিষ্কার ও ডুপ্লিকেট বাদ দেওয়া)

কাঁচা ইন্টারনেট ডেটায় প্রচুর আবর্জনা (HTML ট্যাগ, স্প্যাম, বিজ্ঞাপন, ভাঙা ইউনিকোড, ব্যক্তিগত তথ্য বা PII এবং একই লেখার শত শত কপি) থাকে। মডেলকে সরাসরি নোংরা ডেটা খাওয়ালে "Garbage In, Garbage Out" নীতি অনুযায়ী মডেলের মান দ্রুত পড়ে যায়।

এই ধাপে মূলত চারটি ফিল্টার চালানো হয়:
1. **Quality ও Heuristic Filtering:** খুব ছোট, অর্থহীন বা অতিরিক্ত রিপিটেড শব্দযুক্ত পেজ বাদ দেওয়া।
2. **Language Identification:** প্রতিটি ডকুমেন্ট কোন ভাষার তা শনাক্ত করে কাঙ্ক্ষিত ভাষার অনুপাত ঠিক রাখা।
3. **Exact ও Near Deduplication:** হ্যাশিং (Exact Match) এবং **MinHash LSH** (Near-Duplicate) ব্যবহার করে প্রায়-একই ডকুমেন্ট বাদ দেওয়া। ডুপ্লিকেট ডেটা রাখলে মডেল সাধারণ নিয়ম না শিখে হুবহু টেক্সট মুখস্থ (Memorize) করে ফেলে এবং Validation Loss খারাপ হয়।
4. **PII ও Toxicity Filtering:** ইমেইল, ফোন নম্বর, পাসওয়ার্ড ও ক্ষতিকর কনটেন্ট মুছে ফেলা।

#### ৩. Tokenization ও Sequence Packing

পরিষ্কার করা টেক্সটকে Chapter 1-এ শেখা Tokenizer দিয়ে Token ID এর দীর্ঘ স্ট্রিমে রূপান্তর করা হয়। যেহেতু একেকটি ডকুমেন্টের দৈর্ঘ্য একেক রকম, তাই GPU-র সর্বোচ্চ ব্যবহার নিশ্চিত করতে ডকুমেন্টগুলোর মাঝে `EOS` টোকেন বসিয়ে সেগুলোকে একসাথে জোড়া দিয়ে স্থির দৈর্ঘ্যের ব্লকে (যেমন `4,096` বা `8,192` টোকেন) ভাগ করা হয়। একে **Sequence Packing** বলে।

#### ৪. Self-Supervised Learning (স্বয়ংক্রিয় লেবেল তৈরি)

Pre-training এর সবচেয়ে বড় সৌন্দর্য হলো, এতে মানুষের হাতে কোটি কোটি উত্তর লিখে লেবেল করতে হয় না। টেক্সট নিজেই নিজের লেবেল তৈরি করে! একে **Self-Supervised Learning** বলে।

একটি টোকেন সিকোয়েন্স `[t₁, t₂, t₃, t₄, t₅]` থেকে স্বয়ংক্রিয়ভাবে এক ধাপ ডানে সরিয়ে (1-token shift) Input এবং Target তৈরি করা হয়:

```text
Original Sequence: [ "AI",  "learns",  "from",  "data",  "." ]

Input  (x):        [ "AI",  "learns",  "from",  "data" ]
Target (y):        [ "learns", "from", "data",  "."    ]
```

একই ফরওয়ার্ড পাসে মডেল একসাথে ৪টি প্রেডিকশন শেখে:
- `"AI"` দেখে `"learns"` প্রেডিক্ট করা,
- `"AI learns"` দেখে `"from"` প্রেডিক্ট করা,
- `"AI learns from"` দেখে `"data"` প্রেডিক্ট করা,
- `"AI learns from data"` দেখে `"."` প্রেডিক্ট করা।

#### ৫. Training Objective ও Loss Function

প্রতিটি পজিশনে মডেল পুরো Vocabulary-র ওপর একটি Probability Distribution তৈরি করে (Chapter 1-এর Softmax)। সঠিক Target টোকেনের সম্ভাব্যতা যত কম হয়, **Cross-Entropy Loss** তত বেশি হয়। একটি পুরো সিকোয়েন্সের সব টোকেনের Loss এর গড় নিয়ে একটি একক স্কেলার সংখ্যা পাওয়া যায়, যা মডেলকে বলে দেয় এই ব্যাচে সে কতটা ভুল করেছে।

#### ৬. Backpropagation, Gradient Descent এবং AdamW

Loss পাওয়ার পর মডেলকে জানতে হয় কোটি কোটি ওয়েটের কোনটি একটু বাড়ালে বা কমালে Loss কমবে।

- **Backpropagation:** ক্যালকুলাসের Chain Rule ব্যবহার করে আউটপুট লেয়ার থেকে প্রথম লেয়ার পর্যন্ত প্রতিটি ওয়েটের জন্য **Gradient** (`∂L / ∂w`) হিসাব করে।
- **Gradient Descent:** Gradient এর বিপরীত দিকে ছোট ছোট পদক্ষেপে (**Learning Rate**, `η`) ওয়েট আপডেট করে Loss কমায়।
- **AdamW Optimizer:** আধুনিক সব LLM ট্রেনিংয়ে সাধারণ SGD এর বদলে **AdamW** (Adam with Decoupled Weight Decay) ব্যবহৃত হয়। এটি প্রতিটি প্যারামিটারের জন্য অতীত গ্রেডিয়েন্টের গড় (**First Moment / Momentum**, `m`) এবং বর্গকৃত গ্রেডিয়েন্টের গড় (**Second Moment / Adaptive Scaling**, `v`) সংরক্ষণ করে, ফলে ট্রেনিং অনেক বেশি স্থিতিশীল ও দ্রুত হয়। পাশাপাশি **Decoupled Weight Decay** ওয়েটগুলোকে অতিরিক্ত বড় হতে দেয় না এবং Overfitting কমায়।

::: warning AdamW ও VRAM এর গুরুত্বপূর্ণ সম্পর্ক
AdamW প্রতিটি শিক্ষণীয় প্যারামিটারের জন্য দুটি অতিরিক্ত `FP32` স্টেট (`m` এবং `v`) মেমোরিতে রাখে। অর্থাৎ প্রতিটি প্যারামিটারের জন্য শুধু Optimizer State-ই নেয় `8 bytes`। এই কারণেই Full Pre-training বা Full Fine-Tuning এ বিশাল GPU VRAM লাগে (Chapter 8-এ এর পূর্ণাঙ্গ হিসাব দেখব)।
:::

#### ৭. Learning-Rate Scheduling (Warmup + Cosine Decay)

পুরো ট্রেনিং জুড়ে একই Learning Rate রাখলে দুটি সমস্যা হয়: শুরুতে এলোমেলো ওয়েটের ওপর বড় Learning Rate দিলে গ্র্যাডিয়েন্ট বিস্ফোরিত (explode) হয়ে `NaN` হতে পারে, আর শেষের দিকে বড় Learning Rate রাখলে মডেল মিনিমামের চারপাশে লাফাতে থাকে এবং স্থির হয় না।

তাই LLM ট্রেনিংয়ে স্ট্যান্ডার্ড সমাধান হলো **Linear Warmup + Cosine Decay**:
1. **Warmup Phase (প্রথম ১%–৫% স্টেপ):** Learning Rate `0` থেকে ধীরে ধীরে সর্বোচ্চ মানে (`peak_lr`) ওঠে, যাতে AdamW এর মোমেন্টাম স্থিতিশীল হতে পারে।
2. **Cosine Decay Phase (বাকি ৯৫%+ স্টেপ):** কোসাইন কার্ভ অনুসরণ করে Learning Rate মসৃণভাবে `peak_lr` থেকে `min_lr` (সাধারণত `peak_lr` এর ১০%) এ নেমে আসে।

```text
Learning Rate
  ^
  |      /\  <- Peak LR (Warmup শেষে)
  |     /  \
  |    /    \___
  |   /         \___  <- Cosine Decay
  |  /              \_____ Min LR
  +------------------------------> Training Steps
     Warmup    Main Training
```

#### ৮. Checkpoints, Validation এবং Evaluation

বড় LLM প্রি-ট্রেইন করতে শত শত বা হাজারো GPU তে কয়েক সপ্তাহ থেকে কয়েক মাস সময় লাগে। এর মধ্যে হার্ডওয়্যার ক্র্যাশ, পাওয়ার লস বা Loss Spike হওয়া খুবই স্বাভাবিক।

- **Checkpoints:** নির্দিষ্ট সংখ্যক স্টেপ পরপর (যেমন প্রতি ৫০০ বা ১,০০০ স্টেপে) মডেলের Weights, Optimizer States (`m`, `v`), LR Scheduler State এবং Random Seed ডিস্কে সেভ করে রাখা হয়। কোনো সমস্যা হলে শূন্য থেকে নয়, বরং সর্বশেষ সুস্থ Checkpoint থেকে ট্রেনিং রিজিউম করা যায়।
- **Validation ও Perplexity:** ট্রেনিংয়ে কখনো ব্যবহার করা হয়নি এমন একটি আলাদা **Validation Set** এর ওপর নিয়মিত **Validation Loss** মাপা হয়। এর সাথে সবচেয়ে পরিচিত মেট্রিক হলো **Perplexity (`PPL = exp(Loss)`)**। Perplexity যত কম, মডেল পরবর্তী টোকেন নিয়ে তত কম বিভ্রান্ত (perplexed)।

---

### Training from Scratch বনাম Adapting a Pre-trained Model

| তুলনার বিষয় | Training from Scratch (Pre-training) | Adapting Pre-trained Model (Fine-Tuning) |
|---|---|---|
| **শুরুর ওয়েট (Weights)** | সম্পূর্ণ Random Initialization | ইতিমধ্যে ভাষার ভিত্তি শেখা Pre-trained Weights |
| **প্রয়োজনীয় ডেটা** | কয়েক বিলিয়ন থেকে ট্রিলিয়ন টোকেন | কয়েকশ থেকে কয়েক লাখ কিউরেটেড উদাহরণ |
| **হার্ডওয়্যার / GPU** | শত শত থেকে হাজারো H100/A100 GPU | ১টি ফ্রি Colab T4 (16GB) বা লোকাল GPU (QLoRA) |
| **সময় ও খরচ** | কয়েক সপ্তাহ থেকে মাস; লক্ষাধিক থেকে মিলিয়ন ডলার | কয়েক মিনিট থেকে কয়েক ঘণ্টা; ফ্রি বা কয়েক ডলার |
| **প্রধান লক্ষ্য** | সাধারণ ভাষা, বিশ্বজ্ঞান ও রিজনিং তৈরি | নির্দিষ্ট টাস্ক, ফরম্যাট, ডোমেইন বা আচরণ শেখানো |
| **কখন বেছে নেবেন** | নতুন আর্কিটেকচার গবেষণা বা সম্পূর্ণ নতুন ভাষা/মডালিটি তৈরি | প্রায় ৯৯% বাস্তব ইন্ডাস্ট্রি ও একাডেমিক অ্যাপ্লিকেশন |

::: tip মূল বার্তা
আপনি যদি নিজের ডোমেইন, বাংলা টেক্সট বা নির্দিষ্ট অ্যাপ্লিকেশনের জন্য শক্তিশালী LLM চান, তবে শূন্য থেকে ট্রেইন করার পরিবর্তে `Qwen2.5` বা `Llama 3` এর মতো ওপেন-ওয়েট প্রি-ট্রেইন্ড মডেল বেছে নিয়ে Fine-Tuning করাই বাস্তবসম্মত ও কার্যকর পথ।
:::

---

## 2.4 Architecture or Workflow

নিচের Mermaid ডায়াগ্রামটি **Diagram 1: Complete LLM Pre-training Pipeline** দেখায়, যেখানে কাঁচা ওয়েব ডেটা থেকে শুরু করে একটি চেকপয়েন্টেড প্রি-ট্রেইন্ড Base Model তৈরি হওয়ার সম্পূর্ণ ধাপ প্রদর্শিত হয়েছে:

```mermaid
flowchart TD
    subgraph DataPipe["1. Data Pipeline (Offline)"]
        D1["Raw Corpus<br/>Web, Books, Code, Papers"] --> D2["Cleaning & Filtering<br/>Quality, Language, PII Removal"]
        D2 --> D3["Deduplication<br/>Exact Hash + MinHash LSH"]
        D3 --> D4["Tokenization & Packing<br/>Fixed-Length Token Blocks"]
    end

    D4 --> S1

    subgraph TrainLoop["2. Self-Supervised Pre-training Loop (GPU Cluster)"]
        S1["Mini-Batch Sampling<br/>Input x[:-1], Target x[1:]"] --> S2["Forward Pass<br/>Transformer Decoder -> Logits"]
        S2 --> S3["Cross-Entropy Loss<br/>Next-Token Prediction Error"]
        S3 --> S4["Backpropagation<br/>Compute Gradients (dL/dw)"]
        S4 --> S5["AdamW Update + LR Schedule<br/>Warmup -> Cosine Decay"]
        S5 -->|"Next Training Step"| S1
    end

    S5 -.->|"Every N Steps"| E1["Save Checkpoint<br/>Weights + Optimizer + Scheduler"]
    S5 -.->|"Periodic Eval"| E2["Validation Set<br/>Val Loss & Perplexity (PPL)"]
    E1 --> F1["Pre-trained Base Model<br/>(Ready for SFT & Fine-Tuning)"]
```

**ডায়াগ্রাম ব্যাখ্যা:** পুরো Pre-training প্রক্রিয়া দুটি প্রধান অংশে বিভক্ত। প্রথম অংশে কাঁচা ডেটা পরিষ্কার, ডুপ্লিকেট মুক্ত এবং টোকেনাইজ করে প্যাকড ব্লকে রূপান্তর করা হয়। দ্বিতীয় অংশে GPU ক্লাস্টারে বারবার `Forward Pass -> Cross-Entropy Loss -> Backpropagation -> AdamW Weight Update` লুপ চলে। নির্দিষ্ট বিরতিতে Validation Loss ও Perplexity পরিমাপ করা হয় এবং Checkpoint সংরক্ষণ করা হয়, যা শেষে একটি **Pre-trained Base Model** প্রদান করে।

---

## 2.5 Mathematical Foundation

### ১. Sequence-Level Causal LM Loss

একটি সিকোয়েন্সে `T` টি টোকেন থাকলে পুরো সিকোয়েন্সের গড় **Cross-Entropy Loss** হলো:

```text
L(θ) = -(1 / T) × ∑_{t=1}^{T} ln P_θ(xₜ | x₁, ..., xₜ₋₁)
```

এখানে `θ` হলো মডেলের সব প্যারামিটার এবং `P_θ(xₜ | x_{<t})` হলো `t` তম অবস্থানে সঠিক টোকেনের জন্য মডেলের দেওয়া Softmax সম্ভাবনা।

### ২. Perplexity (PPL) এর নিউমেরিক্যাল ব্যাখ্যা

**Perplexity** হলো গড় Cross-Entropy Loss এর সূচকীয় (exponential) রূপ:

```text
PPL = exp(L) = e^L
```

ধরুন দুটি ভিন্ন ট্রেনিং স্টেপে Validation Loss পাওয়া গেল:
- **Step 100 (ট্রেনিংয়ের শুরুতে):** `Val Loss = 4.605` -> `PPL = exp(4.605) ≈ 100.0` (মডেল যেন প্রতি ধাপে ১০০টি সম্ভাব্য শব্দের মধ্যে দ্বিধায় আছে)।
- **Step 10,000 (ট্রেনিংয়ের পর):** `Val Loss = 1.609` -> `PPL = exp(1.609) ≈ 5.0` (মডেল এখন গড়ে মাত্র ৫টি প্রাসঙ্গিক শব্দের মধ্যে সিদ্ধান্ত নিচ্ছে)।

সুতরাং **Validation Loss এবং Perplexity যত কমবে, মডেলটি ভাষার কাঠামো তত ভালো শিখেছে**।

### ৩. Weight Update with Decoupled Weight Decay (AdamW)

সাধারণ Gradient Descent এ একটি ওয়েট আপডেট হয় `w_new = w_old - η × g` (যেখানে `η` = Learning Rate, `g` = Gradient)। কিন্তু **AdamW** তে আপডেটটি হয় দুটি অংশে:

```text
w_new = w_old - η × ( m̂ / (√v̂ + ε) ) - η × λ × w_old
```

এখানে:
- `m̂`: Bias-corrected First Moment (গ্রেডিয়েন্টের চলমান গড় বা Momentum)।
- `v̂`: Bias-corrected Second Moment (বর্গকৃত গ্রেডিয়েন্টের গড়, যা প্রতি প্যারামিটারের স্টেপ সাইজ অ্যাডজাস্ট করে)।
- `ε`: শূন্য দিয়ে ভাগ হওয়া এড়াতে খুব ছোট ধ্রুবক (সাধারণত `1e-8`)।
- `λ`: Weight Decay সহগ (যেমন `0.01` বা `0.1`), যা সরাসরি `w_old` থেকে আলাদাভাবে (decoupled) বিয়োগ হয়ে ওয়েটকে নিয়ন্ত্রণে রাখে।

---

## 2.6 Practical Implementation

পুরো ট্রিলিয়ন-টোকেন প্রি-ট্রেইনিং ল্যাপটপে চালানো সম্ভব নয়, তবে **প্রি-ট্রেইনিংয়ের হুবহু একই ইঞ্জিন** (Shifted Self-Supervised Labels, Cross-Entropy Loss, `AdamW`, Linear Warmup + Cosine Decay, Validation Perplexity এবং Checkpoint Save/Resume) আমরা একটি ছোট PyTorch Transformer মডেলে `Qwen2.5` টোকেনাইজারসহ চালিয়ে হাতে-কলমে দেখতে পারি। এটি যেকোনো CPU বা GPU-তে কয়েক সেকেন্ডেই রান করবে।

কোডটি `nextgen-ft-lab/ch02_pretraining_loop.py` নামে সেভ করুন:

```python
# nextgen-ft-lab/ch02_pretraining_loop.py
import math
import os
import torch
import torch.nn as nn
from transformers import AutoTokenizer, get_cosine_schedule_with_warmup

torch.manual_seed(42)
device = "cuda" if torch.cuda.is_available() else "cpu"

# ১. একই Qwen2.5 টোকেনাইজার ব্যবহার (সিরিজ জুড়ে কনসিস্টেন্সি)
tokenizer = AutoTokenizer.from_pretrained("Qwen/Qwen2.5-3B-Instruct")

# ২. ডেমো ট্রেনিং ও ভ্যালিডেশন কর্পাস (বাস্তবে এটি হয় ট্রিলিয়ন টোকেন)
train_texts = [
    "Large Language Models learn language patterns through next token prediction.",
    "Pre-training uses self-supervised learning on massive clean text corpora.",
    "AdamW optimizer with cosine learning rate schedule stabilizes deep training.",
    "Deduplication removes repeated web pages and reduces memorization.",
] * 12  # ডেমো ব্যাচিংয়ের জন্য পুনরাবৃত্তি

val_texts = [
    "Pre-training uses next token prediction on clean text data.",
    "AdamW optimizer stabilizes language model training.",
]

def encode_corpus(texts, block_size=16):
    """সব টেক্সটকে EOS দিয়ে যুক্ত করে নির্দিষ্ট দৈর্ঘ্যের ব্লকে প্যাক করা।"""
    all_ids = []
    for t in texts:
        all_ids.extend(tokenizer.encode(t, add_special_tokens=False))
        all_ids.append(tokenizer.eos_token_id)
    # Input (block_size) + 1 Target shift এর জন্য (block_size + 1) ব্লক তৈরি
    n_blocks = len(all_ids) // (block_size + 1)
    trimmed = all_ids[: n_blocks * (block_size + 1)]
    return torch.tensor(trimmed, dtype=torch.long).view(n_blocks, block_size + 1)

train_blocks = encode_corpus(train_texts, block_size=16)
val_blocks = encode_corpus(val_texts, block_size=16)
print(f"Train blocks: {train_blocks.shape} | Val blocks: {val_blocks.shape}")

# ৩. একটি ক্ষুদ্র শিক্ষামূলক Decoder-only Causal Transformer
class TinyCausalLM(nn.Module):
    def __init__(self, vocab_size, d_model=128, n_heads=4, n_layers=2, max_len=64):
        super().__init__()
        self.tok_emb = nn.Embedding(vocab_size, d_model)
        self.pos_emb = nn.Embedding(max_len, d_model)
        layer = nn.TransformerEncoderLayer(
            d_model=d_model, nhead=n_heads, dim_feedforward=d_model * 4,
            batch_first=True, norm_first=True
        )
        self.blocks = nn.TransformerEncoder(layer, num_layers=n_layers)
        self.ln_f = nn.LayerNorm(d_model)
        self.lm_head = nn.Linear(d_model, vocab_size, bias=False)

    def forward(self, input_ids):
        B, T = input_ids.shape
        pos = torch.arange(T, device=input_ids.device).unsqueeze(0)
        x = self.tok_emb(input_ids) + self.pos_emb(pos)
        # Causal Mask: ভবিষ্যতের টোকেন দেখতে না দেওয়ার জন্য upper-triangular True মাস্ক
        causal_mask = torch.triu(torch.ones(T, T, device=input_ids.device, dtype=torch.bool), diagonal=1)
        x = self.blocks(x, mask=causal_mask)
        return self.lm_head(self.ln_f(x))

vocab_size = tokenizer.vocab_size + 300  # Qwen2.5 স্পেশাল টোকেন কভার করতে
model = TinyCausalLM(vocab_size=vocab_size).to(device)
criterion = nn.CrossEntropyLoss()

# ৪. AdamW + Linear Warmup + Cosine Decay Scheduler
total_steps = 40
optimizer = torch.optim.AdamW(model.parameters(), lr=3e-3, weight_decay=0.01)
scheduler = get_cosine_schedule_with_warmup(
    optimizer, num_warmup_steps=6, num_training_steps=total_steps
)

def evaluate_perplexity(model, blocks):
    model.eval()
    total_loss = 0.0
    with torch.no_grad():
        x = blocks[:, :-1].to(device)  # Input: প্রথম T টোকেন
        y = blocks[:, 1:].to(device)   # Target: ১ ধাপ শিফটেড টোকেন
        logits = model(x)
        loss = criterion(logits.reshape(-1, logits.size(-1)), y.reshape(-1))
        total_loss = loss.item()
    model.train()
    return total_loss, math.exp(min(total_loss, 20.0))

# ৫. Self-Supervised Training Loop + Checkpointing
ckpt_dir = "nextgen-ft-lab/checkpoints"
os.makedirs(ckpt_dir, exist_ok=True)
model.train()

for step in range(1, total_steps + 1):
    # র‍্যান্ডম মিনি-ব্যাচ নির্বাচন
    idx = torch.randint(0, len(train_blocks), (8,))
    batch = train_blocks[idx].to(device)

    x = batch[:, :-1]  # Input tokens
    y = batch[:, 1:]   # Shifted target tokens (Self-Supervised Label)

    optimizer.zero_grad()
    logits = model(x)
    loss = criterion(logits.reshape(-1, logits.size(-1)), y.reshape(-1))
    loss.backward()
    # Gradient Clipping: গ্রেডিয়েন্ট বিস্ফোরণ (Exploding Gradient) রোধ করে
    torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)
    optimizer.step()
    scheduler.step()

    if step % 10 == 0 or step == 1:
        val_loss, val_ppl = evaluate_perplexity(model, val_blocks)
        lr_now = scheduler.get_last_lr()[0]
        print(f"Step {step:02d}/{total_steps} | LR: {lr_now:.5f} | Train Loss: {loss.item():.4f} | Val Loss: {val_loss:.4f} | Val PPL: {val_ppl:.2f}")

# ৬. Checkpoint সেভ ও রিজিউম যাচাই
ckpt_path = os.path.join(ckpt_dir, "ch02_step40.pt")
torch.save({
    "step": total_steps,
    "model_state_dict": model.state_dict(),
    "optimizer_state_dict": optimizer.state_dict(),
    "scheduler_state_dict": scheduler.state_dict(),
}, ckpt_path)
print(f"\nCheckpoint saved successfully to: {ckpt_path}")
```

---

## 2.7 Understanding the Code

- `encode_corpus(..., block_size=16)`: প্রতিটি বাক্যের শেষে `eos_token_id` যোগ করে সব টোকেনকে একটি ধারাবাহিক স্ট্রিমে প্যাক করা হয়েছে। একে `block_size + 1` দৈর্ঘ্যে কাটা হয়েছে যাতে `batch[:, :-1]` হয় ইনপুট এবং `batch[:, 1:]` হয় ১-টোকেন শিফটেড টার্গেট।
- `torch.triu(..., diagonal=1)`: এটিই সেই **Causal Mask**, যা নিশ্চিত করে যে পজিশন `t` কখনোই `t+1` বা তার পরের টোকেন দেখে "নকল" করতে না পারে।
- `logits.reshape(-1, logits.size(-1))`: PyTorch এর `CrossEntropyLoss` আশা করে ২-ডি আকার `(N, Vocab_Size)` এবং টার্গেট ১-ডি আকার `(N,)`। তাই `(Batch, Seq_Len, Vocab)` কে ফ্ল্যাট করে লস হিসাব করা হয়েছে।
- `clip_grad_norm_(..., max_norm=1.0)`: LLM ট্রেনিংয়ে হঠাৎ কোনো অদ্ভুত ব্যাচ থেকে বিশাল গ্র্যাডিয়েন্ট এলে ওয়েট নষ্ট হয়ে যেতে পারে; Gradient Clipping গ্রেডিয়েন্টের দৈর্ঘ্য `1.0` এর মধ্যে সীমাবদ্ধ রাখে।
- `torch.save({...})`: কেবল `model.state_dict()` নয়, সাথে `optimizer_state_dict` এবং `scheduler_state_dict` সেভ করা হয়েছে, যাতে ক্র্যাশের পর রিজিউম করলে AdamW এর মোমেন্টাম ও Cosine LR কার্ভ ঠিক আগের জায়গা থেকেই চালু হয়।

---

## 2.8 Think First

**প্রশ্ন ১:** যদি Self-Supervised ট্রেনিংয়ের সময় আমরা ভুল করে `causal_mask` দিতে ভুলে যাই, তবে Training Loss ও বাস্তব ইনফারেন্সে কী ঘটবে?

<details>
<summary>সমাধান দেখুন</summary>

`causal_mask` না থাকলে মডেল `t` নম্বর অবস্থানে দাঁড়িয়েই ভবিষ্যতের `t+1` টোকেনটি দেখতে পাবে! ফলে ট্রেনিংয়ের সময় মডেল সহজেই উত্তর "নকল" করে `Training Loss` প্রায় `0.0` বানিয়ে ফেলবে। কিন্তু বাস্তব ইনফারেন্সের সময় ভবিষ্যতের টোকেন থাকবে না, ফলে মডেল সম্পূর্ণ অর্থহীন টেক্সট জেনারেট করবে। এটি একটি ক্লাসিক **Data Leakage inside Attention** বাগ।

</details>

**প্রশ্ন ২:** Validation Set ছাড়া শুধু Training Loss দেখে কি বোঝা যাবে মডেল ভালো শিখছে?

<details>
<summary>সমাধান দেখুন</summary>

না। ট্রেনিং কর্পাস ছোট হলে বা ডেটায় ডুপ্লিকেট থাকলে মডেল ট্রেনিং ডেটা মুখস্থ (Overfit) করে `Training Loss` শূন্যের কাছাকাছি নামিয়ে আনতে পারে, অথচ অদেখা ডেটায় `Validation Loss` বাড়তে থাকে। তাই সাধারণীকরণ ক্ষমতা (Generalization) মাপতে সবসময় Held-out Validation Loss ও Perplexity পর্যবেক্ষণ করতে হয়।

</details>

**প্রশ্ন ৩:** একটি `100M` প্যারামিটার মডেলের `AdamW` চেকপয়েন্ট ফাইল কেন শুধু মডেলের ওয়েটের তুলনায় প্রায় ৩ গুণ বড় হয়?

<details>
<summary>সমাধান দেখুন</summary>

কারণ পূর্ণাঙ্গ ট্রেনিং চেকপয়েন্টে মডেলের ওয়েট ছাড়াও AdamW এর দুটি স্টেট টেনসর (`m` এবং `v`) প্রতিটি প্যারামিটারের জন্য সংরক্ষিত থাকে। `FP32` তে ওয়েট `4 bytes`, `m` `4 bytes`, এবং `v` `4 bytes` -> মোট `12 bytes/parameter`, যা শুধু ওয়েটের (`4 bytes`) ঠিক ৩ গুণ।

</details>

---

## 2.9 Test and Verify

স্ক্রিপ্টটি রান করুন:

```bash
python nextgen-ft-lab/ch02_pretraining_loop.py
```

**Expected Output (সম্ভাব্য আউটপুট):**

```text
Train blocks: torch.Size([34, 17]) | Val blocks: torch.Size([1, 17])
Step 01/40 | LR: 0.00050 | Train Loss: 12.1142 | Val Loss: 11.8935 | Val PPL: 146312.40
Step 10/40 | LR: 0.00290 | Train Loss: 5.4218 | Val Loss: 6.3104 | Val PPL: 550.26
Step 20/40 | LR: 0.00201 | Train Loss: 1.8943 | Val Loss: 3.9210 | Val PPL: 50.45
Step 30/40 | LR: 0.00075 | Train Loss: 0.6125 | Val Loss: 3.1842 | Val PPL: 24.15
Step 40/40 | LR: 0.00000 | Train Loss: 0.3410 | Val Loss: 3.0915 | Val PPL: 22.01

Checkpoint saved successfully to: nextgen-ft-lab/checkpoints/ch02_step40.pt
```

**লক্ষ্য করুন:**
- `Step 01` এ Random Weights এর কারণে `Loss ≈ ln(151,943) ≈ 11.93` (একটি সম্পূর্ণ অজ্ঞ মডেলের তাত্ত্বিক প্রারম্ভিক লস হলো `ln(Vocab_Size)`)।
- `Step 01` থেকে `Step 06` পর্যন্ত Warmup চলায় LR বাড়ছে, তারপর Cosine Decay হয়ে `Step 40` এ `0.00000` এ নেমে আসছে।
- `Train Loss` ও `Val PPL` উভয়ই ধারাবাহিকভাবে কমছে।

---

## 2.10 Common Mistakes and Troubleshooting

| সাধারণ ভুল / সমস্যা | কেন ঘটে | সমাধান |
|---|---|---|
| **প্রথম কয়েক স্টেপেই `Loss = NaN`** | Warmup ছাড়া বড় Learning Rate বা Gradient Clipping না থাকা | `num_warmup_steps` (মোট স্টেপের ৩%–৫%) এবং `clip_grad_norm_(max_norm=1.0)` ব্যবহার করুন। |
| **Input ও Target শিফট না করা** | `x = batch` এবং `y = batch` দিলে মডেল বর্তমান টোকেনকেই কপি করা শেখে | সর্বদা `x = batch[:, :-1]` এবং `y = batch[:, 1:]` ব্যবহার করুন (অথবা Hugging Face মডেলকে `labels=input_ids` দিলে সেটি ভেতরে স্বয়ংক্রিয়ভাবে শিফট করে)। |
| **শুধু `model.state_dict()` সেভ করা** | ক্র্যাশের পর রিজিউম করলে AdamW মোমেন্টাম ও LR রিসেট হয়ে Loss Spike হয় | ট্রেনিং রিজিউমের জন্য মডেল, অপটিমাইজার ও শিডিউলার তিনটিই চেকপয়েন্টে সেভ করুন। |
| **Validation Set-এ ডেটা লিকেজ** | Deduplication ছাড়া একই ডকুমেন্ট Train ও Val উভয় সেটেই ঢুকে যাওয়া | Train/Val স্প্লিট করার আগেই Exact ও Near-Deduplication সম্পন্ন করুন। |

---

## 2.11 Experiment

Learning-Rate Warmup ও Weight Decay এর বাস্তব প্রভাব যাচাই করতে নিচের দুটি পরিবর্তন করে স্ক্রিপ্টটি আবার চালান:

1. **No Warmup Test:** `num_warmup_steps=0` এবং `lr=2e-2` দিয়ে রান করুন এবং দেখুন কীভাবে শুরুর স্টেপে Loss অস্থির হয়ে পড়ে বা বেড়ে যায়।
2. **Causal Mask Removal Test:** `x = self.blocks(x, mask=causal_mask)` লাইনটি সাময়িকভাবে `x = self.blocks(x)` করে দেখুন `Train Loss` কীভাবে অস্বাভাবিক দ্রুত কমে যায়। এরপর আবার `mask=causal_mask` ফিরিয়ে আনুন।

---

## 2.12 Checkpoint

- [ ] কাঁচা ওয়েব ডেটা থেকে Deduplication কেন অপরিহার্য?
- [ ] Self-Supervised Learning-এ `x = batch[:, :-1]` ও `y = batch[:, 1:]` কীভাবে কাজ করে?
- [ ] `AdamW` এর `Decoupled Weight Decay` ও দুটি Optimizer State (`m`, `v`) কী কাজ করে?
- [ ] Linear Warmup + Cosine Decay কেন স্ট্যান্ডার্ড শিডিউল?
- [ ] `Validation Loss = 2.0` হলে Perplexity কত হবে (`exp(2.0) ≈ 7.39`)?
- [ ] কখন From-Scratch Pre-training আর কখন Pre-trained Fine-Tuning বেছে নেবেন?

---

## 2.13 Chapter Summary

- **Pre-training** হলো বিশাল, পরিষ্কার এবং ডুপ্লিকেট-মুক্ত টেক্সট কর্পাসের ওপর **Self-Supervised Next-Token Prediction** এর মাধ্যমে একটি সাধারণ Base Model তৈরি করার প্রক্রিয়া।
- ট্রেনিংয়ের কেন্দ্রে আছে একটি পুনরাবৃত্ত লুপ: `Forward Pass -> Cross-Entropy Loss -> Backpropagation -> Gradient Clipping -> AdamW Update -> LR Schedule`।
- **Warmup + Cosine Decay** ট্রেনিং স্থিতিশীল রাখে, **Checkpoints** দীর্ঘ ট্রেনিংকে ক্র্যাশ থেকে রক্ষা করে, এবং **Validation Perplexity** মডেলের প্রকৃত সাধারণীকরণ ক্ষমতা পরিমাপ করে।
- শূন্য থেকে LLM ট্রেইন করতে বিশাল ডেটা ও শত শত GPU প্রয়োজন; তাই প্রায় সব বাস্তব অ্যাপ্লিকেশনেই প্রি-ট্রেইন্ড মডেল নিয়ে **Fine-Tuning** করা হয়।

**পরবর্তী ধাপ:** Chapter 3-এ আমরা দেখব একটি Pre-trained **Base Model** কেন সরাসরি মানুষের নির্দেশ (Instruction) অনুসরণ করতে পারে না, এবং **Pre-training -> SFT -> Alignment** এই ৩টি ধাপে কীভাবে একটি Base Model থেকে ChatGPT বা `Qwen2.5-Instruct` এর মতো চ্যাটবট তৈরি হয়।

---

## 2.14 Additional Resources

- **AdamW Original Paper:** Loshchilov & Hutter (2019), [*Decoupled Weight Decay Regularization*](https://arxiv.org/abs/1711.05101)
- **Compute-Optimal Pre-training (Chinchilla):** Hoffmann et al. (2022), [*Training Compute-Optimal Large Language Models*](https://arxiv.org/abs/2203.15556)
- **Pre-training Data Cleaning & Deduplication:** Penedo et al. (2024), [*The FineWeb Datasets: Decanting the Web for the Finest Text Data at Scale*](https://arxiv.org/abs/2406.17557)
- **Official Documentation:** [PyTorch `torch.optim.AdamW`](https://pytorch.org/docs/stable/generated/torch.optim.AdamW.html) এবং [Hugging Face Optimization Schedules](https://huggingface.co/docs/transformers/main_classes/optimizer_schedules)
