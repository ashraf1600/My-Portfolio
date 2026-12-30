---
title: "Chapter 11: Other PEFT Techniques"
description: "LoRA ও QLoRA-র বাইরের সব গুরুত্বপূর্ণ PEFT মেথডের সম্পূর্ণ বাংলা গাইড: DoRA, IA3, BitFit, Prefix Tuning, Prompt Tuning, P-Tuning, Adapter Tuning, তাদের গাণিতিক ভিত্তি, তুলনামূলক ম্যাট্রিক্স এবং কখন কোনটি ব্যবহার করবেন।"
head:
  - - meta
    - name: keywords
      content: dora ia3 bitfit bangla, prefix tuning prompt tuning p-tuning, adapter tuning houlsby pfeiffer, peft comparison matrix, llm fine-tuning chapter 11
---

# Chapter 11: Other PEFT Techniques

## 11.1 Introduction

Chapter 9 ও Chapter 10-এ আমরা **LoRA** এবং **QLoRA** শিখেছি, যেগুলো বর্তমান LLM Fine-Tuning জগতের সবচেয়ে জনপ্রিয় স্ট্যান্ডার্ড। কিন্তু একজন সিনিয়র ML Engineer বা গবেষক হিসেবে শুধু LoRA জানাই যথেষ্ট নয়। বাস্তব প্রোডাকশন ও রিসার্চে এমন অনেক পরিস্থিতি আসে যেখানে LoRA সেরা পছন্দ নয়:

- কখনো আপনার **LoRA-র চেয়েও Full Fine-Tuning এর কাছাকাছি নির্ভুলতা** দরকার, কিন্তু VRAM বাজেট সীমিত (**DoRA**)।
- কখনো আপনার ডেটাসেটে মাত্র **৫০–১০০টি উদাহরণ (Few-shot)** আছে এবং একটি `100 KB`-এর চেয়েও ছোট অ্যাডাপ্টার দরকার (**IA3** বা **Prompt Tuning**)।
- কখনো আপনি কোনো নতুন প্যারামিটার যোগ না করেই কেবল বিদ্যমান Bias টার্ম টিউন করে মডেলকে হালকাভাবে মানিয়ে নিতে চান (**BitFit**)।
- আবার কখনো আপনার মডেলের **ইনপুট বা Attention লেয়ারের সামনে ভার্চুয়াল সফট টোকেন** জুড়ে দিয়ে এক সার্ভার থেকে একসাথে শত শত আলাদা ক্লায়েন্ট সার্ভ করতে হয় (**Prefix Tuning**, **Prompt Tuning**, **P-Tuning**)।

এই অধ্যায়ে আমরা **Part III**-এর সমাপ্তি টানব সাতটি গুরুত্বপূর্ণ PEFT মেথডের গভীর অভ্যন্তরীণ কার্যপ্রণালী, গাণিতিক ভিত্তি, প্র্যাকটিক্যাল Hugging Face `peft` কোড এবং একটি সম্পূর্ণ **PEFT Decision Matrix** শেখার মাধ্যমে।

---

## 11.2 Learning Objectives

এই অধ্যায় শেষে আপনি পারবেন:

- **Explain** কীভাবে **DoRA** ওয়েট ম্যাট্রিক্সকে Magnitude ও Direction-এ ভাগ করে LoRA-র শেখার ধরনকে Full Fine-Tuning এর কাছাকাছি নিয়ে যায়।
- **Explain** **IA3** এর Activation Rescaling মেকানিজম এবং কেন এতে LoRA-র চেয়েও ১০–১০০× কম প্যারামিটার লাগে।
- **Evaluate** **BitFit** (Bias-only Fine-Tuning) কখন কাজ করে এবং কেন আধুনিক bias-free LLM (যেমন Llama 3) বনাম `Qwen2.5`-এ এর আচরণ ভিন্ন হয়।
- **Differentiate** Soft Prompt ফ্যামিলির তিনটি মেথড: **Prompt Tuning**, **Prefix Tuning**, এবং **P-Tuning (v1 ও v2)**।
- **Explain** **Adapter Tuning** (Houlsby Serial ও Pfeiffer Parallel Bottleneck) এবং কেন এটি ইনফারেন্সে অতিরিক্ত Latency তৈরি করে।
- **Compare** সব প্রধান PEFT মেথডকে VRAM, Trainable Params, Inference Latency ও ডেটা সাইজ অনুযায়ী।
- **Implement** একটি স্ক্রিপ্টে Hugging Face `peft` দিয়ে DoRA, IA3, Prefix Tuning, Prompt Tuning, P-Tuning ও BitFit কনফিগার ও তুলনা করতে।

---

## 11.3 Understanding the Concept

Chapter 8-এ আমরা দেখেছিলাম সব PEFT মেথড চারটি মূল পরিবারে পড়ে: **Additive**, **Selective**, **Reparameterized**, এবং **Soft Prompt-based**। এবার আমরা এই চারটি পরিবারের ভেতরের সাতটি গুরুত্বপূর্ণ মেথড একে একে গভীরভাবে বুঝব।

---

### ১. DoRA — Weight-Decomposed Low-Rank Adaptation (Liu et al., 2024)

#### এটি কী এবং কেন প্রয়োজন?
গবেষকরা (NVIDIA, ICML 2024) Full Fine-Tuning এবং LoRA-র ওয়েট আপডেটের ধরন বিশ্লেষণ করে একটি দারুণ পার্থক্য আবিষ্কার করেন। যেকোনো ওয়েট ভেক্টর বা কলামকে দুটি অংশে ভাগ করা যায়:
1. **Magnitude (`m`):** ওয়েটটি কতটা শক্তিশালী (লম্বা বা ছোট)।
2. **Direction (`V`):** ওয়েটটি কোন দিকে নির্দেশ করছে (কৌণিক দিক)।

Full Fine-Tuning-এ মডেল স্বাধীনভাবে কখনো Magnitude বাড়িয়ে Direction সামান্য বদলায়, আবার কখনো Direction বড় করে বদলে Magnitude স্থির রাখে (Negative Correlation)। কিন্তু সাধারণ LoRA-তে `W₀ + BA` আপডেটে Magnitude এবং Direction একে অপরের সাথে বাঁধা পড়ে একসাথে বাড়ে বা কমে (Positive Correlation), যা জটিল টাস্কে LoRA-র শেখার ক্ষমতা কিছুটা সীমিত করে।

#### কীভাবে কাজ করে?
**DoRA** প্রি-ট্রেইন্ড ওয়েট `W₀`-কে প্রথমে Magnitude ভেক্টর `m` (`1 × k`) এবং Directional ম্যাট্রিক্স `V` (`d × k`)-এ ভাগ করে। এরপর কেবল **Direction অংশে LoRA (`BA`)** প্রয়োগ করে এবং **Magnitude ভেক্টর `m`**-কে আলাদাভাবে সরাসরি ট্রেইন করে।

- **বাস্তব উপমা:** একটি টর্চলাইটের আলো দিয়ে লক্ষ্যবস্তু দেখানো। সাধারণ LoRA-তে আলোর দিক ঘোরালে উজ্জ্বলতাও বাধ্য হয়ে বদলে যায়। কিন্তু DoRA আপনাকে দুটি আলাদা নব দেয়: একটি দিয়ে কেবল **আলোর দিক (Direction = LoRA)** ঘোরাবেন, আরেকটি দিয়ে কেবল **আলোর তীব্রতা (Magnitude = `m`)** কমাবেন বা বাড়াবেন।
- **সুবিধা:** LoRA-র তুলনায় মাত্র `~0.01%` অতিরিক্ত প্যারামিটার (শুধু ভেক্টর `m`) যোগ করে প্রায়ই সাধারণ LoRA-র চেয়ে ভালো বা Full FT-এর কাছাকাছি ফলাফল দেয়, বিশেষ করে কম Rank (`r=4` বা `r=8`)-এ। ট্রেনিং শেষে ওয়েট সম্পূর্ণ **Merge** করা যায়, তাই ইনফারেন্সে **শূন্য (Zero) অতিরিক্ত Latency**।
- **সীমাবদ্ধতা:** ট্রেনিংয়ের সময় প্রতি ফরওয়ার্ড পাসে Column-wise Norm (`||W₀ + BA||_c`) হিসাব করতে হয়, তাই সাধারণ LoRA-র চেয়ে ট্রেনিং গতি প্রায় **১৫%–৩০% ধীর** এবং সামান্য বেশি Activation VRAM লাগে।
- **কখন ব্যবহার করবেন:** যখন আপনার কাছে পর্যাপ্ত ট্রেনিং সময় আছে এবং LoRA দিয়ে কাঙ্ক্ষিত নির্ভুলতা না পেলে Zero-Latency অ্যাডাপ্টারে আরও ভালো কোয়ালিটি চান।

---

### ২. IA3 — Infused Adapter by Inhibiting and Amplifying Inner Activations (Liu et al., 2022)

#### এটি কী এবং কেন প্রয়োজন?
LoRA-তেও প্রতিটি টার্গেট লেয়ারে দুটি ম্যাট্রিক্স `A` ও `B` থাকে (`r × (d + k)` প্যারামিটার)। কিন্তু যদি আপনার ডেটাসেট খুব ছোট হয় (Few-Shot Learning, যেমন ৫০–২০০ উদাহরণ), তবে LoRA সহজেই ওভারফিট করতে পারে।

#### কীভাবে কাজ করে?
**IA3** কোনো ম্যাট্রিক্স মাল্টিপ্লিকেশন বা লো-র‍্যাঙ্ক আপডেট যোগ করে না। এটি কেবল Transformer-এর তিনটি গুরুত্বপূর্ণ অভ্যন্তরীণ অ্যাক্টিভেশনকে **Element-wise Rescale** (গুণ) করে:
1. Self-Attention-এর **Keys (`K`)** ভেক্টরকে শিখনযোগ্য ভেক্টর `l_k` দিয়ে গুণ করে।
2. Self-Attention-এর **Values (`V`)** ভেক্টরকে শিখনযোগ্য ভেক্টর `l_v` দিয়ে গুণ করে।
3. Feed-Forward Network (FFN/MLP)-এর মধ্যবর্তী অ্যাক্টিভেশনকে শিখনযোগ্য ভেক্টর `l_ff` দিয়ে গুণ করে।

সব শিখনযোগ্য ভেক্টর শুরুতে `1.0` দিয়ে ইনিশিয়ালাইজ করা হয় (যাতে শুরুতে মডেল অবিকল প্রি-ট্রেইন্ড আচরণ করে)। ট্রেনিংয়ের সময় মডেল নির্দিষ্ট ফিচারকে `> 1.0` দিয়ে **Amplify** (বাড়িয়ে) দেয়, অথবা `< 1.0` (বা `0`-এর কাছে) নিয়ে **Inhibit** (দমিয়ে) দেয়।

- **বাস্তব উপমা:** মিউজিক স্টুডিওর **Audio Equalizer**। আপনি নতুন কোনো বাদ্যযন্ত্র যোগ করছেন না; শুধু বিদ্যমান Bass, Mid, Treble স্লাইডারগুলো একটু বাড়িয়ে বা কমিয়ে (Amplify/Inhibit) গানের আবহ বদলে দিচ্ছেন।
- **সুবিধা:** অত্যন্ত ক্ষুদ্র প্যারামিটার সংখ্যা (`~0.01% – 0.02%`, একটি 3B মডেলে মাত্র কয়েক শত KB!)। Few-shot ডেটায় কম ওভারফিটিং। মূল ওয়েটের সাথে **Merge** করা যায় (Zero Inference Latency), এমনকি একই ব্যাচে আলাদা আলাদা ইউজারের ভেক্টর চালানোও সহজ।
- **সীমাবদ্ধতা:** Expressive Capacity (জটিল নতুন যুক্তি বা বড় ডোমেইন শেখার ক্ষমতা) LoRA বা DoRA-র চেয়ে কম।
- **কখন ব্যবহার করবেন:** অত্যন্ত ছোট Few-shot ডেটাসেট, Classification বা হালকা Style/Format পরিবর্তনে, অথবা যখন অ্যাডাপ্টার ফাইল `1 MB`-এর নিচে রাখতে হবে।

---

### ৩. BitFit — Bias-terms Fine-tuning (Ben Zaken et al., 2022)

#### এটি কী এবং কেন প্রয়োজন?
নিউরাল নেটওয়ার্কের প্রতিটি লিনিয়ার লেয়ারের সমীকরণ `y = Wx + b`। এখানে `W` বিশাল ম্যাট্রিক্স, কিন্তু `b` (Bias) একটি সামান্য 1D ভেক্টর যা পুরো মডেলের মাত্র `~0.05% – 0.1%` প্যারামিটার। **BitFit** কোনো নতুন লেয়ার বা অ্যাডাপ্টার যোগ করে না; এটি কেবল সমস্ত ওয়েট `W` ফ্রিজ রেখে শুধু বিদ্যমান **Bias (`b`) ভেক্টরগুলো** (এবং প্রয়োজনে Task Head) আনফ্রিজ করে ট্রেইন করে।

- **বাস্তব উপমা:** একটি বিশাল বাড়ির দেয়াল বা কাঠামো না ভেঙে কেবল প্রতিটি ঘরের দরজার চৌকাঠ বা আলোর সুইচের অবস্থান সামান্য সমন্বয় করা।
- **অভ্যন্তরীণ গুরুত্বপূর্ণ বাস্তবতা (আধুনিক LLM বনাম BERT):** BitFit মূলত BERT-এর মতো Encoder মডেলে দারুণ জনপ্রিয় হয়েছিল, যেখানে প্রতিটি লেয়ারে Bias ছিল। কিন্তু আধুনিক অনেক Decoder-only LLM (যেমন **Llama 3**, **Mistral**, **Gemma**) মেমোরি ও স্ট্যাবিলিটির জন্য তাদের অধিকাংশ Linear লেয়ারে `bias=False` রাখে! তবে আমাদের সিরিজের মডেল **`Qwen2.5-3B-Instruct`**-এ Attention-এর `q_proj`, `k_proj`, `v_proj` লেয়ারে `bias=True` আছে — তাই Qwen2.5-এ BitFit চালানো সম্ভব, যদিও Llama 3-এ প্রায় কোনো Linear bias পাওয়া যায় না।
- **সুবিধা:** কোনো নতুন প্যারামিটার নেই, শূন্য আর্কিটেকচারাল পরিবর্তন, শূন্য Inference Latency।
- **সীমাবদ্ধতা:** আধুনিক জেনারেটিভ LLM-এর জটিল Instruction Following বা কোডিং শেখার জন্য Bias-এর ক্ষমতা খুবই সীমিত।
- **কখন ব্যবহার করবেন:** Encoder মডেল (BERT/RoBERTa) ফাইন-টিউনিংয়ে, দ্রুত Baseline টেস্টে, বা যখন আপনার আর্কিটেকচারে নতুন অ্যাডাপ্টার লেয়ার যোগ করার অনুমতি নেই।

---

### ৪. Prompt Tuning (Lester et al., 2021)

#### এটি কী এবং কেন প্রয়োজন?
আমরা সাধারণত Prompt Engineering-এ মানুষের লেখা শব্দ ("তুমি একজন শিক্ষক...") মডেলের ইনপুটে দিই (**Hard Prompt**)। কিন্তু মানুষ যে শব্দগুলো বাছে, সেগুলোই কি মডেলের এমবেডিং স্পেসে সর্বোত্তম ভেক্টর? **Prompt Tuning** মানুষের শব্দ খোঁজার বদলে ইনপুট এমবেডিংয়ের শুরুতে `p` সংখ্যক (যেমন `20` টি) শিখনযোগ্য ক্রমাগত ভেক্টর (**Soft Prompt / Virtual Tokens**) জুড়ে দেয় এবং Backpropagation দিয়ে সরাসরি সেই ভেক্টরগুলোকে অপ্টিমাইজ করে! পুরো LLM সম্পূর্ণ ফ্রিজ থাকে।

- **বাস্তব উপমা:** কোনো বন্ধুকে বাংলায় ১০ লাইন বুঝিয়ে বলার বদলে (Hard Prompt) সরাসরি তার মস্তিষ্কে সেই কাজের নিখুঁত "গাণিতিক অনুভূতি" (Soft Embedding) ইনজেক্ট করে দেওয়া।
- **সুবিধা:** অবিশ্বাস্যভাবে কম প্যারামিটার (`p × d_model`; যেমন `20 × 2048 = 40,960` প্যারামিটার — মাত্র `~80 KB`!)। একই ফ্রিজ করা বেস মডেলে একটি ব্যাচের ভেতর প্রতিটি রিকোয়েস্টের সামনে আলাদা আলাদা Soft Prompt বসিয়ে **Multi-Tenant Serving** করা যায়।
- **সীমাবদ্ধতা:**
  1. `p` টি ভার্চুয়াল টোকেন মডেলের **Context Window** থেকে জায়গা খেয়ে ফেলে।
  2. ছোট মডেলে (`< 10B`) Prompt Tuning প্রায়ই LoRA-র চেয়ে বেশ দুর্বল হয় (মূল পেপারে দেখা গেছে `11B+` স্কেলে এর পারফরম্যান্স ভালো হতে শুরু করে)।
  3. এটি বেস ওয়েটে **Merge করা যায় না**।
- **কখন ব্যবহার করবেন:** বিশাল মডেলে (`10B+`) অতি-স্বল্প স্টোরেজে Multi-tenant টাস্ক সুইচিং বা সহজ ক্লাসিফিকেশন/ফরম্যাটিংয়ে।

---

### ৫. Prefix Tuning (Li & Liang, 2021)

#### এটি কী এবং কেন প্রয়োজন?
Prompt Tuning কেবল মডেলের **প্রথম (Input) লেয়ারে** ভার্চুয়াল টোকেন যোগ করে। ফলে গভীর নেটওয়ার্কের (যেমন ৩৬টি লেয়ারের) শেষের দিকের লেয়ারগুলোতে ওই শুরুর টোকেনের প্রভাব অনেকটা ক্ষীণ হয়ে যায়। **Prefix Tuning** এই সমস্যার সমাধান করে **প্রতিটি Transformer লেয়ারের Self-Attention-এ** শিখনযোগ্য Prefix ভেক্টর (`P_K` এবং `P_V`) যোগ করে!

#### অভ্যন্তরীণ মেকানিজম (Reparameterization Trick)
প্রতিটি লেয়ারের `P_K` ও `P_V` সরাসরি অপ্টিমাইজ করলে ট্রেনিং অস্থির (Unstable) হয়ে পড়ে। তাই ট্রেনিংয়ের সময় একটি ছোট **2-layer MLP (Projection Network)** দিয়ে এই Prefix ভেক্টরগুলো জেনারেট করা হয়। ট্রেনিং শেষ হলে ওই MLP ফেলে দিয়ে কেবল তৈরি হওয়া `P_K` এবং `P_V` টেনসরগুলো সেভ করে রাখা হয়!

- **বাস্তব উপমা:** Prompt Tuning হলো কেবল প্রতিষ্ঠানের রিসেপশনে নির্দেশনা লিখে রাখা; আর **Prefix Tuning** হলো প্রতিটি তলার (প্রতিটি Transformer লেয়ারের) প্রতিটি ডিপার্টমেন্টের বোর্ডে সেই কাজের বিশেষ নির্দেশনা ঝুলিয়ে দেওয়া।
- **সুবিধা:** Prompt Tuning-এর চেয়ে অনেক বেশি শক্তিশালী (বিশেষ করে Text Generation ও Summarization-এ), তবুও বেস মডেল সম্পূর্ণ অপরিবর্তিত থাকে।
- **সীমাবদ্ধতা:** ভার্চুয়াল Prefix টোকেন প্রতি লেয়ারে **KV Cache ও Context Window**-এর জায়গা দখল করে এবং বেস ওয়েটে Merge করা যায় না।
- **কখন ব্যবহার করবেন:** যখন বেস ওয়েট একেবারেই ছোঁয়া যাবে না (যেমন Multi-task KV-cache routing), কিন্তু Prompt Tuning যথেষ্ট শক্তিশালী হচ্ছে না।

---

### ৬. P-Tuning (v1: Liu et al., 2021 এবং v2: Liu et al., 2022)

#### এটি কী এবং কীভাবে কাজ করে?
- **P-Tuning v1:** Prompt Tuning-এর মতো ইনপুটেই ভার্চুয়াল টোকেন যোগ করে, তবে সরাসরি ফ্রি ভেক্টর না শিখে একটি ছোট **Prompt Encoder** (BiLSTM বা 2-layer MLP) দিয়ে ভার্চুয়াল টোকেনগুলোর মধ্যে পারস্পরিক সম্পর্ক (Inter-token Dependency) তৈরি করে। ট্রেনিং শেষে Prompt Encoder ফেলে দিয়ে কেবল আউটপুট এমবেডিং সেভ করা হয়।
- **P-Tuning v2:** এটি আসলে Prefix Tuning-এর ধারণাকে NLU (Natural Language Understanding) ও সব স্কেলের মডেলের জন্য পরিমার্জিত করে — অর্থাৎ কেবল ইনপুট লেয়ারে নয়, **প্রতিটি লেয়ারে (Deep Prompt Tuning)** কন্টিনিউয়াস প্রম্পট যুক্ত করে, যাতে ছোট মডেলগুলোতেও (`< 10B`) ভালো ফলাফল পাওয়া যায়।

- **সুবিধা:** সাধারণ Prompt Tuning-এর চেয়ে দ্রুত কনভার্জ করে এবং ইনিশিয়ালাইজেশনের ওপর কম সংবেদনশীল।
- **সীমাবদ্ধতা:** এখনো Context Window খরচ করে এবং ইনফারেন্সে LoRA-র মতো বেস ওয়েটে Merge করা যায় না।
- **কখন ব্যবহার করবেন:** যখন আপনি Soft Prompt আর্কিটেকচার চান কিন্তু সাধারণ Prompt Tuning অস্থির (Unstable) বা ধীরভাবে কনভার্জ করছে।

---

### ৭. Adapter Tuning (Houlsby et al., 2019; Pfeiffer et al., 2020)

#### এটি কী এবং কীভাবে কাজ করে?
Chapter 8-এ আমরা Adapter-এর প্রাথমিক ধারণা দেখেছিলাম। **Adapter Tuning** হলো PEFT জগতের প্রথমদিককার ক্লাসিক Additive পদ্ধতি। এতে Transformer ব্লকের ভেতরে ছোট **Bottleneck MLP মডিউল** (`Down-projection d -> m` -> `Non-linearity (GELU/ReLU)` -> `Up-projection m -> d` + Residual Skip Connection) বসানো হয়, যেখানে Bottleneck ডাইমেনশন `m << d` (যেমন `d = 2048`, `m = 64`)।

এর দুটি প্রধান ভ্যারিয়েন্ট আছে:
1. **Houlsby Adapter (Serial — ২টি প্রতি লেয়ার):** Multi-Head Attention-এর পরে একটি এবং FFN-এর পরে আরেকটি সিরিয়াল অ্যাডাপ্টার বসায়।
2. **Pfeiffer Adapter (Serial — ১টি প্রতি লেয়ার):** কেবল FFN-এর পরে একটি অ্যাডাপ্টার বসায়, ফলে Houlsby-র তুলনায় অর্ধেক প্যারামিটার ও কম Latency লাগে।

- **সুবিধা:** Non-linear অ্যাক্টিভেশন (`GELU`/`ReLU`) থাকার কারণে জটিল নন-লিনিয়ার টাস্ক ট্রান্সফরমেশন শিখতে পারে; মডুলার অ্যাডাপ্টার কমপোজিশন (যেমন `AdapterHub` / `Adapters` লাইব্রেরি) সমর্থন করে।
- **সীমাবদ্ধতা:** মাঝখানে Non-linear ফাংশন থাকায় এটি কখনোই মূল লিনিয়ার ওয়েট `W₀`-এর সাথে **Merge করা যায় না**! ফলে ইনফারেন্সে স্থায়ীভাবে **৫%–১৫% অতিরিক্ত Latency** যোগ হয়। এই একটি সীমাবদ্ধতাই আজকের দিনে LoRA-কে Adapter Tuning-এর চেয়ে অনেক বেশি জনপ্রিয় করেছে।
- **কখন ব্যবহার করবেন:** যখন আপনার মডুলার Multi-Adapter সিস্টেম (যেমন Language Adapter + Task Adapter স্ট্যাক করা) বা Non-linear ফিচার রূপান্তর দরকার এবং সামান্য ইনফারেন্স Latency গ্রহণযোগ্য।

---

## 11.4 Architecture or Workflow

নিচের ডায়াগ্রামে দেখুন একটি একক Transformer লেয়ারের ভেতর **কোন PEFT মেথড ঠিক কোথায় হস্তক্ষেপ করে**:

```mermaid
flowchart TB
    IN["Input Token Embeddings"] --> PT["Prompt Tuning / P-Tuning v1<br/>(Prepends Soft Tokens at Input)"]
    PT --> LN1["LayerNorm / RMSNorm"]

    subgraph LAYER["Single Transformer Decoder Layer (Frozen Base Weights)"]
        direction TB
        LN1 --> ATTN["Self-Attention (Q, K, V, O)"]
        PRE["Prefix Tuning / P-Tuning v2<br/>(Prepends P_K, P_V to K, V in Every Layer)"] -.-> ATTN
        LORA_A["LoRA / DoRA<br/>(Parallel ΔW = BA on Q,K,V,O;<br/>DoRA adds trainable magnitude m)"] -.-> ATTN
        IA3_A["IA3<br/>(Rescales K and V via l_k, l_v)"] -.-> ATTN
        BIT["BitFit<br/>(Unfreezes existing bias b only)"] -.-> ATTN

        ATTN --> AD1["Houlsby Adapter<br/>(Serial Bottleneck MLP + GELU)"]
        AD1 --> RES1["Residual Add (+)"]
        RES1 --> LN2["LayerNorm / RMSNorm"]
        LN2 --> FFN["Feed-Forward Network (MLP)"]
        LORA_F["LoRA / DoRA<br/>(Parallel ΔW on gate, up, down)"] -.-> FFN
        IA3_F["IA3<br/>(Rescales FFN hidden via l_ff)"] -.-> FFN
        FFN --> AD2["Houlsby / Pfeiffer Adapter<br/>(Serial Bottleneck MLP + GELU)"]
        AD2 --> RES2["Residual Add (+)"]
    end

    RES2 --> OUT["Next Transformer Layer"]
```

**ডায়াগ্রাম ব্যাখ্যা:**
একই Transformer লেয়ারে চার ধরনের PEFT ভিন্ন ভিন্ন স্থানে যুক্ত হয়। **Prompt Tuning ও P-Tuning v1** কেবল ইনপুট এমবেডিংয়ের সামনে ভার্চুয়াল টোকেন বসায়, আর **Prefix Tuning ও P-Tuning v2** প্রতিটি লেয়ারের Attention-এর `K, V` এর সামনে Prefix যোগ করে। **LoRA ও DoRA** মূল লিনিয়ার প্রোজেকশনগুলোর সমান্তরালে (Parallel) চলে এবং ট্রেনিং শেষে মার্জ হয়ে যায়। **IA3** কেবল `K`, `V` এবং FFN হিডেন অ্যাক্টিভেশনকে ভেক্টর দিয়ে স্কেল করে, **BitFit** শুধু বিদ্যমান `bias` আনফ্রিজ করে, আর **Adapter Tuning** সিরিয়াল পথে অতিরিক্ত Non-linear Bottleneck বসিয়ে ইনফারেন্সে বাড়তি ধাপ যোগ করে।

---

## 11.5 Mathematical Foundation

প্রতিটি PEFT মেথডের মূল সমীকরণ পাশাপাশি দেখলে এদের ভেতরের পার্থক্য এক নজরে পরিষ্কার হয়ে যায়:

### ১. DoRA (Magnitude-Direction Decomposition)
```text
মূল ওয়েট W₀ ∈ R^(d × k)

ধাপ ১ (ইনিশিয়ালাইজেশন):
  m = ||W₀||_c                  (প্রতিটি কলামের L2 Norm; আকার 1 × k, Trainable)
  V = W₀                        (Frozen বেস ডিরেকশন ম্যাট্রিক্স)

ধাপ ২ (ফরওয়ার্ড পাস):
  V' = W₀ + (α / r) · B · A     (LoRA আপডেট কেবল ডিরেকশনে)
  W' = m ⊙ ( V' / ||V'||_c )    (কলাম-ওয়াইজ নরমালাইজড ডিরেকশন × শিখনযোগ্য Magnitude m)

এখানে ||V'||_c হলো V' ম্যাট্রিক্সের প্রতিটি কলামের L2 Norm।
```

**ক্ষুদ্র সংখ্যাগত উদাহরণ (১টি কলামের জন্য):**
ধরুন একটি কলাম `w₀ = [3.0, 4.0]ᵀ`। এর শুরুর Magnitude `m = √(3² + 4²) = 5.0`।
ধরুন ট্রেনিংয়ের পর LoRA ডেল্টা `Δw = [0.0, 2.0]ᵀ` যোগ হয়ে `v' = [3.0, 6.0]ᵀ` হলো (নতুন Norm `||v'|| = √(9 + 36) ≈ 6.7082`), আর মডেল আলাদাভাবে শিখল `m = 4.5`।
```text
ডিরেকশন ইউনিট ভেক্টর = [3.0 / 6.7082, 6.0 / 6.7082]ᵀ ≈ [0.4472, 0.8944]ᵀ
DoRA চূড়ান্ত কলাম w' = 4.5 × [0.4472, 0.8944]ᵀ        ≈ [2.0125, 4.0249]ᵀ
```
দেখুন: দিক বদলেছে (`[0.6, 0.8]` থেকে `[0.447, 0.894]`), অথচ একইসাথে দৈর্ঘ্য `5.0` থেকে কমে `4.5` হয়েছে — যা সাধারণ LoRA-র জন্য একা করা কঠিন।

### ২. IA3 (Activation Rescaling)
```text
Self-Attention:
  Attention(Q, K, V) = Softmax( Q · (l_k ⊙ K)ᵀ / √d_k ) · (l_v ⊙ V)

Feed-Forward Network:
  FFN_IA3(x) = W_down · ( l_ff ⊙ σ(W_up · x) )

এখানে l_k ∈ R^(d_k), l_v ∈ R^(d_v), l_ff ∈ R^(d_ff) হলো শিখনযোগ্য ভেক্টর (শুরুতে সব মান = 1.0)।
⊙ বোঝায় Element-wise Multiplication (Hadamard Product)।
```

### ৩. Prompt Tuning বনাম Prefix Tuning
```text
Prompt Tuning (শুধু Layer 0 ইনপুটে):
  X_input = [ P_soft ; E(x_1), E(x_2), ..., E(x_T) ]     যেখানে P_soft ∈ R^(p × d)

Prefix Tuning (প্রতিটি লেয়ার l = 1..L এর Attention-এ):
  K_l' = [ P_K^(l) ; K_l ]                               যেখানে P_K^(l) ∈ R^(p × d_kv)
  V_l' = [ P_V^(l) ; V_l ]                               যেখানে P_V^(l) ∈ R^(p × d_kv)
```

### ৪. Adapter Tuning (Bottleneck MLP)
```text
h_out = h_in + W_up · GELU( W_down · h_in )

যেখানে W_down ∈ R^(m × d), W_up ∈ R^(d × m), এবং Bottleneck m << d।
প্যারামিটার সংখ্যা প্রতি অ্যাডাপ্টার = 2 · d · m + (d + m) [bias সহ]।
```

---

### সম্পূর্ণ PEFT তুলনামূলক ম্যাট্রিক্স (Comparison of PEFT Methods)

`Qwen2.5-3B-Instruct` (`~3.09B` প্যারামিটার, `36` লেয়ার, `d_model = 2048`) রেফারেন্স হিসেবে ধরে নিচে সব প্রধান PEFT মেথডের তুলনা দেওয়া হলো:

| মেথড | PEFT পরিবার | আনুমানিক Trainable Params | বেস ওয়েটে Merge করা যায়? | Inference Latency Overhead | Context Window খরচ হয়? | সেরা ব্যবহার (When to Use) |
|---|---|---|---|---|---|---|
| **LoRA** | Reparameterized | `~0.5% – 1.5%` (`r=16`) | **হ্যাঁ** | **০% (Zero)** | না | সাধারণ SFT ও ডোমেইন ফাইন-টিউনিংয়ের ডিফল্ট সেরা পছন্দ |
| **QLoRA** | Quantized + Reparam. | `~0.5% – 1.5%` (4-bit Base) | বেস FP16/BF16-এ হ্যাঁ | **০%** (মার্জ করলে) | না | সীমিত VRAM (16GB T4 / 24GB GPU)-এ বড় মডেল (`7B–70B`) ট্রেইন করতে |
| **DoRA** | Reparameterized | `~0.51% – 1.52%` | **হ্যাঁ** | **০% (Zero)** | না | যখন LoRA-র চেয়ে ভালো কোয়ালিটি দরকার (বিশেষত কম Rank-এ) এবং ১৫–৩০% ধীর ট্রেনিং গ্রহণযোগ্য |
| **IA3** | Multiplicative / Scaling | `~0.01% – 0.03%` | **হ্যাঁ** | **০% (Zero)** | না | Few-shot ডেটা (৫০–৫০০ স্যাম্পল), অতি-ক্ষুদ্র অ্যাডাপ্টার ফাইল (`< 1 MB`) |
| **BitFit** | Selective | `~0.02% – 0.1%` (Bias থাকলে) | হ্যাঁ (নতুন লেয়ার নেই) | **০% (Zero)** | না | BERT/Encoder ফাইন-টিউনিং বা bias-যুক্ত মডেলে দ্রুত বেসলাইন |
| **Prompt Tuning** | Soft Prompt (Input) | `~0.001% – 0.01%` | **না** | সামান্য (p টোকেন) | **হ্যাঁ (`p` টোকেন)** | `10B+` মডেলে অতি-কম স্টোরেজে Multi-tenant ক্লাসিফিকেশন |
| **Prefix Tuning** | Soft Prompt (Every Layer) | `~0.1% – 0.5%` | **না** | সামান্য (KV Cache) | **হ্যাঁ (`p` টোকেন)** | বেস ওয়েট অপরিবর্তিত রেখে Multi-task জেনারেশন সার্ভিং |
| **P-Tuning (v1/v2)** | Soft Prompt + Encoder | `~0.01% – 0.5%` | **না** | সামান্য (p টোকেন) | **হ্যাঁ (`p` টোকেন)** | Soft Prompt ট্রেনিংয়ে দ্রুত ও স্থিতিশীল কনভার্জেন্স দরকার হলে |
| **Adapter Tuning** | Additive (Serial) | `~0.5% – 3.0%` | **না** (Non-linear) | **৫% – ১৫% বেশি** | না | মডুলার Multi-Adapter কম্পোজিশন (যেমন Language + Task Adapter) |

::: warning কোনো মেথডই সর্বজনীনভাবে সেরা নয়!
রিসার্চ পেপারে DoRA বা IA3 নির্দিষ্ট বেঞ্চমার্কে LoRA-কে ছাড়িয়ে গেলেও, প্র্যাকটিক্যাল প্রোডাকশনে আপনার **ডেটাসেটের আকার, টাস্কের জটিলতা, VRAM বাজেট, ট্রেনিং সময় এবং সার্ভিং আর্কিটেকচার (Single-tenant বনাম Multi-tenant)** দেখেই মেথড নির্বাচন করতে হবে। সাধারণভাবে **LoRA / QLoRA** দিয়ে বেসলাইন শুরু করে প্রয়োজনে **DoRA** বা **IA3**-তে যাওয়া সবচেয়ে বাস্তবসম্মত কৌশল।
:::

---

## 11.6 Practical Implementation

এবার একটি একক Python স্ক্রিপ্টে আমরা আমাদের ধারাবাহিক প্রজেক্ট মডেল **`Qwen/Qwen2.5-3B-Instruct`**-এর আর্কিটেকচারের ওপর (`torch.device("meta")` ব্যবহার করে, যাতে `0 GB` VRAM-এ যেকোনো ল্যাপটপে ১ সেকেন্ডে রান হয়!) **LoRA, DoRA, IA3, BitFit, Prompt Tuning, Prefix Tuning এবং P-Tuning** — এই সাতটি কনফিগারেশন তৈরি করে প্রতিটি মেথডের নির্ভুল Trainable Parameter সংখ্যা ও আনুমানিক অ্যাডাপ্টার ফাইল সাইজ মেপে দেখব।

প্রথমে প্রয়োজনীয় লাইব্রেরি নিশ্চিত করুন:

```bash
pip install "torch>=2.2.0" "transformers>=4.45.0" "peft>=0.13.0"
```

ফাইল তৈরি করুন: `nextgen-ft-lab/ch11_compare_peft_methods.py`

```python
"""
Chapter 11: Comparing PEFT Techniques on Qwen2.5-3B-Instruct Architecture
Covers: LoRA, DoRA, IA3, BitFit, Prompt Tuning, Prefix Tuning, P-Tuning
Runs on CPU in seconds using AutoConfig + torch.device("meta") (zero model download!).
"""

import torch
from transformers import AutoConfig, AutoModelForCausalLM
from peft import (
    LoraConfig,
    IA3Config,
    PromptTuningConfig,
    PrefixTuningConfig,
    PromptEncoderConfig,
    TaskType,
    get_peft_model,
)

MODEL_ID = "Qwen/Qwen2.5-3B-Instruct"


def build_meta_model(config):
    """Creates the exact model architecture without allocating weight memory."""
    with torch.device("meta"):
        return AutoModelForCausalLM.from_config(config)


def count_params(model):
    total = sum(p.numel() for p in model.parameters())
    trainable = sum(p.numel() for p in model.parameters() if p.requires_grad)
    pct = 100.0 * trainable / total
    # BF16/FP16 adapter size = 2 bytes per trainable parameter
    size_mb = (trainable * 2) / (1024 ** 2)
    return trainable, total, pct, size_mb


def run_bitfit_audit(config):
    """BitFit: Freeze everything except existing bias parameters."""
    model = build_meta_model(config)
    bias_modules = 0
    for name, param in model.named_parameters():
        if "bias" in name:
            param.requires_grad = True
            bias_modules += 1
        else:
            param.requires_grad = False
    trainable, total, pct, size_mb = count_params(model)
    return trainable, total, pct, size_mb, bias_modules


def main():
    print(f"Loading architecture config for: {MODEL_ID}\n")
    config = AutoConfig.from_pretrained(MODEL_ID)

    # 1. Define PEFT configurations using official Hugging Face PEFT APIs
    peft_configs = {
        "LoRA (r=16, 7 modules)": LoraConfig(
            task_type=TaskType.CAUSAL_LM,
            r=16,
            lora_alpha=32,
            lora_dropout=0.05,
            target_modules=[
                "q_proj", "k_proj", "v_proj", "o_proj",
                "gate_proj", "up_proj", "down_proj",
            ],
            bias="none",
        ),
        "DoRA (r=16, use_dora=True)": LoraConfig(
            task_type=TaskType.CAUSAL_LM,
            r=16,
            lora_alpha=32,
            lora_dropout=0.05,
            use_dora=True,  # Enables Weight-Decomposed LoRA (peft >= 0.9.0)
            target_modules=[
                "q_proj", "k_proj", "v_proj", "o_proj",
                "gate_proj", "up_proj", "down_proj",
            ],
            bias="none",
        ),
        "IA3 (k_proj, v_proj, down_proj)": IA3Config(
            task_type=TaskType.CAUSAL_LM,
            target_modules=["k_proj", "v_proj", "down_proj"],
            feedforward_modules=["down_proj"],
        ),
        "Prompt Tuning (20 virtual tokens)": PromptTuningConfig(
            task_type=TaskType.CAUSAL_LM,
            num_virtual_tokens=20,
        ),
        "Prefix Tuning (20 virtual tokens, MLP)": PrefixTuningConfig(
            task_type=TaskType.CAUSAL_LM,
            num_virtual_tokens=20,
            prefix_projection=True,
            encoder_hidden_size=256,
        ),
        "P-Tuning v1 (20 tokens, MLP encoder)": PromptEncoderConfig(
            task_type=TaskType.CAUSAL_LM,
            num_virtual_tokens=20,
            encoder_reparameterization_type="MLP",
            encoder_hidden_size=256,
        ),
    }

    header = f"{'PEFT Method':<40} | {'Trainable Params':>16} | {'Trainable %':>11} | {'BF16 Adapter':>12}"
    print(header)
    print("-" * len(header))

    # Evaluate PEFT library methods
    for label, peft_cfg in peft_configs.items():
        # Note: DoRA inspects base weight norms on init, so we simulate with
        # a small CPU dummy init notice if meta tensor is unsupported for DoRA norm.
        try:
            base = build_meta_model(config)
            model = get_peft_model(base, peft_cfg)
            trainable, _, pct, size_mb = count_params(model)
            print(f"{label:<40} | {trainable:>16,} | {pct:>10.5f}% | {size_mb:>9.2f} MB")
        except NotImplementedError:
            # DoRA initializes magnitude vector m = ||W0||_c (requires real weights)
            # Magnitude params = sum of output dimensions across all target linear layers
            lora_base = build_meta_model(config)
            lora_cfg = LoraConfig(
                task_type=TaskType.CAUSAL_LM,
                r=peft_cfg.r,
                lora_alpha=peft_cfg.lora_alpha,
                target_modules=peft_cfg.target_modules,
            )
            lora_model = get_peft_model(lora_base, lora_cfg)
            lora_trainable, total, _, _ = count_params(lora_model)

            # Count exact magnitude vector size (out_features of each target Linear)
            mag_params = 0
            for name, mod in lora_base.named_modules():
                if any(name.endswith(t) for t in peft_cfg.target_modules):
                    if hasattr(mod, "out_features"):
                        mag_params += mod.out_features

            dora_trainable = lora_trainable + mag_params
            dora_pct = 100.0 * dora_trainable / total
            dora_mb = (dora_trainable * 2) / (1024 ** 2)
            print(
                f"{label:<40} | {dora_trainable:>16,} | {dora_pct:>10.5f}% | {dora_mb:>9.2f} MB"
            )

    # Evaluate BitFit (selective bias-only unfreezing)
    bf_train, _, bf_pct, bf_mb, bias_cnt = run_bitfit_audit(config)
    print(f"{'BitFit (Existing Biases Only)':<40} | {bf_train:>16,} | {bf_pct:>10.5f}% | {bf_mb:>9.2f} MB")
    print(f"\n[BitFit Note] Found {bias_cnt} bias tensors in {MODEL_ID} (Attention Q/K/V biases).")


if __name__ == "__main__":
    main()
```

---

## 11.7 Understanding the Code

1. **`LoraConfig(use_dora=True)`:** Hugging Face `peft` (`>= 0.9.0`) এ DoRA চালু করার জন্য আলাদা কোনো ক্লাস লাগে না — কেবল আপনার বিদ্যমান `LoraConfig`-এ `use_dora=True` যোগ করলেই হয়। লক্ষ্য করুন, DoRA শুরুতে `m = ||W₀||_c` হিসাব করে বলে বাস্তব ওয়েট লোড থাকতে হয় (`meta` ডিভাইসে এটি `NotImplementedError` দেয়, যা আমরা `except` ব্লকে নিখুঁত গাণিতিক `out_features` যোগফল দিয়ে হিসাব করে দেখিয়েছি)।
2. **`IA3Config` ও `feedforward_modules`:** IA3-তে Attention লেয়ারের (`k_proj`, `v_proj`) আউটপুট রিস্কেল হয়, কিন্তু FFN-এর `down_proj`-এর **ইনপুট** (অর্থাৎ মধ্যবর্তী হিডেন অ্যাক্টিভেশন) রিস্কেল হয়। এই পার্থক্যটি `peft`-কে জানিয়ে দেওয়ার জন্যই `feedforward_modules=["down_proj"]` আলাদাভাবে পাস করতে হয়।
3. **`prefix_projection=True` (Prefix Tuning):** এই অপশনটি মূল পেপারের 2-layer MLP Reparameterization চালু করে। ট্রেনিংয়ের সময় MLP-র প্যারামিটার `trainable` হিসেবে দেখালেও ট্রেনিং শেষে সেভ করার সময় কেবল `P_K` ও `P_V` সংরক্ষণ করা যায়।
4. **BitFit ও মডেল আর্কিটেকচার:** `run_bitfit_audit()` ফাংশনটি দেখাবে `Qwen2.5-3B-Instruct`-এ ঠিক কতগুলো `bias` টেনসর আছে (`36 layers × 3 = 108` টি Attention `q_proj`/`k_proj`/`v_proj` bias)। কিন্তু একই স্ক্রিপ্টে `MODEL_ID` বদলে Llama 3 দিলে `bias_cnt = 0` আসবে!

---

## 11.8 Think First

নিচের প্রশ্নগুলো উত্তর দেখার আগে নিজে ভেবে নিন:

1. **কেন DoRA এবং IA3 ইনফারেন্সে শূন্য (Zero) অতিরিক্ত Latency দেয়, কিন্তু Houlsby/Pfeiffer Adapter Tuning তা দিতে পারে না?**
2. **আপনি `PrefixTuningConfig(num_virtual_tokens=100)` ব্যবহার করছেন একটি `2048` কনটেক্সট-লেংথের মডেলে। আপনার ইউজারের প্রম্পট + উত্তরের জন্য সর্বোচ্চ কত টোকেন জায়গা বাকি থাকবে?**
3. **আপনি মাত্র ৮০টি বাংলা মেডিকেল ক্লিনিক্যাল নোটস-এর ফরম্যাটিং স্টাইল (JSON আউটপুট) শেখাতে চান এবং একটি GPU-তে ৫০টি আলাদা ক্লিনিকের অ্যাডাপ্টার মেমোরিতে একসাথে রাখতে চান। কোন PEFT মেথডটি সবচেয়ে উপযুক্ত হতে পারে এবং কেন?**

<details>
<summary>সমাধান দেখুন</summary>

1. **Mergeability-র কারণ:** DoRA (`m ⊙ (W₀ + BA) / ||W₀ + BA||_c`) এবং IA3 (`l ⊙ W₀x`) উভয়েই **সম্পূর্ণ লিনিয়ার অপারেশন**, তাই ট্রেনিং শেষে এগুলোকে গাণিতিকভাবে মূল ওয়েট ম্যাট্রিক্স `W₀`-এর সাথে গুণ বা যোগ করে একটি একক ম্যাট্রিক্সে মার্জ করা যায়। কিন্তু Adapter Tuning-এর ভেতরে `GELU`/`ReLU` এর মতো **Non-linear Activation Function** থাকায় `W_up · GELU(W_down · x)`-কে কখনোই মূল লিনিয়ার ওয়েটের সাথে মার্জ করা সম্ভব নয়।
2. **বাকি কনটেক্সট:** `2048 - 100 = 1948` টোকেন। কারণ প্রতিটি লেয়ারের Attention মেকানিজমে ওই `100` টি ভার্চুয়াল Prefix টোকেন সিকোয়েন্সের অংশ হিসেবে হিসাব হয়।
3. **সেরা পছন্দ:** **IA3** (অথবা ছোট Rank-এর **LoRA `r=4`**)। মাত্র ৮০টি উদাহরণে বড় Rank-এর LoRA/DoRA সহজেই ওভারফিট করতে পারে। IA3-তে প্যারামিটার সংখ্যা অতি সামান্য (`~0.01%`), প্রতিটি অ্যাডাপ্টার মাত্র `~1 MB`-এর নিচে হয়, ফলে ৫০টি ক্লিনিকের অ্যাডাপ্টার মিলেও মোট স্টোরেজ হবে মাত্র `~50 MB`!

</details>

---

## 11.9 Test and Verify

স্ক্রিপ্টটি রান করুন (কোনো GPU বা বড় মডেল ডাউনলোড ছাড়াই শুধু `config.json` দিয়েই কাজ করবে):

```bash
python nextgen-ft-lab/ch11_compare_peft_methods.py
```

**Expected Output (আনুমানিক মান, `Qwen/Qwen2.5-3B-Instruct` কনফিগ অনুযায়ী):**

```text
Loading architecture config for: Qwen/Qwen2.5-3B-Instruct

PEFT Method                              | Trainable Params | Trainable % | BF16 Adapter
-----------------------------------------------------------------------------------------
LoRA (r=16, 7 modules)                   |       29,933,568 |    0.96071% |     57.09 MB
DoRA (r=16, use_dora=True)               |       30,830,592 |    0.98950% |     58.80 MB
IA3 (k_proj, v_proj, down_proj)          |          414,720 |    0.01344% |      0.79 MB
Prompt Tuning (20 virtual tokens)        |           40,960 |    0.00133% |      0.08 MB
Prefix Tuning (20 virtual tokens, MLP)   |        4,838,400 |    0.15654% |      9.23 MB
P-Tuning v1 (20 tokens, MLP encoder)     |          595,456 |    0.01929% |      1.14 MB
BitFit (Existing Biases Only)            |           92,160 |    0.00299% |      0.18 MB

[BitFit Note] Found 108 bias tensors in Qwen/Qwen2.5-3B-Instruct (Attention Q/K/V biases).
```

*(লক্ষ্য করুন: DoRA-তে LoRA-র তুলনায় বাড়তি প্যারামিটার যোগ হয়েছে মাত্র `~0.03%`, অথচ IA3-তে LoRA-র চেয়ে **৭২× কম** এবং Prompt Tuning-এ **৭৩০× কম** প্যারামিটার লাগে!)*

---

## 11.10 Common Mistakes and Troubleshooting

| সাধারণ ভুল / সমস্যা | কেন ঘটে | সমাধান |
|---|---|---|
| **QLoRA + DoRA-তে OOM বা অস্বাভাবিক ধীর ট্রেনিং** | 4-bit বেস ওয়েটের সাথে DoRA-র Column-Norm প্রতি স্টেপে বাড়তি ডিকোয়ান্টাইজেশন ও মেমোরি খরচ করে | `peft >= 0.11.0` ব্যবহার করুন, Batch Size কমিয়ে `gradient_accumulation_steps` বাড়ান, অথবা সীমিত T4 VRAM-এ সাধারণ QLoRA ব্যবহার করুন। |
| **IA3-তে `feedforward_modules` না দেওয়া** | FFN লেয়ারের ইনপুট রিস্কেল না হয়ে আউটপুট রিস্কেল হয়ে ভুল শেপ বা দুর্বল পারফরম্যান্স দেয় | `target_modules`-এ থাকা FFN মডিউলগুলো (যেমন `"down_proj"`) অবশ্যই `feedforward_modules`-এ উল্লেখ করুন। |
| **Llama 3 / Mistral-এ BitFit চালিয়ে `0 trainable params` এরর** | ওই মডেলগুলোতে Linear লেয়ারে `bias=False` থাকে | BitFit চালানোর আগে স্ক্রিপ্ট দিয়ে `bias` টেনসর আছে কিনা যাচাই করুন; না থাকলে IA3 বা LoRA (`r=4`) ব্যবহার করুন। |
| **Prompt/Prefix Tuning-এ লার্নিং রেট `2e-4` দেওয়া** | Soft Prompt মেথডগুলো LoRA-র মতো ছোট LR-এ শেখে না | Prompt/Prefix/IA3-তে সাধারণত অনেক বড় Learning Rate (যেমন `3e-3` থেকে `3e-2`, IA3-তে `1e-3`–`5e-3`) প্রয়োজন হয়। |

---

## 11.11 Experiment

`ch11_compare_peft_methods.py` স্ক্রিপ্টে দুটি ছোট পরিবর্তন করে ফলাফল তুলনা করুন:
1. `PrefixTuningConfig`-এ `prefix_projection=False` করে রান করুন। দেখবেন Trainable Params প্রায় **১০ গুণ কমে** গেছে (কারণ 2-layer MLP প্রজেকশন নেটওয়ার্ক বাদ পড়েছে), যদিও বাস্তব ট্রেনিংয়ে `prefix_projection=True` ছাড়া কনভার্জেন্স স্থির রাখা কঠিন।
2. `LoRA` এবং `DoRA`-র `r=16` কমিয়ে `r=4` করুন। দেখবেন LoRA-র প্যারামিটার `4×` কমে `~7.48M` হয়ে গেছে, আর DoRA-র অতিরিক্ত Magnitude ভেক্টর (`~0.90M`) তখনো স্থির রয়েছে — এ কারণেই খুব কম Rank (`r=4` বা `r=8`)-এ DoRA-র পারফরম্যান্সের ব্যবধান সবচেয়ে বেশি চোখে পড়ে!

---

## 11.12 Checkpoint

- [ ] DoRA কীভাবে Magnitude (`m`) ও Direction (`V + BA`)-কে আলাদা করে এবং এর ট্রেনিং বনাম ইনফারেন্স ট্রেড-অফ কী?
- [ ] IA3 কীভাবে কেবল তিনটি স্কেলিং ভেক্টর (`l_k`, `l_v`, `l_ff`) দিয়ে কাজ করে?
- [ ] Prompt Tuning, Prefix Tuning এবং P-Tuning-এর মূল স্থাপত্যগত পার্থক্য কী?
- [ ] কেন Adapter Tuning বেস ওয়েটে Merge করা যায় না, কিন্তু LoRA, DoRA এবং IA3 করা যায়?
- [ ] একটি প্রদত্ত ডেটা সাইজ, VRAM এবং Latency বাজেট দেখে আপনি কি সঠিক PEFT মেথড বাছাই করতে পারবেন?

---

## 11.13 Chapter Summary

- **Part III (Math & PEFT)** এ আমরা দেখলাম যে ফুল ফাইন-টিউনিংয়ের বাইরেও প্যারামিটার-এফিশিয়েন্ট অ্যাডাপ্টেশনের একটি সমৃদ্ধ ইকোসিস্টেম রয়েছে।
- **DoRA** ওয়েটকে Magnitude ও Direction-এ ভাগ করে LoRA-র কোয়ালিটি আরও বাড়ায় (Zero Inference Latency, তবে ট্রেনিং ১৫–৩০% ধীর)।
- **IA3** ও **BitFit** অতি-ক্ষুদ্র প্যারামিটার বাজেটে (`< 0.1%`) Few-shot বা হালকা অ্যাডাপ্টেশনের জন্য উপযোগী।
- **Prompt Tuning, Prefix Tuning ও P-Tuning** বেস ওয়েট অপরিবর্তিত রেখে ভার্চুয়াল সফট টোকেন শেখে — Multi-tenant সার্ভিংয়ে দারুণ, তবে Context Window খরচ করে এবং Merge করা যায় না।
- **Adapter Tuning** Non-linear Bottleneck যোগ করে, কিন্তু Merge না হওয়ায় ইনফারেন্সে ৫–১৫% বাড়তি Latency তৈরি করে।
- প্রোডাকশনে শুরু করার জন্য **LoRA / QLoRA** সেরা ডিফল্ট; এরপর প্রয়োজনভেদে **DoRA** (অধিক নির্ভুলতা) বা **IA3** (Few-shot / অতি-ক্ষুদ্র অ্যাডাপ্টার) বেছে নিন।

**পরবর্তী ধাপ (Part IV শুরু):** গণিত ও PEFT আর্কিটেকচার এখন আমাদের সম্পূর্ণ আয়ত্তে! কিন্তু সবচেয়ে ভালো QLoRA বা DoRA-ও ব্যর্থ হয় যদি আপনার **ডেটা** খারাপ হয়। তাই **Part IV: Fine-Tuning Data Engineering**-এর প্রথম অধ্যায় **Chapter 12: Dataset Preparation**-এ আমরা শিখব ডেটা কালেকশন, ক্লিনিং, ডিডুপ্লিকেশন, নরমালাইজেশন, ডেটা লিকেজ প্রতিরোধ, প্রাইভেসি/লাইসেন্সিং এবং সিন্থেটিক ডেটার সীমাবদ্ধতা।

---

## 11.14 Additional Resources

- **DoRA Paper:** Liu et al. (2024), [*DoRA: Weight-Decomposed Low-Rank Adaptation*](https://arxiv.org/abs/2402.09353)
- **IA3 Paper:** Liu et al. (2022), [*Few-Shot Parameter-Efficient Fine-Tuning is Better and Cheaper than In-Context Learning*](https://arxiv.org/abs/2205.05638)
- **BitFit Paper:** Ben Zaken et al. (2022), [*BitFit: Simple Parameter-efficient Fine-tuning for Transformer-based Masked Language-models*](https://arxiv.org/abs/2106.10199)
- **Prompt Tuning & Prefix Tuning Papers:** Lester et al. (2021), [*The Power of Scale for Parameter-Efficient Prompt Tuning*](https://arxiv.org/abs/2104.08691) এবং Li & Liang (2021), [*Prefix-Tuning: Optimizing Continuous Prompts for Generation*](https://arxiv.org/abs/2101.00190)
- **P-Tuning v2 & Adapter Papers:** Liu et al. (2022), [*P-Tuning v2*](https://arxiv.org/abs/2110.07602) এবং Houlsby et al. (2019), [*Parameter-Efficient Transfer Learning for NLP*](https://arxiv.org/abs/1902.00751)
- **Official Docs:** [Hugging Face PEFT Conceptual Guides (LoRA, DoRA, IA3, Soft Prompts)](https://huggingface.co/docs/peft/conceptual_guides/adapter)
