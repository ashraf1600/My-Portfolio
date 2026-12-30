---
title: "Chapter 5: When to Use Fine-Tuning, RAG, or Prompt Engineering"
description: "Prompt Engineering, RAG এবং Fine-Tuning এর সম্পূর্ণ টেকনিক্যাল তুলনা: সীমাবদ্ধতা, Cost, Latency, Maintenance, GPU চাহিদা, ডিসিশন ফ্লোচার্ট, এবং কখন RAG + Fine-Tuning একসাথে ব্যবহার করবেন।"
head:
  - - meta
    - name: keywords
      content: fine-tuning vs rag vs prompt engineering bangla, when to use rag vs fine-tuning, hybrid rag fine-tuning architecture, llm cost latency comparison, llm fine-tuning chapter 5
---

# Chapter 5: When to Use Fine-Tuning, RAG, or Prompt Engineering

## 5.1 Introduction

একটি প্রোডাকশন AI প্রজেক্ট শুরু করার সময় সবচেয়ে ব্যয়বহুল ভুলগুলোর একটি হলো **প্রথম দিনেই Fine-Tuning করতে ঝাঁপিয়ে পড়া** অথবা উল্টোদিকে **লম্বা প্রম্পট দিয়ে এমন জটিল আচরণ জোর করে আদায় করার চেষ্টা করা, যা প্রম্পটিংয়ে স্থিতিশীল হয় না**। বাস্তব ইন্ডাস্ট্রিতে প্রতিটি সমস্যার জন্য একই সমাধান কাজ করে না; Prompt Engineering, Retrieval-Augmented Generation (RAG), এবং Fine-Tuning এই তিনটি কোনো প্রতিদ্বন্দ্বী নয়, বরং তিনটি ভিন্ন ইঞ্জিনিয়ারিং টুল, যাদের প্রতিটির আলাদা শক্তি ও সীমাবদ্ধতা রয়েছে।

Chapter 4-এ আপনি দেখেছেন Fine-Tuning কেন **Behaviour ও Task Skill** বদলাতে দুর্দান্ত, কিন্তু দ্রুত পরিবর্তনশীল ফ্যাক্ট সংরক্ষণে দুর্বল। এই অধ্যায়ে আমরা সেই ধারণাকে একটি সুস্পষ্ট **Architectural Decision Framework**-এ রূপান্তর করব, যেখানে Cost, Latency, Update Frequency, Maintenance এবং GPU Requirements বিবেচনা করে আপনি যেকোনো বাস্তব প্রজেক্টের জন্য সঠিক পথ বেছে নিতে পারবেন।

---

## 5.2 Learning Objectives

এই অধ্যায় শেষে আপনি পারবেন:

- **Compare** Prompt Engineering, RAG এবং Fine-Tuning এর কার্যপদ্ধতি, মূল সুবিধা ও বাস্তব সীমাবদ্ধতা।
- **Evaluate** Cost, Latency, Maintenance, Data Update Frequency এবং GPU Requirements এর ভিত্তিতে উপযুক্ত আর্কিটেকচার নির্বাচন করা।
- **Apply** একটি প্র্যাকটিক্যাল Decision Flowchart ব্যবহার করে যেকোনো AI প্রজেক্টের সঠিক কৌশল নির্ধারণ করা।
- **Design** এমন একটি **Hybrid (RAG + Fine-Tuning)** আর্কিটেকচার যেখানে ফাইন-টিউনিং ও রিট্রিভাল একে অপরের পরিপূরক হিসেবে কাজ করে।
- **Implement** একটি Python Cost ও Architecture Decision Estimator, যা প্রম্পট টোকেন খরচ ও আর্কিটেকচারাল ট্রেড-অফ গাণিতিকভাবে তুলনা করে।

---

## 5.3 Understanding the Concept

### তিনটি কৌশল এক নজরে

#### ১. Prompt Engineering (মডেলকে স্পষ্ট নির্দেশ দেওয়া)
**Prompt Engineering** হলো মডেলের কোনো ওয়েট পরিবর্তন না করেই শুধুমাত্র ইনপুট নির্দেশনা (System Prompt, Few-shot Examples, Chain-of-Thought, Output Schema) সাজিয়ে মডেলের উত্তর নিয়ন্ত্রণ করার প্রক্রিয়া।
- **শক্তি:** কোনো ট্রেনিং ডেটাসেট বা GPU লাগে না; কয়েক মিনিটেই প্রোটোটাইপ তৈরি ও পরিবর্তন করা যায়।
- **সীমাবদ্ধতা:** প্রতি রিকোয়েস্টে লম্বা Few-shot উদাহরণ পাঠালে Input Token খরচ ও Latency বাড়ে; Context Window-এর সীমা থাকে; জটিল ডোমেইন ফরম্যাটে ছোট মডেল সবসময় ১০০% নির্দেশ মানে না।

#### ২. Retrieval-Augmented Generation — RAG (বাইরের উৎস থেকে তথ্য এনে দেওয়া)
**RAG** হলো মডেলের ওয়েট স্থির রেখে ইউজারের প্রশ্নের সময় বাইরের Knowledge Base (Vector DB / Hybrid Search) থেকে প্রাসঙ্গিক ডকুমেন্ট খুঁজে এনে প্রম্পটে কনটেক্সট হিসেবে যুক্ত করা। *(বিস্তারিত ইমপ্লিমেন্টেশনের জন্য আমাদের [Beginner RAG](/rag-beginner/) এবং [Advanced RAG](/rag-advanced/) ট্র্যাক দেখুন।)*
- **শক্তি:** প্রতি মিনিটে ডেটা বদলালেও শুধু ইনডেক্স আপডেট করলেই চলে; উত্তরের সাথে সরাসরি **Source Citation** দেওয়া যায়; প্রাইভেট ডেটা ও Access Control সহজ; নতুন তথ্যে Hallucination অনেক কমে।
- **সীমাবদ্ধতা:** Retrieval ভুল ডকুমেন্ট আনলে উত্তর ভুল হয় ("Garbage Retrieval -> Garbage Generation"); প্রতিবার Embedding ও Search ধাপ যোগ হওয়ায় অতিরিক্ত Latency যুক্ত হয়; মডেলের গভীর লেখার ভঙ্গি, বাংলা সাবলীলতা বা জটিল রিজনিং স্টাইল শুধু RAG দিয়ে বদলানো যায় না।

#### ৩. Fine-Tuning (মডেলের ভেতরের ওয়েট অভিযোজন করা)
**Fine-Tuning** হলো নির্দিষ্ট ডোমেইন, ফরম্যাট বা দক্ষতার জন্য প্রি-ট্রেইন্ড মডেলের Weights (সাধারণত LoRA/QLoRA অ্যাডাপ্টার দিয়ে) আপডেট করা।
- **শক্তি:** লম্বা Few-shot প্রম্পট ছাড়াই অত্যন্ত সংক্ষিপ্ত প্রম্পটে স্থিতিশীল ও নির্ভুল ফরম্যাট পাওয়া যায়; একটি ফাইন-টিউনড `3B` বা `7B` মডেল নির্দিষ্ট টাস্কে অনেক কম খরচে ও কম লেটেন্সিতে বড় জেনারেল মডেলের সমকক্ষ হতে পারে; গভীর ডোমেইন ভাষা ও আচরণ স্থায়ীভাবে আয়ত্ত করে।
- **সীমাবদ্ধতা:** কিউরেটেড ট্রেনিং ডেটাসেট, GPU কম্পিউট, ইভ্যালুয়েশন ও মডেল হোস্টিং প্রয়োজন; ডেটা বদলালে পুনরায় ট্রেনিং দিতে হয়; নতুন ফ্যাক্ট নির্ভরযোগ্যভাবে মনে রাখতে পারে না।

---

### বাস্তব জীবনের উপমা (Real-World Analogy)

ধরুন আপনার অফিসে একজন দক্ষ নতুন কর্মী (Pre-trained LLM) যোগ দিয়েছেন:
- **Prompt Engineering:** কাজ শুরুর আগে তাঁকে ১ পাতার স্পষ্ট চেকলিস্ট (Instructions + ২টি নমুনা) হাতে ধরিয়ে দেওয়া।
- **RAG:** তাঁর টেবিলের পাশে কোম্পানির সম্পূর্ণ আপ-টু-ডেট ফাইল ক্যাবিনেট ও সার্চ সিস্টেম রাখা, যাতে যেকোনো ক্লায়েন্টের প্রশ্ন এলে তিনি তৎক্ষণাৎ সঠিক ফাইল খুলে প্রমাণসহ উত্তর দেন।
- **Fine-Tuning:** তাঁকে ৩ সপ্তাহের বিশেষ কর্মশালায় প্রশিক্ষণ দেওয়া, যাতে তিনি কোম্পানির নিজস্ব রিপোর্টিং ফরম্যাট, আইনি পরিভাষা ও গ্রাহক-সংলাপের ভঙ্গি স্বাভাবিকভাবে রপ্ত করে ফেলেন।

লক্ষ্য করুন: সেরা কর্মী তৈরি করতে আপনি কখনোই বলবেন না যে "শুধু ফাইল ক্যাবিনেট থাকলেই ট্রেনিং লাগবে না" অথবা "ট্রেনিং দিলে আর ফাইল ক্যাবিনেট লাগবে না"। প্রয়োজন অনুযায়ী সঠিক টুল বা দুটির সমন্বয়ই হলো প্রফেশনাল ইঞ্জিনিয়ারিং।

---

### সম্পূর্ণ তুলনামূলক টেবিল (Comparison Matrix)

| মূল্যায়নের মাপকাঠি | Prompt Engineering | RAG | Fine-Tuning (LoRA/QLoRA) | RAG + Fine-Tuning (Hybrid) |
|---|---|---|---|---|
| **প্রধান শক্তি** | দ্রুত প্রোটোটাইপিং ও ফ্লেক্সিবিলিটি | সাম্প্রতিক, প্রাইভেট ও যাচাইযোগ্য ফ্যাক্ট | ফরম্যাট, স্টাইল, ডোমেইন ভাষা ও ছোট মডেলের দক্ষতা | সঠিক তথ্য (RAG) + নিখুঁত আচরণ ও গ্রাউন্ডিং (FT) |
| **ডেটা আপডেট ফ্রিকোয়েন্সি** | তাৎক্ষণিক (প্রম্পট এডিট) | রিয়েল-টাইম / দৈনিক (শুধু Vector DB আপডেট) | ধীর (সাপ্তাহিক/মাসিক রি-ট্রেনিং) | তথ্য রিয়েল-টাইমে, স্টাইল মাঝে মাঝে আপডেট |
| **Source Citation ও Auditability** | দুর্বল | **অত্যন্ত শক্তিশালী** | দুর্বল (মডেল ওয়েটে উৎস ট্রেস করা যায় না) | **অত্যন্ত শক্তিশালী** |
| **প্রাথমিক সেটআপ ও GPU চাহিদা** | শূন্য (শুধু API) | কম থেকে মাঝারি (Embedding + Vector DB) | মাঝারি থেকে উচ্চ (ট্রেনিং GPU + হোস্টিং) | উচ্চ (উভয় পাইপলাইন প্রয়োজন) |
| **Per-Request Token Cost** | বেশি (যদি Few-shot প্রম্পট লম্বা হয়) | মাঝারি (Retrieved chunks প্রম্পটে যায়) | **কম** (সংক্ষিপ্ত প্রম্পট + ছোট মডেল) | মাঝারি (তবে ছোট ফাইন-টিউনড মডেলে সাশ্রয়ী) |
| **Inference Latency** | মাঝারি (বড় প্রম্পট হলে Prefill ধীর) | মাঝারি-বেশি (Search + Rerank + LLM) | **সবচেয়ে কম** (ছোট মডেল, শর্ট প্রম্পট) | মাঝারি |
| **রক্ষণাবেক্ষণ জটিলতা** | সর্বনিম্ন | মাঝারি (Chunking, Indexing, Retrieval টিউনিং) | মাঝারি-বেশি (Data Versioning, Eval, Serving) | সর্বোচ্চ (Production MLOps প্রয়োজন) |

---

### কখন কোনটি বেছে নেবেন? (Clear Rules of Thumb)

#### ১. Prompt Engineering দিয়েই শুরু করুন যখন:
- আপনি নতুন কোনো প্রজেক্টের **MVP বা Baseline** বানাচ্ছেন।
- সামান্য System Prompt ও ৩–৫টি Few-shot উদাহরণেই আপনার কাঙ্ক্ষিত মানের ৯০%+ ফলাফল চলে আসছে।
- রিকোয়েস্ট ভলিউম কম, ফলে লম্বা প্রম্পটের টোকেন খরচ বড় সমস্যা নয়।

#### ২. RAG বেশি উপযুক্ত যখন:
- আপনার ডেটা **ঘন ঘন পরিবর্তিত হয়** (দৈনিক খবর, প্রোডাক্ট ইনভেন্টরি, কোম্পানির নতুন পলিসি, কাস্টমার অর্ডার)।
- প্রতিটি উত্তরের সাথে **যাচাইযোগ্য রেফারেন্স/সাইটেশন** দেখাতে হয় (আইনি, মেডিকেল, কর্পোরেট নলেজ বেস)।
- ইউজার-ভিত্তিক **Access Control (RBAC)** দরকার (যেমন HR ডকুমেন্ট শুধু HR টিম দেখতে পারবে; ফাইন-টিউনড ওয়েটে ইউজার-লেভেল পারমিশন আলাদা করা যায় না!)।

#### ৩. Fine-Tuning বেশি উপযুক্ত যখন:
- মডেলের **আউটপুট ফরম্যাট, টোন বা ডোমেইন রিজনিং** প্রম্পটিংয়ে স্থিতিশীল হচ্ছে না (যেমন জটিল নেস্টেড JSON, কাস্টম DSL/SQL, বা নির্দিষ্ট বাংলা এডুকেটর স্টাইল)।
- আপনার মাসিক রিকোয়েস্ট ভলিউম অনেক বেশি এবং আপনি দামি ফ্রন্টিয়ার মডেল + ৩,০০০ টোকেনের Few-shot প্রম্পটের বদলে একটি **দ্রুত ও সাশ্রয়ী ফাইন-টিউনড `3B`/`7B` মডেল** চালাতে চান।
- প্রাইভেসি বা অফলাইন/অন-প্রিমাইস ডিপ্লয়মেন্টের জন্য ছোট ওপেন-ওয়েট মডেলকে স্পেশালাইজড করতে হবে।

#### ৪. কখন RAG + Fine-Tuning একসাথে ব্যবহার করবেন? (The Enterprise Sweet Spot)
যখন একটি সিস্টেমে **উভয় প্রয়োজন** একসাথে থাকে:
1. **তথ্য আসতে হবে লাইভ ও যাচাইযোগ্য উৎস থেকে (RAG):** যেমন NextGen AI Docs এর সাম্প্রতিক চ্যাপ্টার বা হাসপাতালের প্রোটোকল।
2. **উত্তর দেওয়ার দক্ষতা ও গ্রাউন্ডিং আচরণ হতে হবে নিখুঁত (Fine-Tuning):** মডেলকে ফাইন-টিউন করা হয় যাতে সে retrieved বাংলা/ইংরেজি কনটেক্সট পড়ে নির্ভুল Citation দেয়, অপ্রাসঙ্গিক চাঙ্ক উপেক্ষা করে, কনটেক্সটে উত্তর না থাকলে বিনয়ের সাথে *"প্রদত্ত ডকুমেন্টে এই তথ্য নেই"* বলে, এবং আপনার নির্ধারিত বাংলা টিউটোরিয়াল ফরম্যাটে উত্তর সাজায়।

*(আমাদের সিরিজের **Chapter 31: Project 3** এ আমরা ঠিক এই Hybrid RAG + Fine-Tuning সিস্টেমটি হাতে-কলমে তৈরি করব!)*

::: tip প্রোডাকশন গোল্ডেন রুল
কোনো একটি পদ্ধতিই সর্বজনীনভাবে সেরা নয়। বাস্তব ইন্ডাস্ট্রির প্রমাণিত ক্রম হলো:
**Step 1: Prompt Engineering (Baseline) -> Step 2: RAG (যদি তথ্যের অভাব হয়) -> Step 3: Fine-Tuning (যদি আচরণ, ফরম্যাট, বাংলা দক্ষতা বা কস্ট/লেটেন্সি অপ্টিমাইজেশন প্রয়োজন হয়) -> Step 4: Hybrid RAG + Fine-Tuning (এন্টারপ্রাইজ স্কেলে)**।
:::

---

## 5.4 Architecture or Workflow

নিচের **Practical Decision Flowchart** টি ব্যবহার করে আপনি মাত্র কয়েক সেকেন্ডেই যেকোনো LLM প্রজেক্টের সঠিক আর্কিটেকচার নির্ধারণ করতে পারবেন:

```mermaid
flowchart TD
    Start["নতুন LLM প্রজেক্ট / সমস্যা"] --> Q1{"১. Prompt Engineering<br/>(Zero/Few-shot) দিয়ে কি<br/>মান ও কস্ট ঠিক আছে?"}
    Q1 -->|"হ্যাঁ"| R1["Prompt Engineering ব্যবহার করুন<br/>(সবচেয়ে সহজ ও দ্রুত)"]
    Q1 -->|"না"| Q2{"২. মূল সমস্যা কি প্রাইভেট,<br/>নতুন বা ঘন-ঘন পরিবর্তনশীল<br/>তথ্য (Knowledge)?"}

    Q2 -->|"হ্যাঁ"| Q3{"৩. RAG যোগ করার পরও কি<br/>ফরম্যাট, টোন, বাংলা মান বা<br/>গ্রাউন্ডিংয়ে ঘাটতি আছে?"}
    Q2 -->|"না (মূল সমস্যা Style,<br/>Format, Skill বা Cost)"| Q4{"৪. পর্যাপ্ত কিউরেটেড ডেটা<br/>(৫০০+ উদাহরণ) ও GPU আছে?"}

    Q3 -->|"না (RAG-ই যথেষ্ট)"| R2["RAG ব্যবহার করুন<br/>(Vector DB + Hybrid Search)"]
    Q3 -->|"হ্যাঁ"| R3["Hybrid: RAG + Fine-Tuning<br/>(তথ্য RAG থেকে, দক্ষতা ও ফরম্যাট FT থেকে)"]

    Q4 -->|"হ্যাঁ"| R4["Fine-Tuning (LoRA / QLoRA)<br/>(কাস্টম স্পেশালাইজড মডেল)"]
    Q4 -->|"না"| R5["আগে ডেটা সংগ্রহ / Prompt Optimize<br/>করুন (Synthetic + Human Curation)"]
```

**ডায়াগ্রাম ব্যাখ্যা:** ডিসিশন ফ্লোচার্টটি সবসময় সবচেয়ে কম জটিল সমাধান (Prompt Engineering) থেকে শুরু করে। এরপর সমস্যাটি কি **তথ্যের ঘাটতি (Knowledge)** নাকি **দক্ষতা/ফরম্যাটের ঘাটতি (Behaviour)** তা আলাদা করে। যদি কেবল তথ্য দরকার হয় তবে RAG, কেবল আচরণ/ফরম্যাট বা কস্ট কমানো দরকার হলে Fine-Tuning, আর দুটোই একসাথে প্রয়োজন হলে **Hybrid (RAG + Fine-Tuning)** বেছে নেওয়া হয়।

---

## 5.5 Mathematical Foundation

### Token Cost ও Latency ট্রেড-অফ এর নিউমেরিক্যাল হিসাব

ধরুন আপনার অ্যাপে মাসে **১,০০,০০০ (100k)** টি বাংলা সাপোর্ট টিকিট JSON এক্সট্রাকশন রিকোয়েস্ট আসে। দুটি বিকল্প তুলনা করি:

- **Option A — Frontier API + Long Few-Shot Prompt:**
  - প্রতি রিকোয়েস্টে System Prompt + ১০টি Few-Shot উদাহরণ = `2,400 input tokens` + `100 output tokens`।
  - মোট মাসিক ইনপুট টোকেন = `100,000 × 2,400 = 240M tokens`।
  - মোট মাসিক আউটপুট টোকেন = `100,000 × 100 = 10M tokens`।
  - উদাহরণস্বরূপ দাম যদি হয় `$2.50 / 1M input` এবং `$10.00 / 1M output`:
    ```text
    Monthly Cost (Option A) = (240 × $2.50) + (10 × $10.00)
                            = $600 + $100 = $700 / month
    ```

- **Option B — Fine-Tuned `Qwen2.5-3B` (Self-Hosted বা Low-Cost Serverless) + Short Prompt:**
  - Few-shot উদাহরণগুলো মডেলের ওয়েটেই শেখানো থাকায় প্রতি রিকোয়েস্টে লাগে মাত্র `250 input tokens` + `100 output tokens`।
  - মোট মাসিক ইনপুট টোকেন = `25M tokens` (প্রায় **১০ গুণ কম** Input Prefill!)।
  - ১টি ছোট GPU (`L4` বা `T4` বা সাশ্রয়ী Serverless Endpoint) এ চললে মাসিক খরচ হতে পারে প্রায় `$80 - $180 / month`, পাশাপাশি **Time-to-First-Token (TTFT) Latency** উল্লেখযোগ্যভাবে কমে যায়!

*(নোট: উপরের রেটগুলো কেবল গাণিতিক তুলনার একটি illustrative উদাহরণ; প্রকৃত API ও GPU ভাড়া প্রোভাইডার ও সময়ভেদে পরিবর্তিত হয়। কিন্তু উচ্চ ভলিউমে লম্বা Few-shot প্রম্পট কমিয়ে ছোট ফাইন-টিউনড মডেল ব্যবহারের অর্থনৈতিক সুবিধা সবসময়ই এই অনুপাতে কাজ করে।)*

---

## 5.6 Practical Implementation

নিচের Python স্ক্রিপ্টটি একটি **Architecture Strategy Selector ও Monthly Cost Estimator** হিসেবে কাজ করে, যা যেকোনো প্রজেক্টের প্যারামিটার ইনপুট নিয়ে Prompting, RAG, Fine-Tuning নাকি Hybrid আর্কিটেকচার উপযুক্ত তা ব্যাখ্যাসহ দেখায়।

কোডটি `nextgen-ft-lab/ch05_architecture_selector.py` নামে সেভ করুন:

```python
# nextgen-ft-lab/ch05_architecture_selector.py
from dataclasses import dataclass

@dataclass
class ProjectSpec:
    name: str
    needs_private_or_fresh_data: bool
    needs_source_citations: bool
    needs_strict_style_or_format: bool
    prompting_baseline_meets_quality: bool
    monthly_requests: int
    fewshot_input_tokens: int
    finetuned_input_tokens: int
    avg_output_tokens: int

def recommend_architecture(spec: ProjectSpec) -> tuple[str, list[str]]:
    reasons = []

    if (
        spec.prompting_baseline_meets_quality
        and not spec.needs_private_or_fresh_data
        and spec.monthly_requests < 25_000
    ):
        reasons.append("Prompting baseline ইতিমধ্যেই মান পূরণ করছে এবং ভলিউম কম।")
        return "Prompt Engineering", reasons

    if spec.needs_private_or_fresh_data and not spec.needs_strict_style_or_format:
        reasons.append("প্রাইভেট বা পরিবর্তনশীল তথ্য দরকার, যা Vector DB/RAG দিয়ে সহজে আপডেট করা যায়।")
        if spec.needs_source_citations:
            reasons.append("উত্তরের সাথে Source Citation প্রয়োজন, যা RAG নির্ভরযোগ্যভাবে দেয়।")
        return "RAG (Retrieval-Augmented Generation)", reasons

    if spec.needs_private_or_fresh_data and spec.needs_strict_style_or_format:
        reasons.append("লাইভ/প্রাইভেট তথ্যের জন্য RAG প্রয়োজন।")
        reasons.append("একইসাথে নির্দিষ্ট ফরম্যাট, ডোমেইন টোন বা গ্রাউন্ডিংয়ের জন্য Fine-Tuning প্রয়োজন।")
        return "Hybrid: RAG + Fine-Tuning", reasons

    reasons.append("মূল চাহিদা নির্দিষ্ট ফরম্যাট/স্টাইল/টাস্ক দক্ষতা অথবা হাই-ভলিউম কস্ট অপ্টিমাইজেশন।")
    return "Fine-Tuning (LoRA / QLoRA)", reasons

def estimate_token_savings(
    spec: ProjectSpec,
    api_in_per_1m: float = 2.50,
    api_out_per_1m: float = 10.00,
    ft_in_per_1m: float = 0.25,
    ft_out_per_1m: float = 0.50,
) -> dict:
    api_in_m = (spec.monthly_requests * spec.fewshot_input_tokens) / 1e6
    out_m = (spec.monthly_requests * spec.avg_output_tokens) / 1e6
    ft_in_m = (spec.monthly_requests * spec.finetuned_input_tokens) / 1e6

    api_cost = api_in_m * api_in_per_1m + out_m * api_out_per_1m
    ft_cost = ft_in_m * ft_in_per_1m + out_m * ft_out_per_1m
    return {
        "api_monthly_usd": round(api_cost, 2),
        "ft_monthly_usd": round(ft_cost, 2),
        "input_token_reduction_x": round(spec.fewshot_input_tokens / max(1, spec.finetuned_input_tokens), 1),
    }

if __name__ == "__main__":
    scenarios = [
        ProjectSpec(
            name="1. Company HR Policy Chatbot",
            needs_private_or_fresh_data=True,
            needs_source_citations=True,
            needs_strict_style_or_format=False,
            prompting_baseline_meets_quality=False,
            monthly_requests=15_000,
            fewshot_input_tokens=1200,
            finetuned_input_tokens=400,
            avg_output_tokens=180,
        ),
        ProjectSpec(
            name="2. High-Volume Bangla Ticket -> Strict JSON Parser",
            needs_private_or_fresh_data=False,
            needs_source_citations=False,
            needs_strict_style_or_format=True,
            prompting_baseline_meets_quality=False,
            monthly_requests=100_000,
            fewshot_input_tokens=2400,
            finetuned_input_tokens=250,
            avg_output_tokens=100,
        ),
        ProjectSpec(
            name="3. NextGen AI Bangla Tutor + Docs Search",
            needs_private_or_fresh_data=True,
            needs_source_citations=True,
            needs_strict_style_or_format=True,
            prompting_baseline_meets_quality=False,
            monthly_requests=60_000,
            fewshot_input_tokens=2200,
            finetuned_input_tokens=700,
            avg_output_tokens=250,
        ),
    ]

    for sc in scenarios:
        rec, reasons = recommend_architecture(sc)
        econ = estimate_token_savings(sc)
        print("=" * 70)
        print(f"Scenario       : {sc.name}")
        print(f"Recommendation : {rec}")
        for r in reasons:
            print(f"  - {r}")
        print(
            f"Token Economics: Few-Shot API ~${econ['api_monthly_usd']}/mo vs "
            f"Small FT ~${econ['ft_monthly_usd']}/mo "
            f"({econ['input_token_reduction_x']}x fewer input tokens)"
        )
```

---

## 5.7 Understanding the Code

- `@dataclass class ProjectSpec`: প্রতিটি প্রজেক্টের সিদ্ধান্তকে অনুমানের বদলে স্পষ্ট ইঞ্জিনিয়ারিং সিগন্যালে (তথ্যের নতুনত্ব, সাইটেশন, ফরম্যাট কড়াকড়ি, মাসিক রিকোয়েস্ট ভলিউম) রূপান্তর করা হয়েছে।
- `recommend_architecture(spec)`: ডিসিশন ফ্লোচার্টের যুক্তিকে কোডে প্রকাশ করে। লক্ষ্য করুন: ভলিউম কম এবং প্রম্পটিং বেসলাইন সফল হলে এটি অযথা Fine-Tuning সাজেস্ট করে না।
- `estimate_token_savings(...)`: লম্বা Few-Shot প্রম্পট বনাম শর্ট প্রম্পট Fine-Tuned মডেলের মাসিক ইনপুট টোকেন ও সম্ভাব্য খরচ তুলনা করে।

---

## 5.8 Think First

**প্রশ্ন ১:** একটি মেডিকেল হসপিটাল চায় তাদের AI চ্যাটবট যেন প্রতিদিন আপডেট হওয়া ডাক্তারদের শিডিউল বলে দেয় এবং পাশাপাশি সবসময় ভদ্র বাংলা ক্লিনিক্যাল ফরম্যাটে উত্তর দেয়। আপনি কোন আর্কিটেকচার সাজেস্ট করবেন?

<details>
<summary>সমাধান দেখুন</summary>

এখানে দুটি ভিন্ন প্রয়োজন আছে:
- ডাক্তারদের দৈনিক শিডিউল দ্রুত বদলায় -> এর জন্য **RAG বা Tool Calling / Database Query** বাধ্যতামূলক (Fine-Tuning নয়)।
- যদি Prompt Engineering দিয়েই ভদ্র বাংলা ফরম্যাট পাওয়া যায়, তবে **RAG + Prompting**-ই যথেষ্ট। আর যদি ছোট ওপেন-ওয়েট মডেলে বাংলা ক্লিনিক্যাল টোন ও রিফিউজাল আচরণ ধরে রাখা না যায়, তবে **Hybrid: RAG + Fine-Tuning** ব্যবহার করতে হবে।

</details>

**প্রশ্ন ২:** কেন একটি কোম্পানির অভ্যন্তরীণ নথি যেখানে HR, Finance এবং Engineering টিমের আলাদা আলাদা অ্যাক্সেস পারমিশন (RBAC) আছে, সেখানে Fine-Tuning নিরাপদ সমাধান নয়?

<details>
<summary>সমাধান দেখুন</summary>

একবার কোনো ডেটা দিয়ে মডেলের ওয়েট ফাইন-টিউন হয়ে গেলে, সেই তথ্য মডেলের নিউরাল ওয়েটে মিশে যায়। রানটাইমে আপনি বলতে পারবেন না "শুধু Engineering-এর ডেটা ব্যবহার করো, HR-এর বেতন কাঠামো ভুলে যাও"। কিন্তু **RAG**-এ Vector Database কোয়েরি করার সময়ই `metadata filter (role == user.role)` দিয়ে ইউজারের অনুমোদিত ডকুমেন্ট ছাড়া বাকি সব ব্লক করা যায়।

</details>

---

## 5.9 Test and Verify

স্ক্রিপ্টটি রান করুন:

```bash
python nextgen-ft-lab/ch05_architecture_selector.py
```

**Expected Output:**

```text
======================================================================
Scenario       : 1. Company HR Policy Chatbot
Recommendation : RAG (Retrieval-Augmented Generation)
  - প্রাইভেট বা পরিবর্তনশীল তথ্য দরকার, যা Vector DB/RAG দিয়ে সহজে আপডেট করা যায়।
  - উত্তরের সাথে Source Citation প্রয়োজন, যা RAG নির্ভরযোগ্যভাবে দেয়।
Token Economics: Few-Shot API ~$72.0/mo vs Small FT ~$2.85/mo (3.0x fewer input tokens)
======================================================================
Scenario       : 2. High-Volume Bangla Ticket -> Strict JSON Parser
Recommendation : Fine-Tuning (LoRA / QLoRA)
  - মূল চাহিদা নির্দিষ্ট ফরম্যাট/স্টাইল/টাস্ক দক্ষতা অথবা হাই-ভলিউম কস্ট অপ্টিমাইজেশন।
Token Economics: Few-Shot API ~$700.0/mo vs Small FT ~$11.25/mo (9.6x fewer input tokens)
======================================================================
Scenario       : 3. NextGen AI Bangla Tutor + Docs Search
Recommendation : Hybrid: RAG + Fine-Tuning
  - লাইভ/প্রাইভেট তথ্যের জন্য RAG প্রয়োজন।
  - একইসাথে নির্দিষ্ট ফরম্যাট, ডোমেইন টোন বা গ্রাউন্ডিংয়ের জন্য Fine-Tuning প্রয়োজন।
Token Economics: Few-Shot API ~$480.0/mo vs Small FT ~$18.0/mo (3.1x fewer input tokens)
```

*(সেলফ-হোস্টেড ফাইন-টিউনড মডেলে API টোকেন ফি-এর বদলে স্থির GPU সার্ভার ভাড়া যোগ হবে; তাই বাস্তব ব্রেক-ইভেন হিসাবের সময় মাসিক GPU হোস্টিং খরচও যুক্ত করতে হবে।)*

---

## 5.10 Common Mistakes and Troubleshooting

| সাধারণ ভুল / সমস্যা | কেন ঘটে | সমাধান |
|---|---|---|
| **Baseline ছাড়াই সরাসরি Fine-Tuning** | প্রম্পটিংয়েই কাজ হতো কিনা যাচাই না করা | আগে Zero-shot/Few-shot প্রম্পটিং ও ইভ্যালুয়েশন বেসলাইন বানান; ঘাটতি মাপার পর Fine-Tuning করুন। |
| **RAG-এর Retrieval বাগকে মডেলের দোষ মনে করা** | চ্যাঙ্কিং বা সার্চ খারাপ হওয়ায় ভুল কনটেক্সট আসছে, আর ডেভেলপার ভাবছেন Fine-Tuning লাগবে | আগে Retrieval Recall চেক করুন (Hybrid Search ও Reranking); এরপর জেনারেশন দুর্বল হলে Fine-Tuning করুন। |
| **Fine-Tuning-এ GPU হোস্টিং খরচ ভুলে যাওয়া** | ট্রেনিং খরচ কম ($2) দেখে মনে হয় ফ্রি, কিন্তু 24/7 ডেডিকেটেড GPU হোস্টিং ব্যয়বহুল | কম ট্রাফিক হলে Serverless Inference বা Prompting ব্যবহার করুন; বেশি ট্রাফিক হলে তবেই Self-Hosted FT সাশ্রয়ী। |
| **একই মডেলকে প্রাইভেট ডেটা দিয়ে সবার জন্য FT করা** | ওয়েট থেকে ইউজার-লেভেল ডেটা আলাদা করা যায় না (Data Leakage ঝুঁকি) | প্রাইভেট ও রোল-বেজড ডেটার জন্য সর্বদা RAG + Metadata Filtering ব্যবহার করুন। |

---

## 5.11 Experiment

আপনার নিজের পছন্দের একটি AI অ্যাপ আইডিয়া (যেমন: বাংলা ই-কমার্স অ্যাসিস্ট্যান্ট, CUET থিসিস রিভিউয়ার, অথবা কোড ডিবাগার) নিয়ে `ch05_architecture_selector.py` তে ৪র্থ একটি `ProjectSpec` যোগ করুন এবং `monthly_requests` মান `5,000` বনাম `200,000` করে রান করুন। লক্ষ্য করুন কীভাবে শুধু রিকোয়েস্ট ভলিউম বদলালেই আর্কিটেকচার ও কস্ট সিদ্ধান্ত বদলে যায়!

---

## 5.12 Checkpoint

- [ ] কেন কোনো একটি পদ্ধতি (Prompting / RAG / Fine-Tuning) সব সমস্যার জন্য সেরা নয়?
- [ ] প্রাইভেট ডেটা, RBAC পারমিশন এবং Source Citation এর জন্য কোন পদ্ধতি সেরা এবং কেন?
- [ ] কখন একটি ছোট ফাইন-টিউনড মডেল বড় ফ্রন্টিয়ার মডেলের Few-shot প্রম্পটিংয়ের চেয়ে বেশি সাশ্রয়ী হয়?
- [ ] Hybrid (`RAG + Fine-Tuning`) সিস্টেমে RAG কী দায়িত্ব পালন করে আর Fine-Tuning কী দায়িত্ব পালন করে?

---

## 5.13 Chapter Summary

- **Prompt Engineering** সবচেয়ে দ্রুত ও জিরো-সেটআপ বেসলাইন; সব প্রজেক্ট এখান থেকেই শুরু করা উচিত।
- **RAG** হলো ডায়নামিক, প্রাইভেট, সাইটেশন-যুক্ত এবং রোল-ভিত্তিক ফ্যাকচুয়াল তথ্যের সেরা সমাধান।
- **Fine-Tuning** হলো নির্দিষ্ট আউটপুট ফরম্যাট, ডোমেইন ভাষা, আচরণ এবং উচ্চ ভলিউমে কস্ট ও লেটেন্সি কমানোর সেরা সমাধান।
- প্রোডাকশনের অনেক জটিল সিস্টেমে **RAG (সঠিক তথ্য)** এবং **Fine-Tuning (সঠিক আচরণ ও গ্রাউন্ডিং)** একসাথে কাজ করে সর্বোচ্চ মান নিশ্চিত করে।

**পরবর্তী ধাপ:** একবার সিদ্ধান্ত নিয়ে ফেললে যে আপনার প্রজেক্টে Fine-Tuning প্রয়োজন, পরের প্রশ্ন হলো **কোন ধরনের Fine-Tuning করবেন?** **Chapter 6: Types of Fine-Tuning** এ আমরা Full FT, Partial FT, SFT, Instruction FT, DAPT, TAPT, Continued Pre-Training, Preference FT এবং Multi-Task Fine-Tuning বিস্তারিত উদাহরণ ও **Diagram 4 (Full Fine-Tuning Architecture)** সহ শিখব।

---

## 5.14 Additional Resources

- **RAG Original Paper:** Lewis et al. (2020), [*Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks*](https://arxiv.org/abs/2005.11401)
- **Empirical Comparison (RAG vs Fine-Tuning):** Ovadia et al. (2024), [*Fine-Tuning or Retrieval? Comparing Knowledge Injection in LLMs*](https://arxiv.org/abs/2312.05934)
- **Industry Case Study:** Balaguer et al. (2024), [*RAG vs Fine-tuning: Pipelines, Tradeoffs, and a Case Study on Agriculture*](https://arxiv.org/abs/2401.08406)
- **Related NextGen AI Tracks:** [Beginner RAG Track](/rag-beginner/) এবং [Advanced RAG Track](/rag-advanced/)
