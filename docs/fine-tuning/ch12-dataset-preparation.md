---
title: "Chapter 12: Dataset Preparation"
description: "LLM Fine-Tuning ডেটাসেট প্রস্তুতির সম্পূর্ণ বাংলা গাইড: Data Quality, Collection, Cleaning, Bangla Unicode NFC Normalization, Exact ও Near-Deduplication, Validation, Train/Val/Test Split, Data Leakage, Class Imbalance, PII Privacy, Licensing এবং Synthetic Data-র সীমাবদ্ধতা।"
head:
  - - meta
    - name: keywords
      content: llm dataset preparation bangla, data cleaning deduplication minhash, unicode nfc bangla nlp, data leakage contamination, synthetic data model collapse, pii redaction fine-tuning, llm fine-tuning chapter 12
---

# Chapter 12: Dataset Preparation

## 12.1 Introduction

Part III-এ আমরা LoRA, QLoRA, DoRA ও IA3-এর মতো শক্তিশালী ফাইন-টিউনিং আর্কিটেকচার শিখেছি। কিন্তু বাস্তব LLM ইঞ্জিনিয়ারিংয়ের একটি নির্মম সত্য হলো: **আপনার হাইপারপ্যারামিটার যতই নিখুঁত হোক বা আপনার GPU যতই শক্তিশালী হোক, নোংরা, ডুপ্লিকেট বা অসামঞ্জস্যপূর্ণ ডেটা দিয়ে ট্রেইন করলে মডেল খারাপই হবে।**

২০২৩ সালের বিখ্যাত **LIMA** (Zhou et al., 2023) গবেষণা দেখিয়েছে যে ৫০,০০০ নোংরা ডেটার চেয়ে মাত্র **১,০০০টি অতি-উচ্চমানের, বৈচিত্র্যময় এবং নিখুঁতভাবে কিউরেটেড উদাহরণ** একটি LLM-কে অনেক ভালোভাবে অ্যালাইন করতে পারে। বাস্তব প্রজেক্টে একজন LLM ইঞ্জিনিয়ারের সময়ের প্রায় **৭০%–৮০% ব্যয় হয় ডেটা ইঞ্জিনিয়ারিংয়ে**, আর মাত্র ২০%–৩০% ব্যয় হয় মডেল ট্রেনিংয়ে।

**Part IV: Fine-Tuning Data Engineering**-এর এই প্রথম অধ্যায়ে আমরা কাঁচা (Raw) ডেটা সংগ্রহ থেকে শুরু করে ক্লিনিং, বাংলা Unicode নরমালাইজেশন, ডিডুপ্লিকেশন, স্কিমা ভ্যালিডেশন, লিকেজ-মুক্ত স্প্লিট, প্রাইভেসি/লাইসেন্সিং এবং সিন্থেটিক ডেটার বাস্তব সীমাবদ্ধতা — পুরো এন্ড-টু-এন্ড ডেটা পাইপলাইন শিখব।

---

## 12.2 Learning Objectives

এই অধ্যায় শেষে আপনি পারবেন:

- **Explain** কেন LLM ফাইন-টিউনিংয়ে ডেটার পরিমাণের (Quantity) চেয়ে ডেটার মান (Quality) ও বৈচিত্র্য (Diversity) বেশি গুরুত্বপূর্ণ।
- **Design** কাঁচা ডেটা থেকে ট্রেনিং-রেডি JSONL তৈরির সম্পূর্ণ এন্ড-টু-এন্ড ডেটা প্রিপারেশন পাইপলাইন।
- **Apply** টেক্সট ক্লিনিং, বাংলা Unicode **NFC Normalization**, PII রেড্যাকশন এবং Exact বনাম Near-Deduplication (Jaccard / MinHash LSH)।
- **Implement** স্কিমা ভ্যালিডেশন এবং Group-Aware / Stratified Train-Validation-Test স্প্লিট।
- **Detect** এবং প্রতিরোধ করতে Data Leakage, Benchmark Contamination এবং Class/Task Imbalance।
- **Evaluate** ডেটা লাইসেন্সিং, প্রাইভেসি ঝুঁকি এবং Synthetic Data (Model Collapse ও Hallucination Amplification)-এর সীমাবদ্ধতা।

---

## 12.3 Understanding the Concept

### বাস্তব জীবনের উপমা (Real-World Analogy)

ধরুন আপনি একজন মেধাবী শেফকে (Pre-trained LLM) একটি পাঁচতারা বাঙালি রেস্তোরাঁর প্রধান শেফ হিসেবে প্রশিক্ষণ দিচ্ছেন। আপনি যদি তাঁকে ১০,০০০টি রেসিপি দেন যেগুলোর অর্ধেকই পচা উপকরণ, বানান ভুল, একই রেসিপির ২০টা কপি আর অসম্পূর্ণ নির্দেশনায় ভরা — তবে তাঁর রান্না আগের চেয়েও খারাপ হয়ে যাবে। কিন্তু মাত্র ৫০০টি নির্ভুল, বৈচিত্র্যময় ও পরীক্ষিত রেসিপি দিলে তিনি অসাধারণ রান্না শিখবেন। LLM Fine-Tuning-এ আপনার ডেটাসেটই হলো সেই রেসিপি বই।

---

### ১. Data Collection (ডেটা কোথা থেকে আসবে?)

ফাইন-টিউনিং ডেটা সাধারণত চারটি উৎস থেকে সংগ্রহ করা হয়:

| উৎস | উদাহরণ | সুবিধা | ঝুঁকি / সতর্কতা |
|---|---|---|---|
| **Domain Experts (মানব বিশেষজ্ঞ)** | ডাক্তার, আইনজীবী বা সিনিয়র ডেভেলপারদের লেখা প্রশ্নোত্তর | সর্বোচ্চ মান ও ডোমেইন নির্ভুলতা | ব্যয়বহুল ও ধীরগতির |
| **Production / Support Logs** | কোম্পানির কাস্টমার সাপোর্ট টিকিট, চ্যাট লগ, কোড রিভিউ | একদম বাস্তব ইউজার ডিস্ট্রিবিউশন | প্রচুর PII (ফোন, ইমেইল, নাম) ও নয়েজ থাকে |
| **Open-Source Datasets** | Hugging Face-এর ওপেন ডেটাসেট (যেমন Dolly, OpenAssistant, Bangla instruction sets) | দ্রুত শুরু করা যায়, ফ্রি | লাইসেন্স, অনুবাদজনিত ভুল ও পুরোনো তথ্য যাচাই জরুরি |
| **Synthetic Data (Teacher LLM)** | শক্তিশালী মডেল দিয়ে ডেটা জেনারেট ও হিউম্যান রিভিউ | স্কেল করা সহজ, কাস্টম ফরম্যাট তৈরি দ্রুত | Model Collapse, হ্যালুসিনেশন ও ToS লাইসেন্স সীমাবদ্ধতা |

---

### ২. Data Cleaning (ডেটা পরিষ্কার করা)

কাঁচা ডেটাতে এমন অনেক লুকানো আবর্জনা থাকে যা LLM-এর আউটপুট নষ্ট করে দেয়:

- **Broken Markup ও Boilerplate:** অপ্রয়োজনীয় HTML ট্যাগ (`<div>`, `&nbsp;`), ব্রোকেন Markdown, "Click here to subscribe" জাতীয় ফুটার।
- **Empty বা Truncated উদাহরণ:** এমন উত্তর যা মাঝপথে কেটে গেছে বা মাত্র ১–২ শব্দের অসম্পূর্ণ উত্তর।
- **Refusal Artifacts:** অন্য মডেল থেকে সংগৃহীত ডেটায় থাকা *"As an AI language model, I cannot..."* জাতীয় অপ্রয়োজনীয় রিফিউজাল — এগুলো থাকলে আপনার ফাইন-টিউনড মডেলও বৈধ প্রশ্নে অযথা উত্তর দিতে অস্বীকার করবে!
- **Language Mismatch:** বাংলা ইনস্ট্রাকশন ডেটাসেটে হঠাৎ অপ্রাসঙ্গিক অন্য ভাষার কোড বা গার্বেজ ক্যারেক্টার ঢুকে পড়া।
- **অসামঞ্জস্যপূর্ণ ফরম্যাট:** একই টাস্কের জন্য কিছু উত্তর JSON-এ, কিছু প্লেইন টেক্সটে থাকলে মডেল বিভ্রান্ত হয়।

---

### ৩. Data Normalization (এবং বাংলা Unicode NFC-র গুরুত্ব!)

Normalization মানে সব টেক্সটকে একটি অভিন্ন ও পরিষ্কার মানদণ্ডে আনা (যেমন অতিরিক্ত স্পেস/নিউলাইন ছাঁটা, অদৃশ্য কন্ট্রোল ক্যারেক্টার বা Zero-Width Joiner-এর অপ্রয়োজনীয় ব্যবহার সামলানো, কোটেশন মার্ক একরূপ করা)।

::: warning বাংলা ডেটাসেটের জন্য Unicode NFC Normalization বাধ্যতামূলক!
বাংলায় অনেক অক্ষর দুইভাবে এনকোড হতে পারে:
1. **Composed (NFC):** `ড়` = একটি কোড পয়েন্ট (`\u09dc`), `য়` = একটি কোড পয়েন্ট (`\u09df`)।
2. **Decomposed (NFD):** `ড + ়` = দুটি কোড পয়েন্ট (`\u09a1\u09bc`), `য + ়` = দুটি কোড পয়েন্ট (`\u09af\u09bc`)।

মানুষের চোখে দুটি দেখতে অবিকল এক, কিন্তু কম্পিউটারের কাছে এরা সম্পূর্ণ ভিন্ন বাইট! আপনি যদি `unicodedata.normalize("NFC", text)` না চালান, তবে:
- Exact Deduplication ব্যর্থ হবে (একই বাক্য দুবার ট্রেনিংয়ে ঢুকে পড়বে)।
- Tokenizer অযথা অতিরিক্ত সাব-টোকেন তৈরি করবে, ফলে ট্রেনিং ও ইনফারেন্স দুটোই ধীর হবে।
:::

---

### ৪. Deduplication (Exact বনাম Near-Deduplication)

গবেষণায় (Lee et al., 2022) প্রমাণিত হয়েছে যে ডেটাসেটে ডুপ্লিকেট উদাহরণ থাকলে মডেল যুক্তি শেখার বদলে সেই বাক্যগুলো **মুখস্থ (Memorize)** করে ফেলে, ওভারফিট হয় এবং প্রাইভেসি লিকের ঝুঁকি বাড়ে।

ডুপ্লিকেট সরাতে দুটি স্তরে কাজ করতে হয়:
1. **Exact Deduplication:** টেক্সট নরমালাইজ করার পর `SHA-256` হ্যাশ বের করে হুবহু মিলে যাওয়া রেকর্ড বাদ দেওয়া। গতি খুব বেশি (`O(N)`)।
2. **Near-Deduplication (Fuzzy):** দুটি উদাহরণে কেবল দাড়ি-কমা বা ১–২টি শব্দ আলাদা হলে Exact Hash ধরতে পারে না। এজন্য টেক্সটকে ছোট ছোট **Character বা Word n-gram (Shingles)**-এ ভাগ করে **Jaccard Similarity** মাপা হয়। লক্ষ বা কোটি রেকর্ডে দ্রুত Near-Deduplication করতে **MinHash + LSH (Locality-Sensitive Hashing)** এবং অর্থগতভাবে প্রায় একই প্রশ্ন ধরতে **Semantic Embedding Similarity (Cosine Similarity)** ব্যবহার করা হয়।

---

### ৫. Data Validation (স্কিমা ও কোয়ালিটি গেট)

ট্রেনিং শুরু করার আগেই প্রতিটি রেকর্ডকে একটি স্বয়ংক্রিয় **Validation Gate** পার হতে হবে:
- প্রয়োজনীয় ফিল্ডগুলো (যেমন `instruction`, `output` বা `messages`) উপস্থিত এবং non-empty কিনা।
- টোকেন/ক্যারেক্টার দৈর্ঘ্য যুক্তিসঙ্গত সীমার ভেতর (`min_len <= len <= max_len`) আছে কিনা।
- স্ট্রাকচার্ড আউটপুট টাস্ক হলে `output` আসলেই বৈধ JSON বা নির্ধারিত স্কিমা মেনে চলছে কিনা (`json.loads()` চেক)।

---

### ৬. Train, Validation এবং Test Split — এবং Data Leakage প্রতিরোধ

একটি ডেটাসেটকে সাধারণত তিনটি ভাগে ভাগ করা হয়:
- **Train Split (~80%–90%):** মডেলের ওয়েট/অ্যাডাপ্টার আপডেট করতে ব্যবহৃত।
- **Validation Split (~5%–10%):** ট্রেনিং চলাকালীন Early Stopping, ওভারফিটিং নজরদারি ও হাইপারপ্যারামিটার টিউনিংয়ে ব্যবহৃত।
- **Test Split (~5%–10%):** সম্পূর্ণ লক করা (Held-out) সেট; চূড়ান্ত মডেল ইভ্যালুয়েট করার আগে এটি কখনোই দেখা বা ব্যবহার করা যাবে না।

#### Data Leakage (ডেটা লিকেজ) কীভাবে ঘটে?
**Data Leakage** ঘটে যখন Validation বা Test সেটের তথ্য সরাসরি বা পরোক্ষভাবে Train সেটে ঢুকে পড়ে। এতে Validation Loss দেখে মনে হয় মডেল অসাধারণ শিখেছে, কিন্তু প্রোডাকশনে গিয়ে মডেল মুখ থুবড়ে পড়ে! চারটি সাধারণ লিকেজের উৎস:
1. **Deduplication-এর আগে Split করা:** একই উদাহরণের ২টি কপি আলাদাভাবে Train ও Test-এ চলে যায়! **নিয়ম:** সবসময় আগে Deduplicate করবেন, তারপর Split করবেন।
2. **Group Leakage:** একটি বিশাল ডকুমেন্ট বা একই ইউজার সেশন থেকে ১০টি প্রশ্নোত্তর বানিয়ে সেগুলোকে র‍্যান্ডমলি Train ও Test-এ ছড়িয়ে দেওয়া। **সমাধান:** `Group Split` ব্যবহার করুন যাতে একই ডকুমেন্ট/সোর্স-আইডির সব উদাহরণ হয় পুরোপুরি Train-এ, নয়তো পুরোপুরি Test-এ থাকে।
3. **Near-Duplicate Leakage:** প্রায় একই প্রশ্ন সামান্য শব্দ বদলে Train ও Test দুজায়গাতেই থাকা।
4. **Benchmark Contamination:** জনপ্রিয় পাবলিক বেঞ্চমার্ক (যেমন MMLU, GSM8K) এর টেস্ট প্রশ্ন অজান্তে ট্রেনিং ডেটায় ঢুকে পড়া।

---

### ৭. Class ও Task Imbalance (ভারসাম্যহীনতা)

ধরুন আপনার কাস্টমার সাপোর্ট ডেটাসেটে ৯০% প্রশ্ন "পাসওয়ার্ড রিসেট" নিয়ে, আর মাত্র ২% প্রশ্ন "রিফান্ড পলিসি" নিয়ে। সরাসরি ট্রেইন করলে মডেল সব উত্তরেই পাসওয়ার্ড রিসেটের ধাঁচে কথা বলতে শুরু করবে! একইভাবে মাল্টি-টাস্ক ফাইন-টিউনিংয়ে (যেমন Summarization + QA + Coding) একটি টাস্ক অতিরিক্ত বড় হলে বাকি টাস্কগুলো চাপা পড়ে যায়।

**সমাধান:**
- **Stratified Splitting:** প্রতিটি ক্যাটাগরির অনুপাত Train/Val/Test-এ সমান রাখা।
- **Downsampling / Capping:** অতিরিক্ত বড় ক্যাটাগরি সীমিত করা।
- **Temperature-Scaled Sampling:** বিরল কিন্তু গুরুত্বপূর্ণ ক্যাটাগরির ওজন গাণিতিকভাবে বাড়ানো (নিচে Section 12.5-এ সূত্র দেওয়া হলো)।

---

### ৮. Data Licensing এবং Privacy (আইনি ও নৈতিক নিরাপত্তা)

প্রোডাকশন AI সিস্টেমে ডেটা কেবল টেকনিক্যাল নয়, একটি আইনি দায়বদ্ধতাও:
- **PII (Personally Identifiable Information) Scrubbing:** নাম, মোবাইল নম্বর (যেমন বাংলাদেশের `+8801XXXXXXXXX`), ইমেইল, জাতীয় পরিচয়পত্র (NID), ব্যাংক অ্যাকাউন্ট বা ঠিকানা ট্রেনিং ডেটায় থাকলে মডেল সেগুলো মুখস্থ করে অন্য ইউজারের উত্তরে ফাঁস করে দিতে পারে। তাই ট্রেনিংয়ের আগে Regex ও NER (যেমন Microsoft Presidio) দিয়ে PII মাস্ক বা রিমুভ করতে হবে।
- **Dataset Licensing:** কমার্শিয়াল প্রোডাক্টের জন্য `Apache-2.0`, `MIT` বা `CC-BY-4.0` ডেটাসেট নিরাপদ, কিন্তু `CC-BY-NC` (Non-Commercial) বা `ShareAlike` লাইসেন্স কমার্শিয়াল ব্যবহারে বাধা দেয়।
- **Proprietary API Terms of Service:** অনেক প্রোপ্রাইটারি মডেলের API শর্তে তাদের আউটপুট দিয়ে প্রতিদ্বন্দ্বী (Competing) LLM ট্রেইন করা নিষিদ্ধ থাকে — সিন্থেটিক ডেটা তৈরির আগে সংশ্লিষ্ট প্রোভাইডারের বর্তমান Terms of Service অবশ্যই যাচাই করুন।

---

### ৯. Synthetic Data এবং এর বাস্তব সীমাবদ্ধতা

বড় ও শক্তিশালী Teacher মডেল দিয়ে ছোট Student মডেলের জন্য ট্রেনিং ডেটা তৈরি করা (যেমন Self-Instruct বা Evol-Instruct) আজকাল খুব জনপ্রিয়। তবে সিন্থেটিক ডেটা কোনো জাদুর কাঠি নয় — এর চারটি বড় সীমাবদ্ধতা রয়েছে:

1. **Hallucination Amplification:** Teacher মডেল যে ভুল তথ্য তৈরি করবে, Student মডেল সেই ভুলকে আরও দৃঢ়ভাবে শিখে ফেলবে।
2. **Model Collapse (Shumailov et al., 2024):** বারবার AI-জেনারেটেড ডেটার ওপর নতুন মডেল ট্রেইন করলে ডেটার বিরল কিন্তু গুরুত্বপূর্ণ অংশ (Distribution Tails) হারিয়ে যায় এবং মডেলের বৈচিত্র্য ও মান ক্রমাগত ভেঙে পড়ে।
3. **Style Homogenization:** সব উত্তর একই রকম যান্ত্রিক ভঙ্গিতে লেখা হয়ে যায় (যেমন *"Certainly! Here is a comprehensive breakdown..."*)।
4. **Domain Blindness:** নতুন বা অভ্যন্তরীণ প্রতিষ্ঠানের জ্ঞান Teacher মডেলের কাছে না থাকলে সেটি বানোয়াট উদাহরণ তৈরি করবে।

**সমাধান:** সিন্থেটিক ডেটাকে সবসময় **বাস্তব ডকুমেন্টের ওপর গ্রাউন্ডেড** রাখুন, প্রোগ্রাম্যাটিক ভেরিফায়ার (যেমন কোডের জন্য ইউনিট টেস্ট, গণিতের জন্য উত্তর যাচাই) চালান এবং গুরুত্বপূর্ণ স্যাম্পল অবশ্যই মানুষ দিয়ে রিভিউ (Human-in-the-Loop) করান।

---

## 12.4 Architecture or Workflow

নিচের **Diagram 7: Dataset Preparation Pipeline**-এ কাঁচা ডেটা থেকে ট্রেনিং-রেডি লিকেজ-মুক্ত JSONL তৈরির প্রতিটি ধাপ ধারাবাহিকভাবে দেখানো হলো:

```mermaid
flowchart TB
    RAW["1. Raw Data Sources<br/>(Expert Q&A, Support Logs, Open Datasets, Grounded Synthetic)"] --> NORM["2. Cleaning & Normalization<br/>(Strip HTML/Boilerplate, Remove Refusals, Bangla Unicode NFC)"]
    NORM --> PII["3. Privacy & License Gate<br/>(PII Scrubbing: Phone/Email/NID + License Tag Audit)"]
    PII --> DEDUP["4. Multi-Stage Deduplication<br/>(Exact SHA-256 Hash -> Near-Dedup MinHash/Jaccard)"]
    DEDUP --> VAL["5. Schema & Quality Validation<br/>(Required Fields, Length Bounds, JSON/Language Checks)"]
    VAL --> BAL["6. Distribution & Imbalance Audit<br/>(Category Balance / Temperature Sampling)"]
    BAL --> SPLIT["7. Group-Aware / Stratified Split<br/>(No Same-Document or Near-Dup Leakage)"]

    SPLIT --> TR["train.jsonl (85%)"]
    SPLIT --> VA["val.jsonl (7.5%)"]
    SPLIT --> TE["test.jsonl (7.5% Held-Out)"]

    VAL -. "Rejected Records" .-> QUAR["quarantine_audit.jsonl<br/>(Manual Inspection & Root-Cause Fix)"]
```

**ডায়াগ্রাম ব্যাখ্যা:**
লক্ষ্য করুন **ধাপ ৪ (Deduplication)** অবশ্যই **ধাপ ৭ (Train/Val/Test Split)**-এর আগে সম্পন্ন হচ্ছে, যাতে ডুপ্লিকেট উদাহরণ ট্রেন ও টেস্ট দুই ভাগে ভাগ হয়ে Data Leakage তৈরি না করে। এছাড়া **ধাপ ৫ (Validation)**-এ বাদ পড়া রেকর্ডগুলো অন্ধভাবে মুছে না ফেলে `quarantine_audit.jsonl` ফাইলে সংরক্ষণ করা হয়, যাতে ইঞ্জিনিয়াররা দেখতে পারেন কেন ডেটা বাদ পড়ছে এবং কোথায় ক্লিনিং রুল উন্নত করতে হবে।

---

## 12.5 Mathematical Foundation

ডেটা ইঞ্জিনিয়ারিংয়ের দুটি গুরুত্বপূর্ণ ধাপ — **Near-Deduplication** এবং **Class/Task Balancing** — সরাসরি পরিষ্কার গাণিতিক সূত্রের ওপর দাঁড়িয়ে আছে:

### ১. Jaccard Similarity ও MinHash (Near-Deduplication)
দুটি ডকুমেন্ট `A` এবং `B`-কে `k`-length word বা character shingles-এর সেট `S(A)` ও `S(B)` হিসেবে প্রকাশ করলে তাদের **Jaccard Similarity** হলো:

```text
J(A, B) = | S(A) ∩ S(B) | / | S(A) ∪ S(B) |     (মান: 0.0 থেকে 1.0)
```

**ক্ষুদ্র সংখ্যাগত উদাহরণ (Word 2-gram Shingles):**
- বাক্য `A`: `"LoRA মেমোরি অনেক কমায়"` -> `S(A) = {"LoRA মেমোরি", "মেমোরি অনেক", "অনেক কমায়"}` (`3` টি)
- বাক্য `B`: `"LoRA মেমোরি অনেক কমায় আজকাল"` -> `S(B) = {"LoRA মেমোরি", "মেমোরি অনেক", "অনেক কমায়", "কমায় আজকাল"}` (`4` টি)
- Intersection `|S(A) ∩ S(B)| = 3`, Union `|S(A) ∪ S(B)| = 4`
- `J(A, B) = 3 / 4 = 0.75`

আমরা যদি Threshold `τ = 0.70` ধরি, তবে `0.75 >= 0.70` হওয়ায় `B`-কে `A`-এর **Near-Duplicate** হিসেবে চিহ্নিত করে বাদ দেওয়া হবে! লক্ষ লক্ষ ডকুমেন্টে প্রতিটি জোড়া (`O(N²)`) তুলনা করা অসম্ভব; তাই **MinHash** ব্যবহার করে `m` টি হ্যাশ ফাংশন দিয়ে প্রতিটি ডকুমেন্টের ছোট সিগনেচার বানানো হয়, কারণ গাণিতিকভাবে:

```text
P( h_min(S(A)) = h_min(S(B)) ) = J(A, B)
```

### ২. Temperature-Scaled Sampling (Class / Task Imbalance সমাধান)
ধরুন ৩টি টাস্কের ডেটা সংখ্যা যথাক্রমে `n₁ = 9000`, `n₂ = 900`, `n₃ = 100` (মোট `10,000`)। সাধারণ অনুপাতে `n₃` পাবে মাত্র `1%` গুরুত্ব। **Temperature `T`** ব্যবহার করে নতুন স্যাম্পলিং সম্ভাবনা নির্ধারণ করা হয়:

```text
p_i = ( n_i^(1/T) ) / Σ_j ( n_j^(1/T) )
```

- `T = 1.0` (কোনো ব্যালেন্সিং নেই): `p₁ = 90.0%`, `p₂ = 9.0%`, `p₃ = 1.0%`
- `T = 2.0` (Square-Root Sampling): `√9000 ≈ 94.9`, `√900 = 30.0`, `√100 = 10.0` (মোট `134.9`)
  -> `p₁ ≈ 70.3%`, `p₂ ≈ 22.2%`, `p₃ ≈ 7.4%`!

দেখুন `T = 2.0` দেওয়ায় বিরল টাস্ক `n₃`-এর প্রতিনিধিত্ব `1.0%` থেকে বেড়ে `7.4%` হয়েছে, অথচ বড় টাস্কটির ওপর অতিরিক্ত ওভারফিটিংও তৈরি হয়নি!

---

## 12.6 Practical Implementation

এবার আমরা একটি সম্পূর্ণ, স্বয়ংসম্পূর্ণ প্রোডাকশন-স্টাইল ডেটা প্রিপারেশন পাইপলাইন লিখব (`nextgen-ft-lab/ch12_dataset_prep_pipeline.py`), যা কেবল Python-এর স্ট্যান্ডার্ড লাইব্রেরি ব্যবহার করেই রান হবে (কোনো ভারী প্যাকেজ বা GPU লাগবে না!)। এই স্ক্রিপ্টে আমরা বাস্তব বাংলা ও ইংরেজি মিশ্র ইনস্ট্রাকশন ডেটার ওপর নিম্নলিখিত **৬টি ধাপ** চালাব:
1. HTML/Whitespace ক্লিনিং ও **Bangla Unicode NFC Normalization**।
2. **PII Redaction** (বাংলাদেশি ফোন নম্বর ও ইমেইল মাস্কিং)।
3. **Refusal ও Quality Validation** (খারাপ রেকর্ড কোয়ারেন্টাইনে পাঠানো)।
4. **Exact SHA-256 Deduplication** (যা NFD বাংলা ডুপ্লিকেটও ধরে ফেলবে NFC করার কারণে!)।
5. **Near-Deduplication** (Word 2-gram Jaccard Similarity)।
6. **Group-Aware Train/Val/Test Split** (যাতে একই `source_doc_id` কখনোই Train ও Test দুজায়গায় না পড়ে)।

ফাইল তৈরি করুন: `nextgen-ft-lab/ch12_dataset_prep_pipeline.py`

```python
"""
Chapter 12: End-to-End Dataset Preparation Pipeline (Bangla + English)
Demonstrates: Cleaning, Unicode NFC Normalization, PII Scrubbing,
Exact & Near-Deduplication, Schema Validation, Quarantine Logging,
and Group-Aware Leakage-Free Splitting.
"""

import hashlib
import json
import re
import unicodedata
from collections import defaultdict
from pathlib import Path

# 1. Sample raw dataset containing real-world data bugs:
#    - HTML tags, Bangla NFD decomposed chars (\u09af\u09bc vs \u09df),
#    - Bangladeshi phone/email PII, exact duplicate, near duplicate,
#    - AI refusal artifact, too-short output, and shared source_doc_id groups.
RAW_RECORDS = [
    {
        "id": "r1",
        "source_doc_id": "doc_lora",
        "category": "peft",
        "license": "CC-BY-4.0",
        "instruction": "  <p>LoRA কীভাবে GPU মেমোরি কমায়?</p>  ",
        "output": "LoRA মূল প্রি-ট্রেইন্ড ওয়েট ফ্রিজ রেখে কেবল ছোট লো-র‍্যাঙ্ক ম্যাট্রিক্স A এবং B ট্রেইন করে, ফলে অপটিমাইজার ও গ্র্যাডিয়েন্ট মেমোরি নাটকীয়ভাবে কমে যায়।",
    },
    {
        # Exact duplicate of r1, BUT using decomposed Bangla NFD: য + ় (\u09af\u09bc) instead of য় (\u09df)
        "id": "r2_nfd_dup",
        "source_doc_id": "doc_lora",
        "category": "peft",
        "license": "CC-BY-4.0",
        "instruction": "LoRA কীভাবে GPU মেমোরি কমা\u09af\u09bc?",
        "output": "LoRA মূল প্রি-ট্রেইন্ড ওয়েট ফ্রিজ রেখে কেবল ছোট লো-র‍্যাঙ্ক ম্যাট্রিক্স A এবং B ট্রেইন করে, ফলে অপটিমাইজার ও গ্র্যাডিয়েন্ট মেমোরি নাটকীয়ভাবে কমে যা\u09af\u09bc।",
    },
    {
        # Near-duplicate of r1 (slightly reworded)
        "id": "r3_near_dup",
        "source_doc_id": "doc_lora",
        "category": "peft",
        "license": "CC-BY-4.0",
        "instruction": "LoRA কীভাবে GPU মেমোরি কমায় বলুন?",
        "output": "LoRA মূল প্রি-ট্রেইন্ড ওয়েট ফ্রিজ রেখে কেবল ছোট লো-র‍্যাঙ্ক ম্যাট্রিক্স A এবং B ট্রেইন করে, ফলে অপটিমাইজার ও গ্র্যাডিয়েন্ট মেমোরি অনেক কমে যায়।",
    },
    {
        # Contains Bangladeshi phone number & email PII (must be redacted!)
        "id": "r4_pii",
        "source_doc_id": "doc_support",
        "category": "support",
        "license": "Internal-OK",
        "instruction": "আমার অর্ডার ডেলিভারি হয়নি, আমার নম্বর +8801712345678 এবং ইমেইল rahim.bd@example.com।",
        "output": "দুঃখিত! আপনার অ্যাকাউন্ট যাচাই করে ২৪ ঘণ্টার মধ্যে ডেলিভারি আপডেট জানানো হবে। জরুরি সহায়তার জন্য সাপোর্ট পোর্টালে টিকিট নম্বর দিন।",
    },
    {
        # Bad record: AI refusal artifact
        "id": "r5_refusal",
        "source_doc_id": "doc_misc",
        "category": "general",
        "license": "CC-BY-4.0",
        "instruction": "QLoRA-র NF4 কী?",
        "output": "As an AI language model, I cannot answer this question without more context.",
    },
    {
        # Bad record: Non-commercial license blocked for commercial training
        "id": "r6_bad_license",
        "source_doc_id": "doc_nc",
        "category": "peft",
        "license": "CC-BY-NC-4.0",
        "instruction": "DoRA কী?",
        "output": "DoRA ওয়েট ম্যাট্রিক্সকে Magnitude ও Direction-এ ভাগ করে লো-র‍্যাঙ্ক অ্যাডাপ্টেশন চালায়।",
    },
    {
        # Good record in same group as r1 (must stay in same split as r1!)
        "id": "r7_same_doc",
        "source_doc_id": "doc_lora",
        "category": "peft",
        "license": "CC-BY-4.0",
        "instruction": "LoRA-তে rank r এবং lora_alpha-র সম্পর্ক কী?",
        "output": "LoRA-র স্কেলিং ফ্যাক্টর হলো lora_alpha / r, যা অ্যাডাপ্টারের আপডেট কতটা শক্তিশালীভাবে মূল ওয়েটে যোগ হবে তা নিয়ন্ত্রণ করে।",
    },
    {
        "id": "r8_qlora",
        "source_doc_id": "doc_qlora",
        "category": "quantization",
        "license": "Apache-2.0",
        "instruction": "QLoRA-তে Double Quantization কেন ব্যবহৃত হয়?",
        "output": "Double Quantization প্রথম ধাপের FP32 স্কেলিং কনস্ট্যান্টগুলোকেও 8-bit-এ কোয়ান্টাইজ করে প্রতি প্যারামিটারে প্রায় 0.37 বিট মেমোরি সাশ্রয় করে।",
    },
    {
        "id": "r9_rag",
        "source_doc_id": "doc_rag",
        "category": "rag",
        "license": "MIT",
        "instruction": "কখন Fine-Tuning এর বদলে RAG ব্যবহার করা উচিত?",
        "output": "যখন তথ্য প্রতিদিন পরিবর্তিত হয়, উৎস সাইটেশন দরকার হয় এবং ডেটা ঘনঘন আপডেট করতে হয়, তখন Fine-Tuning এর চেয়ে RAG অনেক বেশি উপযুক্ত।",
    },
    {
        "id": "r10_eval",
        "source_doc_id": "doc_eval",
        "category": "eval",
        "license": "Apache-2.0",
        "instruction": "Data Leakage কীভাবে Validation Loss-কে বিভ্রান্তিকর করে?",
        "output": "ট্রেনিং ডেটার কপি ভ্যালিডেশন সেটে থাকলে মডেল তা মুখস্থ করে কৃত্রিমভাবে কম Validation Loss দেখায়, যদিও নতুন ডেটায় পারফরম্যান্স খারাপ হয়।",
    },
]

ALLOWED_LICENSES = {"CC-BY-4.0", "Apache-2.0", "MIT", "Internal-OK"}
REFUSAL_PATTERNS = [
    r"as an ai language model",
    r"i cannot fulfill this request",
]
PHONE_RE = re.compile(r"(?:\+880|880|0)1[3-9]\d{8}")
EMAIL_RE = re.compile(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}")
HTML_TAG_RE = re.compile(r"<[^>]+>")


def clean_and_normalize(text: str) -> str:
    """Strip HTML, normalize Bangla/Unicode to NFC, and collapse whitespace."""
    text = HTML_TAG_RE.sub(" ", text)
    text = unicodedata.normalize("NFC", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def scrub_pii(text: str) -> tuple[str, int]:
    """Mask Bangladeshi phone numbers and email addresses."""
    count = 0
    text, n1 = PHONE_RE.subn("[PHONE_REDACTED]", text)
    text, n2 = EMAIL_RE.subn("[EMAIL_REDACTED]", text)
    count = n1 + n2
    return text, count


def word_shingles(text: str, k: int = 2) -> set[str]:
    tokens = text.lower().split()
    if len(tokens) < k:
        return set(tokens)
    return {" ".join(tokens[i : i + k]) for i in range(len(tokens) - k + 1)}


def jaccard_similarity(a: set[str], b: set[str]) -> float:
    if not a or not b:
        return 0.0
    return len(a & b) / len(a | b)


def validate_record(rec: dict) -> str | None:
    """Returns rejection reason string if invalid, else None."""
    if rec.get("license") not in ALLOWED_LICENSES:
        return f"blocked_license:{rec.get('license')}"
    if len(rec["instruction"]) < 5 or len(rec["output"]) < 25:
        return "too_short"
    lower_out = rec["output"].lower()
    for pat in REFUSAL_PATTERNS:
        if re.search(pat, lower_out):
            return "refusal_artifact"
    return None


def group_aware_split(records: list[dict]) -> dict[str, list[dict]]:
    """
    Split by source_doc_id so records from the same document NEVER cross splits.
    Deterministic hash-based bucketing ensures reproducibility.
    """
    groups = defaultdict(list)
    for r in records:
        groups[r["source_doc_id"]].append(r)

    splits = {"train": [], "val": [], "test": []}
    sorted_group_ids = sorted(groups.keys())

    # Reserve last 2 distinct groups for val & test in this small demo;
    # In large datasets (100+ groups), use 85% / 7.5% / 7.5% group proportions.
    for idx, gid in enumerate(sorted_group_ids):
        if idx == len(sorted_group_ids) - 1:
            target = "test"
        elif idx == len(sorted_group_ids) - 2:
            target = "val"
        else:
            target = "train"
        splits[target].extend(groups[gid])
    return splits


def main():
    seen_hashes = set()
    accepted_shingles = []
    clean_records = []
    quarantine = []
    pii_redacted_total = 0

    for raw in RAW_RECORDS:
        rec = dict(raw)
        rec["instruction"] = clean_and_normalize(rec["instruction"])
        rec["output"] = clean_and_normalize(rec["output"])

        # Privacy gate
        rec["instruction"], c1 = scrub_pii(rec["instruction"])
        rec["output"], c2 = scrub_pii(rec["output"])
        pii_redacted_total += c1 + c2

        # Validation & License gate
        reason = validate_record(rec)
        if reason:
            quarantine.append({"id": rec["id"], "reason": reason})
            continue

        # Exact Deduplication (SHA-256 on NFC-normalized pair)
        pair_text = f"{rec['instruction']} ||| {rec['output']}"
        digest = hashlib.sha256(pair_text.encode("utf-8")).hexdigest()
        if digest in seen_hashes:
            quarantine.append({"id": rec["id"], "reason": "exact_duplicate"})
            continue

        # Near-Deduplication (Word 2-gram Jaccard >= 0.70)
        shingles = word_shingles(pair_text, k=2)
        is_near_dup = any(jaccard_similarity(shingles, prev) >= 0.70 for prev in accepted_shingles)
        if is_near_dup:
            quarantine.append({"id": rec["id"], "reason": "near_duplicate"})
            continue

        seen_hashes.add(digest)
        accepted_shingles.append(shingles)
        clean_records.append(rec)

    splits = group_aware_split(clean_records)

    # Save JSONL outputs
    out_dir = Path("nextgen-ft-lab/data_ch12")
    out_dir.mkdir(parents=True, exist_ok=True)
    for split_name, rows in splits.items():
        path = out_dir / f"{split_name}.jsonl"
        with path.open("w", encoding="utf-8") as f:
            for row in rows:
                f.write(json.dumps(row, ensure_ascii=False) + "\n")

    print("=== Chapter 12 Dataset Preparation Audit ===")
    print(f"Raw records       : {len(RAW_RECORDS)}")
    print(f"Clean records     : {len(clean_records)}")
    print(f"Quarantined       : {len(quarantine)}")
    print(f"PII items masked  : {pii_redacted_total}\n")

    print("Quarantine Breakdown:")
    for q in quarantine:
        print(f"  - {q['id']:<16} -> {q['reason']}")

    print("\nGroup-Aware Splits (Zero Document Leakage):")
    for split_name, rows in splits.items():
        doc_ids = sorted({r["source_doc_id"] for r in rows})
        print(f"  - {split_name:<5}: {len(rows)} records | source_docs={doc_ids}")

    # Verify zero group overlap
    train_docs = {r["source_doc_id"] for r in splits["train"]}
    val_docs = {r["source_doc_id"] for r in splits["val"]}
    test_docs = {r["source_doc_id"] for r in splits["test"]}
    assert train_docs.isdisjoint(val_docs) and train_docs.isdisjoint(test_docs) and val_docs.isdisjoint(test_docs)
    print("\n[OK] Verified: 0 shared source_doc_id across train/val/test!")
    print(f"[OK] JSONL files written to: {out_dir}")


if __name__ == "__main__":
    main()
```

---

## 12.7 Understanding the Code

1. **`unicodedata.normalize("NFC", text)`:** `r2_nfd_dup` রেকর্ডে `কমায়` লেখা হয়েছিল Decomposed NFD কোডে (`য + ়`), কিন্তু `NFC` নরমালাইজ করার সাথে সাথেই সেটি `r1`-এর সাথে বাইট-বাই-বাইট মিলে গেছে এবং `SHA-256` হ্যাশ সেটিকে `exact_duplicate` হিসেবে ধরে ফেলেছে!
2. **`scrub_pii()`:** Regex ব্যবহার করে `+8801712345678` এবং `rahim.bd@example.com` মুছে `[PHONE_REDACTED]` ও `[EMAIL_REDACTED]` বসানো হয়েছে — যাতে PII মডেলের ওয়েটে মুখস্থ না হয়।
3. **`ALLOWED_LICENSES` গেট:** `r6_bad_license` (`CC-BY-NC-4.0`) স্বয়ংক্রিয়ভাবে ব্লক হয়েছে। বড় প্রজেক্টে ডেটাসেট মিক্স করার সময় প্রতিটি সোর্সের লাইসেন্স মেটাডাটা ধরে রাখা অত্যন্ত জরুরি।
4. **`group_aware_split()` + `assert ... isdisjoint(...)`:** লক্ষ্য করুন `r1` এবং `r7_same_doc` দুটিরই `source_doc_id = "doc_lora"`, তাই তারা একসাথে একই স্প্লিটে (`train`) পড়েছে। প্রোডাকশন পাইপলাইনে এই ধরনের স্বয়ংক্রিয় `assert` চেক আপনাকে অজানা Data Leakage থেকে বাঁচাবে।
5. **`ensure_ascii=False`:** `json.dumps(..., ensure_ascii=False)` না দিলে Python বাংলা অক্ষরগুলোকে `\u0986\u09ae\u09bf` আকারে লিখে ফেলে, যা মানুষের পক্ষে ডিবাগ করা অসম্ভব করে তোলে।

---

## 12.8 Think First

নিচের প্রশ্নগুলোর উত্তর নিজে ভেবে তারপর সমাধান দেখুন:

1. **একজন ডেভেলপার প্রথমে ডেটাসেটকে ৮০%/২০% Train/Test স্প্লিট করলেন, আর তারপর কেবল Train সেটের ওপর Near-Deduplication চালালেন। এতে কী ভয়ংকর সমস্যা রয়ে যাবে?**
2. **কেন কোনো সিন্থেটিক ডেটা পাইপলাইনে একটি LLM-এর আউটপুট সরাসরি যাচাই ছাড়াই পরবর্তী প্রজন্মের LLM ট্রেনিংয়ে বারবার ব্যবহার করা ঝুঁকিপূর্ণ?**
3. **আপনার বাংলা ই-কমার্স চ্যাটবট ডেটাসেটে একই প্রশ্নের দুটি কপি Exact Deduplication-এ ধরা পড়ল না, যদিও স্ক্রিনে দুটি হুবহু একই দেখাচ্ছে। সবচেয়ে সম্ভাব্য দুটি কারণ কী হতে পারে?**

<details>
<summary>সমাধান দেখুন</summary>

1. **Train-Test Leakage:** যেহেতু স্প্লিটের আগে পুরো ডেটাসেটে Deduplication চালানো হয়নি, তাই একই বা প্রায়-একই উদাহরণের একটি কপি Train-এ এবং আরেকটি কপি Test-এ থেকে যেতে পারে। ফলে টেস্ট স্কোর কৃত্রিমভাবে অনেক বেশি দেখাবে, যা বাস্তব পারফরম্যান্স নয়।
2. **Model Collapse ও Hallucination Amplification:** প্রতি প্রজন্মে Teacher মডেলের সূক্ষ্ম ভুল ও বায়াস বাড়তে থাকে এবং ডেটার বিরল কিন্তু বাস্তব প্যাটার্ন (Tail Distribution) মুছে যায় (Shumailov et al., 2024)। ফলে মডেল ধীরে ধীরে পুনরাবৃত্তিমূলক, একঘেয়ে ও কম নির্ভরযোগ্য হয়ে পড়ে।
3. **সম্ভাব্য ২টি কারণ:** (ক) একটি বাক্যে বাংলা **Unicode NFC** (`য়` = `\u09df`) এবং অন্যটিতে **NFD** (`য + ়` = `\u09af\u09bc`) এনকোডিং আছে; (খ) অদৃশ্য হোয়াইটস্পেস (যেমন trailing space, non-breaking space `\u00a0`, বা `\r\n` বনাম `\n`) আলাদা আছে।

</details>

---

## 12.9 Test and Verify

স্ক্রিপ্টটি রান করে আউটপুট যাচাই করুন:

```bash
python nextgen-ft-lab/ch12_dataset_prep_pipeline.py
```

**Expected Output:**

```text
=== Chapter 12 Dataset Preparation Audit ===
Raw records       : 10
Clean records     : 6
Quarantined       : 4
PII items masked  : 2

Quarantine Breakdown:
  - r2_nfd_dup       -> exact_duplicate
  - r3_near_dup      -> near_duplicate
  - r5_refusal       -> refusal_artifact
  - r6_bad_license   -> blocked_license:CC-BY-NC-4.0

Group-Aware Splits (Zero Document Leakage):
  - train: 4 records | source_docs=['doc_eval', 'doc_lora', 'doc_qlora']
  - val  : 1 records | source_docs=['doc_rag']
  - test : 1 records | source_docs=['doc_support']

[OK] Verified: 0 shared source_doc_id across train/val/test!
[OK] JSONL files written to: nextgen-ft-lab/data_ch12
```

এবার `nextgen-ft-lab/data_ch12/test.jsonl` খুলে দেখুন `r4_pii` রেকর্ডে ফোন নম্বর ও ইমেইল সঠিকভাবে `[PHONE_REDACTED]` এবং `[EMAIL_REDACTED]` হয়েছে কিনা।

---

## 12.10 Common Mistakes and Troubleshooting

| সাধারণ ভুল / সমস্যা | কেন ঘটে | সমাধান |
|---|---|---|
| **লক্ষ লক্ষ রেকর্ডে Pairwise Jaccard লুপ ঘণ্টার পর ঘণ্টা আটকে থাকা** | প্রতিটি জোড়া তুলনা `O(N²)` জটিলতার (১ লক্ষ রেকর্ডে ৫০০ কোটি তুলনা!) | `> 10,000` রেকর্ডের জন্য `datasketch` লাইব্রেরির **MinHashLSH** বা `text-dedup` ব্যবহার করুন (`O(N)` প্রায়-লিনিয়ার সময়)। |
| **বাংলা টেক্সটে অপ্রয়োজনীয়ভাবে `ZWJ/ZWNJ` মুছে ফেলা** | অন্ধভাবে সব অদৃশ্য Unicode ক্যারেক্টার মুছলে `র‍্যাব` বা `ক্ব` জাতীয় যুক্তবর্ণ ভেঙে যায় | কেবল `NFC` নরমালাইজেশন করুন এবং অদৃশ্য কন্ট্রোল ক্যারেক্টার ছাঁটার সময় `U+200C` (ZWNJ) ও `U+200D` (ZWJ) সংরক্ষণ করুন। |
| **কোয়ারেন্টাইন লগ না রাখা** | নীরবে ৬০% ডেটা ড্রপ হয়ে গেলেও কেউ টের পায় না | প্রতি ধাপে কতটি রেকর্ড কোন কারণে বাদ পড়ল তার মেট্রিক ও নমুনা `quarantine.jsonl`-এ সেভ করুন। |
| **শুধু `instruction`-এর ওপর Deduplicate করা** | একই প্রশ্ন কিন্তু ভিন্ন কনটেক্সট বা ভিন্ন টাস্কে আলাদা সঠিক উত্তর বাদ পড়ে যায় | সর্বদা `(instruction + input + output)` জোড়ার ওপর Exact/Near Deduplication চালান; তবে একই প্রশ্ন সম্পূর্ণ বিপরীত উত্তর নিয়ে থাকলে আলাদাভাবে কনফ্লিক্ট অডিট করুন। |

---

## 12.11 Experiment

`ch12_dataset_prep_pipeline.py`-এ দুটি ছোট পরিবর্তন করে হাতে-কলমে দেখুন ডেটা বাগ কীভাবে চুপচাপ ঢুকে পড়ে:
1. `clean_and_normalize()` ফাংশন থেকে `unicodedata.normalize("NFC", text)` লাইনটি সাময়িকভাবে কমেন্ট আউট করে রান করুন। দেখবেন `r2_nfd_dup` আর `exact_duplicate` হিসেবে ধরা পড়ছে না (শুধু ভাগ্যক্রমে `near_duplicate`-এ আটকাবে, আর Near-Dedup না থাকলে সরাসরি ট্রেনিংয়ে ঢুকে যেত!)।
2. `jaccard_similarity` থ্রেশহোল্ড `0.70` থেকে বাড়িয়ে `0.95` করে রান করুন। দেখবেন `r3_near_dup` ফিল্টার ভেদ করে ক্লিন ডেটাসেটে ঢুকে গেছে। এ থেকেই বুঝবেন থ্রেশহোল্ড (সাধারণত `0.75 – 0.85`) আপনার ডোমেইনের স্যাম্পল চোখে দেখে টিউন করতে হয়।

---

## 12.12 Checkpoint

- [ ] কেন ৫০,০০০ নোংরা ডেটার চেয়ে ১,০০০ নিখুঁত ও বৈচিত্র্যময় উদাহরণ প্রায়ই ভালো ফাইন-টিউনড মডেল তৈরি করে?
- [ ] বাংলা ডেটাসেটে **Unicode NFC Normalization** কেন বাধ্যতামূলক?
- [ ] Exact Deduplication বনাম Near-Deduplication (MinHash / Jaccard) এর পার্থক্য কী?
- [ ] কেন সবসময় Train/Val/Test স্প্লিটের **আগে** Deduplication এবং Group-Aware স্প্লিট করতে হয়?
- [ ] Synthetic Data ব্যবহারের প্রধান চারটি সীমাবদ্ধতা ও সেগুলোর প্রশমন কৌশল কী?

---

## 12.13 Chapter Summary

- **Data Quality > Data Quantity:** পরিষ্কার, বৈচিত্র্যময় এবং সামঞ্জস্যপূর্ণ ডেটাসেটই সফল LLM ফাইন-টিউনিংয়ের সবচেয়ে বড় নির্ধারক।
- **Cleaning ও Normalization:** HTML, রিফিউজাল আর্টিফ্যাক্ট ও অসম্পূর্ণ উত্তর ছাঁটা এবং বাংলা টেক্সটে **Unicode NFC Normalization** চালানো অপরিহার্য।
- **Deduplication আগে, Split পরে:** Exact SHA-256 এবং Near-Deduplication (Jaccard/MinHash LSH) চালানোর পর Group-Aware / Stratified স্প্লিট করলে Data Leakage প্রতিরোধ হয়।
- **Governance ও Privacy:** PII Scrubbing এবং লাইসেন্স অডিট ছাড়া কখনোই প্রোডাকশন ডেটা ট্রেনিংয়ে নেওয়া উচিত নয়।
- **Synthetic Data-র সতর্কতা:** Model Collapse ও Hallucination Amplification এড়াতে সিন্থেটিক ডেটাকে গ্রাউন্ডেড ডকুমেন্ট, স্বয়ংক্রিয় ভেরিফায়ার এবং হিউম্যান রিভিউয়ের সাথে যুক্ত করুন।

**পরবর্তী ধাপ:** পরিষ্কার JSONL ডেটা তো তৈরি হলো, কিন্তু LLM সরাসরি কাঁচা JSONL বোঝে না — একে নির্দিষ্ট Role (`system`, `user`, `assistant`), Special Tokens ও Loss Masking (`-100`) দিয়ে ফরম্যাট করতে হয়। **Chapter 13: Instruction Dataset and Chat Templates**-এ আমরা ChatML, Alpaca, ShareGPT ফরম্যাট, EOS টোকেন এবং `-100` Label Masking-এর সম্পূর্ণ মেকানিজম শিখব।

---

## 12.14 Additional Resources

- **LIMA Paper (Quality over Quantity):** Zhou et al. (2023), [*LIMA: Less Is More for Alignment*](https://arxiv.org/abs/2305.11206)
- **Deduplication Impact Paper:** Lee et al. (2022), [*Deduplicating Training Data Makes Language Models Better*](https://arxiv.org/abs/2107.06499)
- **Model Collapse Paper:** Shumailov et al. (2024), [*AI models collapse when trained on recursively generated data* (Nature)](https://www.nature.com/articles/s41586-024-07566-y)
- **Official Tools:** [Hugging Face Datasets Documentation](https://huggingface.co/docs/datasets/), [Datatrove (Hugging Face Data Processing Pipeline)](https://github.com/huggingface/datatrove) এবং [Microsoft Presidio (PII Anonymizer)](https://microsoft.github.io/presidio/)
