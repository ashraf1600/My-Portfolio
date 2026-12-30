---
title: "Chapter 4: What Is Fine-Tuning?"
description: "Fine-Tuning কী, কেন প্রয়োজন, Pre-trained vs Fine-tuned Model, Domain/Task/Behaviour Adaptation, Knowledge vs Behaviour Adaptation, Catastrophic Forgetting, Overfitting ও Underfitting এর সম্পূর্ণ বাংলা ব্যাখ্যা।"
head:
  - - meta
    - name: keywords
      content: what is fine-tuning llm bangla, domain adaptation task adaptation, knowledge vs behaviour adaptation, catastrophic forgetting llm, overfitting underfitting fine-tuning, llm fine-tuning chapter 4
---

# Chapter 4: What Is Fine-Tuning?

## 4.1 Introduction

Part I-এ আপনি শিখেছেন কীভাবে একটি LLM তৈরি হয় (Pre-training -> SFT -> Alignment)। এখন Part II-এ আমরা সরাসরি **Fine-Tuning** এর গভীরে প্রবেশ করছি। একটি সাধারণ প্রি-ট্রেইন্ড বা জেনারেল-পারপাস চ্যাট মডেল (`Qwen2.5-3B-Instruct` এর মতো) অনেক কাজই মোটামুটি ভালো করতে পারে, কিন্তু যখন আপনি এটিকে কোনো বাস্তব প্রোডাকশন সিস্টেমে ব্যবহার করতে যান, তখন বেশ কিছু বাস্তব সীমাবদ্ধতা সামনে আসে:

- প্রতিবার ২,০০০ টোকেনের লম্বা System Prompt আর ১০টি Few-shot উদাহরণ পাঠাতে গিয়ে **API/GPU খরচ ও Latency** বেড়ে যায়।
- মডেলটি ৯০% সময় সঠিক JSON দিলেও ১০% সময় অপ্রয়োজনীয় ভূমিকা লিখে আপনার ব্যাকএন্ড পার্সার ভেঙে দেয়।
- আপনার নির্দিষ্ট ডোমেইন (যেমন বাংলা মেডিকেল নোট, দেশীয় ব্যাংকিং টার্ম বা কোম্পানির নিজস্ব কোড স্টাইল) মডেলটি স্বাভাবিকভাবে ধরে রাখতে পারে না।

এই সমস্যাগুলোর সুনির্দিষ্ট ইঞ্জিনিয়ারিং সমাধান হলো **Fine-Tuning**। তবে Fine-Tuning কোনো জাদুর কাঠি নয়; ভুলভাবে করলে মডেল তার আগের সাধারণ বুদ্ধিমত্তা হারিয়ে ফেলতে পারে (**Catastrophic Forgetting**) অথবা ডেটা মুখস্থ করে ফেলতে পারে (**Overfitting**)। এই অধ্যায়ে আমরা Fine-Tuning এর প্রকৃত অর্থ, এর চারটি অ্যাডাপ্টেশন ধরন এবং সবচেয়ে বড় ঝুঁকিগুলো স্পষ্টভাবে বুঝব।

---

## 4.2 Learning Objectives

এই অধ্যায় শেষে আপনি পারবেন:

- **Explain** Fine-Tuning এর মূল ধারণা এবং একটি Pre-trained Model থেকে Fine-tuned Model কীভাবে আলাদা হয়।
- **Distinguish** Domain Adaptation, Task-Specific Adaptation এবং Behaviour/Style Adaptation এর মধ্যে পার্থক্য।
- **Evaluate** Knowledge Adaptation বনাম Behaviour Adaptation এবং কেন নতুন তথ্য শেখাতে কেবল SFT ব্যবহার করলে Hallucination বাড়তে পারে।
- **Diagnose** Catastrophic Forgetting, Overfitting এবং Underfitting এর লক্ষণ, কারণ এবং প্রাথমিক প্রতিরোধ কৌশল।
- **Implement** একটি ডুয়াল-প্রোব ডায়াগনস্টিক স্ক্রিপ্ট, যা টাস্কের উন্নতি ও সাধারণ জ্ঞান ধরে রাখার ক্ষমতা (General Retention) একসাথে পরিমাপ করে।

---

## 4.3 Understanding the Concept

### Fine-Tuning কী?

**Fine-Tuning** হলো একটি ইতিমধ্যে প্রি-ট্রেইন্ড মডেলকে (Base বা Instruct) তুলনামূলক ছোট, সুনির্দিষ্ট এবং উচ্চমানের ডেটাসেটের ওপর আরও কিছুটা ট্রেইন করে তার Weights-গুলোকে নির্দিষ্ট **Task**, **Domain** অথবা **Behaviour**-এর জন্য সূক্ষ্মভাবে অভিযোজিত করার প্রক্রিয়া।

এখানে **"Fine"** শব্দটি অত্যন্ত অর্থবহ: আমরা মডেলের সব ওয়েট নতুন করে বদলে ফেলি না; বরং খুব ছোট **Learning Rate** (যেমন `2e-5` বা `2e-4`, যা Pre-training এর তুলনায় অনেক কম) ব্যবহার করে ওয়েটগুলোতে সূক্ষ্ম সমন্বয় (`ΔW`) আনি, যাতে আগের অর্জিত ভাষা ও যুক্তি অক্ষুণ্ণ রেখে নতুন দক্ষতা যুক্ত হয়।

### বাস্তব জীবনের উপমা (Real-World Analogy)

ধরুন আপনি একজন দক্ষ **সাধারণ ড্রাইভার** (Pre-trained Model), যিনি শহরের স্বাভাবিক রাস্তায় গাড়ি চালানোর সব নিয়ম জানেন। এবার তাঁকে একটি **ফর্মুলা রেসিং ট্র্যাক** অথবা **পাহাড়ি আঁকাবাঁকা রাস্তায়** (Specific Domain/Task) গাড়ি চালাতে হবে।

তাঁকে নতুন করে স্টিয়ারিং ধরা বা ব্রেক চাপা শেখাতে হবে না (Pre-training ইতিমধ্যেই আছে)। কেবল কয়েক সপ্তাহের বিশেষ প্রশিক্ষণের (Fine-Tuning) মাধ্যমে তাঁর পেশীস্মৃতি ও রিফ্লেক্সকে (Weights) পাহাড়ি রাস্তার বাঁকের জন্য সূক্ষ্মভাবে মানিয়ে নেওয়া হবে।

---

### Pre-trained Model বনাম Fine-Tuned Model

| বৈশিষ্ট্য | Pre-trained / General Model | Fine-Tuned Model |
|---|---|---|
| **দক্ষতার পরিসর** | বিস্তৃত (Generalist: সব বিষয়েই মোটামুটি ধারণা) | কেন্দ্রীভূত (Specialist: নির্দিষ্ট টাস্ক বা ডোমেইনে উচ্চ নির্ভুলতা) |
| **Prompt দৈর্ঘ্য** | প্রতিবার লম্বা নির্দেশনা ও Few-shot উদাহরণ লাগে | সংক্ষিপ্ত প্রম্পটেই কাঙ্ক্ষিত ফরম্যাট ও টোন ধরে রাখে |
| **আউটপুট কনসিস্টেন্সি** | মাঝে মাঝে ফরম্যাট বা টোন বদলে যেতে পারে | স্ট্রাকচার্ড আউটপুট (JSON, SQL, বাংলা টিউটর স্টাইল) অত্যন্ত স্থিতিশীল |
| **ছোট মডেলের ক্ষমতা** | ছোট `3B` মডেল জটিল স্পেশাল টাস্কে দুর্বল হতে পারে | সঠিকভাবে ফাইন-টিউন করা `3B` মডেল নির্দিষ্ট টাস্কে অনেক বড় জেনারেল মডেলের সমকক্ষ হতে পারে |
| **রক্ষণাবেক্ষণ** | কোনো ট্রেনিং বা হোস্টিং ঝামেলা নেই | ডেটাসেট ভার্সনিং, ট্রেনিং ও কাস্টম মডেল হোস্টিং প্রয়োজন |

---

### Fine-Tuning এর ৪টি মূল অ্যাডাপ্টেশন ধরন

#### ১. Domain Adaptation (ডোমেইন অভিযোজন)
যখন একটি নির্দিষ্ট ক্ষেত্রের বিশেষ পরিভাষা, লেখার ধরন এবং ধারণাগুলো সাধারণ ওয়েব ডেটায় কম থাকে, তখন মডেলকে সেই ডোমেইনের সাথে মানিয়ে নেওয়া হয়।
- **উদাহরণ:** বাংলাদেশের আইন ও আদালতের নথিপত্র, বাংলা ক্লিনিক্যাল ডায়াগনসিস নোট, বা টেলিকম নেটওয়ার্ক লগ বিশ্লেষণ।

#### ২. Task-Specific Adaptation (নির্দিষ্ট টাস্ক অভিযোজন)
মডেলকে একটি সুনির্দিষ্ট ইনপুট-টু-আউটপুট কাজে সর্বোচ্চ নির্ভুলতা অর্জনের জন্য ট্রেইন করা হয়।
- **উদাহরণ:** বাংলা গ্রাহক রিভিউ থেকে строго একটি নির্দিষ্ট JSON স্কিমায় `{sentiment, category, urgency}` এক্সট্রাক্ট করা, অথবা প্রাকৃতিক ভাষা থেকে কোম্পানির PostgreSQL স্কিমা অনুযায়ী নির্ভুল SQL তৈরি করা।

#### ৩. Behaviour ও Style Adaptation (আচরণ ও স্টাইল অভিযোজন)
মডেল কীভাবে কথা বলবে, কতটা সংক্ষেপে উত্তর দেবে, কোন ফরম্যাটে ব্যাখ্যা সাজাবে, অথবা অনিশ্চিত হলে কীভাবে উত্তর দিতে অস্বীকার করবে তা শেখানো হয়।
- **উদাহরণ:** আমাদের **NextGen AI Bangla Tutor** প্রজেক্টে মডেলটিকে শেখানো যেন প্রতিটি উত্তর সহজ বাংলায়, উপমা ও কোড উদাহরণসহ দেয় এবং তথ্য না জানলে বানিয়ে না বলে।

#### ৪. Knowledge Adaptation বনাম Behaviour Adaptation (অত্যন্ত গুরুত্বপূর্ণ পার্থক্য)

নতুন ডেভেলপাররা প্রায়ই একটি বড় ভুল ধারণা পোষণ করেন: *"আমি কোম্পানির ৫০০টি পলিসি PDF দিয়ে LLM ফাইন-টিউন করলেই মডেল সব তথ্য নির্ভুলভাবে মনে রাখবে!"*

গবেষণা (যেমন Gekhman et al., 2024) স্পষ্টভাবে প্রমাণ করেছে যে **Behaviour Adaptation** এবং **Knowledge Adaptation** এক জিনিস নয়:

| তুলনার দিক | Behaviour / Skill Adaptation | Factual Knowledge Adaptation |
|---|---|---|
| **কী শেখানো হয়** | টোন, আউটপুট ফরম্যাট, কোডিং স্টাইল, ধাপে ধাপে যুক্তি, বাংলা ব্যাখ্যার ভঙ্গি | নতুন তারিখ, পণ্যের দাম, কোম্পানির গতকালের পলিসি, বিরল ফ্যাক্ট |
| **Fine-Tuning কতটা কার্যকর?** | **অত্যন্ত কার্যকর** (অল্প কয়েকশ-কয়েক হাজার উদাহরণেই দুর্দান্ত ফল) | **সীমিত ও ঝুঁকিপূর্ণ** (অজানা ফ্যাক্ট জোর করে SFT করালে মডেলের Hallucination প্রবণতা উল্টো বাড়তে পারে) |
| **আপডেট করা কতটা সহজ?** | স্টাইল খুব কম বদলায়, তাই একবার Fine-Tune করলেই দীর্ঘদিন চলে | তথ্য প্রতিদিন বদলায়; প্রতিবার নতুন করে মডেল ট্রেন করা অবাস্তব |
| **সেরা সমাধান** | **Fine-Tuning (LoRA / QLoRA / DPO)** | **RAG (Retrieval-Augmented Generation)** (Chapter 5-এ বিস্তারিত) |

::: warning গবেষণা-ভিত্তিক সতর্কতা
ফাইন-টিউনিংকে কখনোই "নির্ভরযোগ্য ডেটাবেজ" হিসেবে ব্যবহার করবেন না। Fine-Tuning মডেলের **কথা বলার ভঙ্গি ও কাজের দক্ষতা (How to answer)** বদলাতে সেরা; আর **সঠিক ও সাম্প্রতিক তথ্য (What to answer)** সরবরাহ করতে RAG সেরা।
:::

---

### Fine-Tuning এর ৩টি বড় ঝুঁকি

#### ১. Catastrophic Forgetting (বিপর্যয়কর বিস্মৃতি)

**Catastrophic Forgetting** হলো এমন একটি সমস্যা যেখানে নতুন কোনো টাস্কে Fine-Tuning করার সময় মডেলের Weights এত বেশি পরিবর্তিত হয়ে যায় যে এটি তার আগের শেখা সাধারণ দক্ষতাগুলো (যেমন সাধারণ যুক্তি, কোডিং, ইংরেজি বোঝা বা বেসিক সেফটি) ভুলে যেতে শুরু করে।

```text
আগে (Pre-trained Qwen2.5-3B-Instruct):
  JSON Extraction: 72% | General Math & Reasoning: 85% | Bangla Chat: 80%

অতিরিক্ত আগ্রাসী Fine-Tuning এর পর (Catastrophic Forgetting):
  JSON Extraction: 97% | General Math & Reasoning: 38% (ধস!) | Bangla Chat: 42% (ধস!)
```

**কেন ঘটে এবং কীভাবে কমাবেন?**
- **কারণ:** বড় Learning Rate, অনেক বেশি Epoch, সব প্যারামিটার একসাথে আপডেট করা (Full Fine-Tuning), অথবা অত্যন্ত সংকীর্ণ একমুখী ডেটাসেট।
- **প্রতিরোধ:** ছোট Learning Rate, **PEFT/LoRA** ব্যবহার (যেখানে মূল ওয়েট `W₀` ফ্রোজেন থাকে; Chapter 9), এবং ট্রেনিং ডেটায় ১০%–২০% সাধারণ ইনস্ট্রাকশন ডেটা মিশিয়ে দেওয়া (**Data Replay / Mixing**)।

#### ২. Overfitting (অতিরিক্ত মুখস্থ করা)

যখন মডেল ট্রেনিং ডেটাসেটের সাধারণ নিয়ম না শিখে প্রতিটি উদাহরণ হুবহু মুখস্থ করে ফেলে, তখন তাকে **Overfitting** বলে।
- **লক্ষণ:** `Training Loss` ক্রমাগত কমে শূন্যের কাছে চলে যায় (`0.15`), কিন্তু `Validation Loss` কমার বদলে বাড়তে থাকে (`1.8 -> 2.4`)।
- **বাস্তব ফল:** ট্রেনিং ডেটার মতো দেখতে প্রম্পটে নিখুঁত উত্তর দেয়, কিন্তু একটু ভিন্নভাবে প্রশ্ন করলেই অর্থহীন পুনরাবৃত্তি বা ভুল উত্তর দেয়।
- **কারণ:** ডেটাসেট খুব ছোট, অনেক বেশি Epoch (যেমন ১০+ Epoch), অথবা ডেটায় প্রচুর ডুপ্লিকেট থাকা।

#### ৩. Underfitting (পর্যাপ্ত না শেখা)

যখন মডেল নতুন টাস্ক বা ফরম্যাটের মূল প্যাটার্নটুকুও শিখতে ব্যর্থ হয়, তখন তাকে **Underfitting** বলে।
- **লক্ষণ:** `Training Loss` এবং `Validation Loss` উভয়ই উচ্চ অবস্থায় স্থির থাকে এবং তেমন কমে না; ফাইন-টিউনড মডেলের উত্তর প্রায় আগের বেস মডেলের মতোই থেকে যায়।
- **কারণ:** Learning Rate অতিরিক্ত কম (`1e-7`), খুব কম ট্রেনিং স্টেপ, LoRA Rank (`r`) খুব ছোট, অথবা ডেটাসেটে প্রচুর নয়েজ ও অসংগত ফরম্যাট থাকা।

```text
Loss
 ^
 | \  Train Loss (নিচে নামছে)        / Val Loss (বাড়ছে = Overfitting!)
 |  \                               /
 |   \           * Optimal Stop    /
 |    \_________/_________________/__
 |              \____________________ -> Train Loss (খুব নিচে)
 +---------------------------------------> Epochs / Steps
    Underfitting   Good Fit   Overfitting
```

---

## 4.4 Architecture or Workflow

নিচের Mermaid ডায়াগ্রামটি দেখায় কীভাবে একটি Pre-trained Model-এর ওয়েটে সূক্ষ্ম পরিবর্তন (`ΔW`) এনে Fine-Tuning করা হয় এবং কোন পরিস্থিতিতে তা সফল অ্যাডাপ্টেশন বা ব্যর্থতার (Overfitting / Catastrophic Forgetting) দিকে যায়:

```mermaid
flowchart TD
    A["Pre-trained Model (W₀)<br/>সাধারণ ভাষা, যুক্তি ও বিশ্বজ্ঞান"] --> B["Fine-Tuning Process<br/>Small LR + Curated Task Dataset"]
    B --> C{"Weight Shift (ΔW) এবং<br/>Data Quality কেমন?"}

    C -->|"খুব ছোট ΔW / কম স্টেপ"| D["Underfitting<br/>নতুন টাস্ক শিখতে ব্যর্থ"]
    C -->|"নিয়ন্ত্রিত ΔW + পরিচ্ছন্ন ডেটা<br/>+ Early Stopping"| E["Successful Adaptation (W₀ + ΔW)<br/>Domain / Task / Style দক্ষতা অর্জন<br/>+ সাধারণ জ্ঞান অক্ষুণ্ণ"]
    C -->|"অতিরিক্ত Epochs / ছোট ডেটা"| F["Overfitting<br/>ট্রেনিং ডেটা মুখস্থ, নতুন প্রম্পটে ব্যর্থ"]
    C -->|"বড় LR / আগ্রাসী Full Update"| G["Catastrophic Forgetting<br/>আগের সাধারণ দক্ষতা ও সেফটি নষ্ট"]
```

**ডায়াগ্রাম ব্যাখ্যা:** Fine-Tuning এর মূল চ্যালেঞ্জ হলো **Stability-Plasticity Trade-off** বজায় রাখা। মডেলকে যথেষ্ট নমনীয় (Plastic) হতে হবে যাতে সে নতুন টাস্ক শিখতে পারে (Underfitting এড়ানো), আবার যথেষ্ট স্থিতিশীল (Stable) থাকতে হবে যাতে সে আগের প্রি-ট্রেইন্ড জ্ঞান ভুলে না যায় (Catastrophic Forgetting এড়ানো)।

---

## 4.5 Mathematical Foundation

Fine-Tuning কে গাণিতিকভাবে প্রি-ট্রেইন্ড ওয়েট `W₀` এর চারপাশে একটি নিয়ন্ত্রিত অপটিমাইজেশন হিসেবে দেখা যায়:

```text
W_tuned = W₀ + ΔW
```

এখানে লক্ষ্য হলো টাস্ক ডেটাসেট `D_task` এর ওপর Loss কমানো, কিন্তু একই সাথে `W_tuned` যেন `W₀` থেকে অতিরিক্ত দূরে সরে না যায়:

```text
Minimize:  L_task(W₀ + ΔW)  +  λ × ||ΔW||²
```

প্রতিটি অংশের অর্থ:
- `W₀`: Pre-trained মডেলের মূল ওয়েট।
- `ΔW`: Fine-Tuning এর ফলে ওয়েটের মোট পরিবর্তন।
- `L_task(W₀ + ΔW)`: আপনার নির্দিষ্ট টাস্ক বা ডোমেইন ডেটাসেটে Cross-Entropy Loss।
- `λ × ||ΔW||²`: একটি নিয়ন্ত্রণমূলক ধারণা (Weight Decay বা LoRA-র Low-Rank সীমাবদ্ধতা দিয়ে বাস্তবে প্রয়োগ হয়), যা `ΔW` কে ছোট ও সুশৃঙ্খল রেখে Catastrophic Forgetting রোধ করে।

### Generalization Gap (Overfitting পরিমাপ)

প্রতিটি ইভ্যালুয়েশন ধাপে নিচের পার্থক্যটি পর্যবেক্ষণ করা হয়:

```text
Generalization Gap = L_val - L_train
```

- **Underfitting:** `L_train = 2.80`, `L_val = 2.85` (দুটোই অনেক বেশি)।
- **Good Fit:** `L_train = 0.72`, `L_val = 0.81` (`Gap = 0.09`, দুটোই কম ও কাছাকাছি)।
- **Overfitting:** `L_train = 0.12`, `L_val = 1.95` (`Gap = 1.83`, ভ্যালিডেশন লস বেড়ে গেছে)।

---

## 4.6 Practical Implementation

একজন সিরিয়াস ML ইঞ্জিনিয়ার Fine-Tuning এর আগে ও পরে শুধু টাস্কের লস দেখেন না; তিনি পাশাপাশি একটি **General Retention Probe** চালিয়ে দেখেন মডেল তার সাধারণ ভাষা দক্ষতা হারাল কিনা। নিচের স্ক্রিপ্টটি `Qwen/Qwen2.5-3B-Instruct` এর ওপর একটি **Domain Task Probe** এবং একটি **General Knowledge Retention Probe** এর বেসলাইন লস ও Perplexity মাপার টেমপ্লেট তৈরি করে, যা আপনি পরের চ্যাপ্টারগুলোতে আপনার ফাইন-টিউনড মডেলের সাথে সরাসরি তুলনা করতে পারবেন।

কোডটি `nextgen-ft-lab/ch04_diagnose_adaptation.py` নামে সেভ করুন:

```python
# nextgen-ft-lab/ch04_diagnose_adaptation.py
import math
import torch
from transformers import AutoTokenizer, AutoModelForCausalLM

MODEL_ID = "Qwen/Qwen2.5-3B-Instruct"
device = "cuda" if torch.cuda.is_available() else "cpu"
dtype = torch.bfloat16 if (device == "cuda" and torch.cuda.is_bf16_supported()) else torch.float32

# ১. টার্গেট টাস্ক প্রোব (ধরুন আমরা নির্দিষ্ট JSON ফরম্যাটে বাংলা সাপোর্ট টিকিট এক্সট্রাকশন শিখাব)
TASK_VALIDATION_SAMPLES = [
    (
        "Extract ticket JSON: 'আমার পেমেন্ট কেটে নিয়েছে কিন্তু কোর্স আনলক হয়নি।'",
        '{"category": "billing", "urgency": "high", "language": "bn"}'
    ),
    (
        "Extract ticket JSON: 'ভিডিও প্লে করার সময় বাফারিং হচ্ছে।'",
        '{"category": "technical", "urgency": "medium", "language": "bn"}'
    ),
]

# ২. জেনারেল রিটেনশন প্রোব (Catastrophic Forgetting ধরার জন্য সম্পূর্ণ আলাদা সাধারণ প্রশ্ন)
GENERAL_RETENTION_SAMPLES = [
    (
        "What is the time complexity of binary search?",
        "The time complexity of binary search is O(log n) in the worst and average cases."
    ),
    (
        "Explain photosynthesis in one sentence.",
        "Photosynthesis is the process by which green plants convert sunlight, water, and carbon dioxide into glucose and oxygen."
    ),
]

def compute_response_loss(model, tokenizer, samples):
    """কেবল Assistant-এর Response টোকেনের ওপর গড় Cross-Entropy Loss ও Perplexity হিসাব করে।"""
    model.eval()
    losses = []

    for prompt, target_response in samples:
        prompt_msgs = [{"role": "user", "content": prompt}]
        full_msgs = [
            {"role": "user", "content": prompt},
            {"role": "assistant", "content": target_response},
        ]

        prompt_text = tokenizer.apply_chat_template(prompt_msgs, tokenize=False, add_generation_prompt=True)
        full_text = tokenizer.apply_chat_template(full_msgs, tokenize=False, add_generation_prompt=False)

        prompt_ids = tokenizer(prompt_text, add_special_tokens=False)["input_ids"]
        full_ids = tokenizer(full_text, return_tensors="pt", add_special_tokens=False)["input_ids"].to(model.device)

        # Prompt অংশের লেবেল -100 করে মাস্ক করা, যাতে কেবল Response অংশে Loss হিসাব হয়
        labels = full_ids.clone()
        labels[:, : len(prompt_ids)] = -100

        with torch.no_grad():
            outputs = model(input_ids=full_ids, labels=labels)
            losses.append(outputs.loss.item())

    avg_loss = sum(losses) / len(losses)
    return avg_loss, math.exp(min(avg_loss, 20.0))

if __name__ == "__main__":
    tokenizer = AutoTokenizer.from_pretrained(MODEL_ID)
    model = AutoModelForCausalLM.from_pretrained(
        MODEL_ID,
        torch_dtype=dtype,
        device_map="auto" if device == "cuda" else None,
    )

    task_loss, task_ppl = compute_response_loss(model, tokenizer, TASK_VALIDATION_SAMPLES)
    gen_loss, gen_ppl = compute_response_loss(model, tokenizer, GENERAL_RETENTION_SAMPLES)

    print(f"Baseline Evaluation for: {MODEL_ID}")
    print(f"  Target Task Val Loss       : {task_loss:.4f} | PPL: {task_ppl:.2f}")
    print(f"  General Retention Val Loss : {gen_loss:.4f} | PPL: {gen_ppl:.2f}")
    print("\nGoal after Fine-Tuning:")
    print("  -> Target Task Loss উল্লেখযোগ্যভাবে কমবে (Adaptation সফল)")
    print("  -> General Retention Loss প্রায় অপরিবর্তিত থাকবে (No Catastrophic Forgetting)")
```

---

## 4.7 Understanding the Code

- `TASK_VALIDATION_SAMPLES` বনাম `GENERAL_RETENTION_SAMPLES`: দুটি আলাদা প্রোব সেট রাখা হয়েছে। প্রথমটি পরিমাপ করে মডেল আপনার কাস্টম JSON ফরম্যাট কতটা ভালো শিখছে; দ্বিতীয়টি সতর্কঘণ্টা হিসেবে কাজ করে যাতে বোঝা যায় মডেল সাধারণ কম্পিউটার সায়েন্স বা বিজ্ঞান ভুলে যাচ্ছে কিনা।
- `labels[:, : len(prompt_ids)] = -100`: PyTorch এর `CrossEntropyLoss` ডিফল্টভাবে `-100` মানকে উপেক্ষা (`ignore_index=-100`) করে। এর মাধ্যমে নিশ্চিত করা হয়েছে যে শুধু কাঙ্ক্ষিত উত্তরের ওপরই Loss পরিমাপ হচ্ছে।
- `model(input_ids=full_ids, labels=labels)`: Hugging Face Causal LM মডেলগুলো `labels` পাস করলে ভেতরে স্বয়ংক্রিয়ভাবে ১-টোকেন শিফট করে Cross-Entropy Loss রিটার্ন করে।

---

## 4.8 Think First

**প্রশ্ন ১:** আপনার কোম্পানির প্রোডাক্ট প্রাইস প্রতিদিন আপডেট হয়। একজন টিমমেট বললেন, *"প্রতিদিন রাতে নতুন প্রাইস লিস্ট দিয়ে LLM ফাইন-টিউন করে দেব!"* — এই সিদ্ধান্তে কী কী সমস্যা আছে?

<details>
<summary>সমাধান দেখুন</summary>

এখানে তিনটি বড় সমস্যা রয়েছে:
1. **Knowledge vs Behaviour ভুল প্রয়োগ:** দ্রুত পরিবর্তনশীল সংখ্যাসূচক তথ্য (যেমন প্রাইস) ফাইন-টিউনিংয়ে নির্ভরযোগ্যভাবে সংরক্ষিত হয় না এবং মডেল পুরোনো বা বানানো দাম বলে হ্যালুসিনেট করতে পারে।
2. **অতিরিক্ত খরচ ও রক্ষণাবেক্ষণ:** প্রতিদিন GPU ট্রেনিং, ইভ্যালুয়েশন ও মডেল রি-ডিপ্লয় করা অত্যন্ত ব্যয়বহুল ও ঝুঁকিপূর্ণ।
3. **সঠিক সমাধান:** প্রাইস লিস্ট একটি ডেটাবেজ বা RAG/Tool-Calling সিস্টেমে রাখা, যাতে রিয়েল-টাইমে ১০০% নির্ভুল তথ্য পাওয়া যায়।

</details>

**প্রশ্ন ২:** Fine-Tuning এর ৩য় Epoch শেষে দেখা গেল `Task Train Loss = 0.08`, `Task Val Loss = 2.10`, এবং `General Retention Loss = 4.50` (বেসলাইন ছিল `0.65`)। এখানে কী কী সমস্যা একসাথে ঘটেছে?

<details>
<summary>সমাধান দেখুন</summary>

এখানে একইসাথে দুটি সমস্যা ঘটেছে:
1. **Overfitting:** `Train Loss (0.08)` এবং `Val Loss (2.10)` এর মধ্যে বিশাল ব্যবধান প্রমাণ করে মডেল ট্রেনিং ডেটা মুখস্থ করে ফেলেছে।
2. **Catastrophic Forgetting:** `General Retention Loss` `0.65` থেকে `4.50` হয়ে যাওয়া প্রমাণ করে মডেল তার আগের সাধারণ জ্ঞান ও ভাষার ক্ষমতা মারাত্মকভাবে হারিয়ে ফেলেছে। সমাধান: আগের Checkpoint-এ ফিরে যাওয়া, Learning Rate কমানো এবং LoRA + Data Replay ব্যবহার করা।

</details>

---

## 4.9 Test and Verify

স্ক্রিপ্টটি রান করুন (ফ্রি Colab T4 বা 12GB+ RAM মেশিনে):

```bash
python nextgen-ft-lab/ch04_diagnose_adaptation.py
```

**Expected Output (সম্ভাব্য আউটপুট):**

```text
Baseline Evaluation for: Qwen/Qwen2.5-3B-Instruct
  Target Task Val Loss       : 1.9420 | PPL: 6.97
  General Retention Val Loss : 0.6185 | PPL: 1.86

Goal after Fine-Tuning:
  -> Target Task Loss উল্লেখযোগ্যভাবে কমবে (Adaptation সফল)
  -> General Retention Loss প্রায় অপরিবর্তিত থাকবে (No Catastrophic Forgetting)
```

*(লক্ষ্য করুন: প্রি-ট্রেইন্ড মডেলটি সাধারণ প্রশ্নে ইতিমধ্যেই অত্যন্ত আত্মবিশ্বাসী (`PPL ≈ 1.86`), কিন্তু আপনার কাস্টম JSON স্কিমা ও কী-নেমিং কনভেনশন আগে থেকে না জানায় Target Task-এ `PPL` তুলনামূলক বেশি (`≈ 6.97`)। Fine-Tuning এর পর লক্ষ্য হবে Target Task `PPL` কমিয়ে `< 1.5` আনা, অথচ General Retention `PPL` যেন `~1.8 - 2.1` এর মধ্যেই থাকে।)*

---

## 4.10 Common Mistakes and Troubleshooting

| সাধারণ ভুল / সমস্যা | কেন ঘটে | সমাধান |
|---|---|---|
| **নতুন ফ্যাক্ট মুখস্থ করাতে শুধু SFT করা** | LLM ওয়েট এক্স্যাক্ট ডেটাবেজের মতো কাজ করে না | ডায়নামিক ও ফ্যাকচুয়াল তথ্যের জন্য RAG ব্যবহার করুন; ফরম্যাট ও স্কিলের জন্য Fine-Tuning। |
| **১০–২০ Epoch ধরে LLM ফাইন-টিউন করা** | প্রি-ট্রেইন্ড LLM ২–৩ Epoch-এই মানিয়ে নেয়; বেশি Epoch-এ Overfit করে | সাধারণত ১ থেকে ৩ Epoch দিয়ে শুরু করুন এবং Validation Loss দেখে Early Stopping ব্যবহার করুন। |
| **Pre-training এর বড় LR Fine-Tuning-এ দেওয়া** | বড় LR মূল ওয়েট `W₀` ধ্বংস করে Catastrophic Forgetting ঘটায় | Full FT-এ `1e-5` থেকে `5e-5`, আর LoRA/QLoRA-তে `1e-4` থেকে `2e-4` রেঞ্জ দিয়ে শুরু করুন। |
| **শুধু টাস্ক অ্যাকুরেসি মাপা** | মডেল টাস্কে ভালো করলেও সাধারণ চ্যাট বা সেফটি নষ্ট হয়ে যেতে পারে | সবসময় একটি আলাদা General Retention ও Safety Probe সেটে রিগ্রেশন চেক রাখুন। |

---

## 4.11 Experiment

আপনার নিজের ডোমেইনের জন্য `ch04_diagnose_adaptation.py` তে `TASK_VALIDATION_SAMPLES` বদলে ২টি বাংলা কোড-রিভিউ বা বাংলা মেডিকেল সারাংশের `(prompt, target_response)` উদাহরণ বসিয়ে রান করুন। দেখুন `Qwen2.5-3B-Instruct` এর বেসলাইন `Target Task PPL` কত আসে। `PPL` যদি খুব বেশি (যেমন `> 8.0`) হয়, তবে বুঝবেন এই বিশেষ ফরম্যাট বা ডোমেইনের জন্য Fine-Tuning থেকে বড় উন্নতির সুযোগ রয়েছে।

---

## 4.12 Checkpoint

- [ ] Fine-Tuning-এ কেন Pre-training এর চেয়ে অনেক ছোট Learning Rate ব্যবহার করা হয়?
- [ ] Domain Adaptation, Task Adaptation ও Behaviour Adaptation এর একটি করে বাস্তব উদাহরণ দিতে পারবেন?
- [ ] Knowledge Adaptation বনাম Behaviour Adaptation এর মূল পার্থক্য কী?
- [ ] Catastrophic Forgetting কীভাবে শনাক্ত করবেন এবং কীভাবে প্রতিরোধ করবেন?
- [ ] Training Loss ও Validation Loss দেখে কীভাবে Overfitting এবং Underfitting আলাদা করবেন?

---

## 4.13 Chapter Summary

- **Fine-Tuning** হলো প্রি-ট্রেইন্ড মডেলের ওয়েটে সূক্ষ্ম পরিবর্তন (`W₀ + ΔW`) এনে নির্দিষ্ট ডোমেইন, টাস্ক বা আচরণে বিশেষজ্ঞ করে তোলার কৌশল।
- এটি **Behaviour, Style ও Structured Task Adaptation**-এ অসাধারণ কার্যকর, কিন্তু দ্রুত পরিবর্তনশীল **Factual Knowledge** সংরক্ষণের জন্য উপযুক্ত নয়।
- Fine-Tuning এ তিনটি প্রধান ঝুঁকি হলো **Catastrophic Forgetting**, **Overfitting** এবং **Underfitting**।
- সফল Fine-Tuning-এর মূলনীতি হলো Stability-Plasticity ভারসাম্য: Target Task Loss কমাতে হবে, কিন্তু General Retention Loss যেন হঠাৎ বেড়ে না যায়।

**পরবর্তী ধাপ:** এখন সবচেয়ে গুরুত্বপূর্ণ আর্কিটেকচারাল প্রশ্নের উত্তর দেওয়ার পালা! **Chapter 5: When to Use Fine-Tuning, RAG, or Prompt Engineering** এ আমরা ডিসিশন ফ্লোচার্ট, কস্ট/লেটেন্সি ম্যাট্রিক্স এবং বাস্তব কেস-স্টাডি দিয়ে দেখব কোন সমস্যার জন্য Prompting, কোনটির জন্য RAG, কোনটির জন্য Fine-Tuning, আর কখন RAG + Fine-Tuning একসাথে ব্যবহার করবেন।

---

## 4.14 Additional Resources

- **Fine-Tuning & New Knowledge Hallucinations:** Gekhman et al. (2024), [*Does Fine-Tuning LLMs on New Knowledge Encourage Hallucinations?*](https://arxiv.org/abs/2405.05904)
- **Catastrophic Forgetting Foundation:** Kirkpatrick et al. (2017), [*Overcoming catastrophic forgetting in neural networks*](https://arxiv.org/abs/1612.00796)
- **Transfer Learning & Fine-Tuning Intuition:** Howard & Ruder (2018), [*Universal Language Model Fine-tuning for Text Classification (ULMFiT)*](https://arxiv.org/abs/1801.06146)
- **Related NextGen AI Track:** [RAG Fundamentals & Grounding](/rag-advanced/module-1-fundamentals)
