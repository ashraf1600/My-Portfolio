---
title: "Chapter 1: Introduction to Large Language Models"
description: "Large Language Model (LLM) কী, কীভাবে টেক্সট জেনারেট করে, Tokenization, Vocabulary, Embeddings, Parameters, Context Window, Transformer Architecture, Causal Language Modeling এবং Pre-training এর সম্পূর্ণ বাংলা ব্যাখ্যা।"
head:
  - - meta
    - name: keywords
      content: introduction to llm bangla, transformer architecture bangla, next token prediction, causal language modeling, tokenization embeddings bangla, llm fine-tuning chapter 1
---

# Chapter 1: Introduction to Large Language Models

## 1.1 Introduction

Fine-Tuning শেখার সবচেয়ে বড় ভুল হলো, একটি Large Language Model (LLM) ভেতরে কীভাবে কাজ করে তা না বুঝেই সরাসরি ট্রেনিং কোড চালিয়ে দেওয়া। যখন আপনি কোনো মডেলকে `LoRA` বা `QLoRA` দিয়ে ফাইন-টিউন করবেন, তখন আপনাকে `target_modules`, `max_seq_length`, `vocab_size`, `embedding`, এবং `causal attention mask` এর মতো প্যারামিটার কনফিগার করতে হবে। মডেলের মূল গঠন স্পষ্ট না থাকলে এই কনফিগারেশনগুলো কেবল মুখস্থ কোড হয়ে থাকে এবং কোনো এরর হলে ডিবাগ করা অসম্ভব হয়ে পড়ে।

এই অধ্যায়ে আমরা একদম প্রথম নীতি (First Principles) থেকে বুঝব একটি LLM আসলে কী, এটি কীভাবে একের পর এক শব্দ তৈরি করে, Transformer আর্কিটেকচারের ভেতরে কী ঘটে, এবং Pre-training কীভাবে একটি সাধারণ নিউরাল নেটওয়ার্ককে ভাষার জটিল প্যাটার্ন বুঝতে শেখায়। এই ভিত্তি আপনার পুরো ৩২ চ্যাপ্টারের Fine-Tuning যাত্রার মেরুদণ্ড হিসেবে কাজ করবে।

---

## 1.2 Learning Objectives

এই অধ্যায় শেষে আপনি পারবেন:

- **Explain** একটি Large Language Model কী এবং এটি কীভাবে Autoregressive প্রক্রিয়ায় ধাপে ধাপে টেক্সট জেনারেট করে।
- **Distinguish** Tokens, Tokenization, Vocabulary, Embeddings, Parameters এবং Context Window এর ভূমিকা ও পারস্পরিক সম্পর্ক।
- **Compare** Encoder-only, Decoder-only এবং Encoder-Decoder Transformer আর্কিটেকচার এবং প্রতিটির উপযুক্ত ব্যবহার ক্ষেত্র।
- **Analyze** GPT-style Causal Language Modeling ও Next-Token Prediction এর গাণিতিক প্রক্রিয়া (Logits, Softmax এবং Probability Distribution)।
- **Implement** PyTorch ও Hugging Face `transformers` ব্যবহার করে `Qwen2.5-3B-Instruct` টোকেনাইজার ও নেক্সট-টোকেন প্রেডিকশন পাইপলাইন পরীক্ষা করা।

---

## 1.3 Understanding the Concept

### Large Language Model (LLM) কী?

**Large Language Model (LLM)** হলো একটি গভীর নিউরাল নেটওয়ার্ক (Deep Neural Network), যা সাধারণত Transformer আর্কিটেকচারের ওপর ভিত্তি করে তৈরি এবং বিপুল পরিমাণ টেক্সট ডেটার ওপর প্রশিক্ষিত। "Large" শব্দটি মূলত দুটি বিষয়কে নির্দেশ করে: মডেলের বিশাল সংখ্যক **Parameters** (কয়েক বিলিয়ন থেকে কয়েকশ বিলিয়ন) এবং বিশাল **Training Corpus** (কয়েক ট্রিলিয়ন টোকেন)।

সহজ ভাষায়, একটি LLM কোনো স্ট্যাটিক ডেটাবেজ নয় যেখানে উত্তরগুলো আগে থেকেই লেখা থাকে। বরং এটি একটি **Probabilistic Language Engine**, যা পূর্ববর্তী টেক্সট দেখে পরবর্তী সবচেয়ে সম্ভাব্য অংশটি গাণিতিকভাবে অনুমান (predict) করে।

### LLM কেন প্রয়োজন?

আগের প্রজন্মের NLP সিস্টেমে প্রতিটি কাজের জন্য আলাদা আলাদা মডেল বানাতে হতো। যেমন: Sentiment Analysis এর জন্য একটি মডেল, Translation এর জন্য আরেকটি, আর Summarization এর জন্য তৃতীয় একটি মডেল।

```text
আগের প্রথাগত NLP (Task-Specific Models):
  Sentiment Model   -> শুধু পজিটিভ/নেগেটিভ বলতে পারে
  Translation Model -> শুধু অনুবাদ করতে পারে
  NER Model         -> শুধু নাম/স্থান শনাক্ত করতে পারে

আধুনিক LLM (General-Purpose Foundation Model):
  একটি একক প্রি-ট্রেইন্ড মডেল -> প্রশ্নোত্তর, কোড লেখা, অনুবাদ,
  সারাংশ তৈরি, এবং Fine-Tuning এর মাধ্যমে যেকোনো বিশেষ ডোমেইনে অভিযোজন
```

### বাস্তব জীবনের উপমা (Real-World Analogy)

একজন অভিজ্ঞ সম্পাদককে (Editor) কল্পনা করুন, যিনি জীবনের ৪০ বছরে কয়েক লক্ষ বই, গবেষণা প্রবন্ধ, সংবাদপত্র এবং প্রোগ্রামিং ম্যানুয়াল পড়েছেন। আপনি যদি তাঁর সামনে একটি অসমাপ্ত বাক্য রাখেন: *"বাংলাদেশের রাজধানী হলো..."*, তবে তিনি কোনো ডিকশনারি না খুলেই তাৎক্ষণিক বলে দেবেন পরের শব্দটি *"ঢাকা"* হওয়ার সম্ভাবনা সবচেয়ে বেশি।

একটি LLM ঠিক একইভাবে কাজ করে। তবে একজন মানুষের মস্তিষ্কের জায়গায় এখানে থাকে কোটি কোটি সংখ্যাসূচক **Weights**, যা বিশাল টেক্সট পড়ে ভাষার ব্যাকরণ, যুক্তি, কনটেক্সট এবং তথ্যের পরিসংখ্যানগত সম্পর্ক নিজের মধ্যে সংরক্ষণ করে নেয়।

---

### একটি LLM কীভাবে টেক্সট জেনারেট করে? (Autoregressive Generation)

LLM কখনোই পুরো অনুচ্ছেদ বা পুরো উত্তর একবারে তৈরি করে না। এটি **এক সময়ে মাত্র একটি Token** তৈরি করে, সেই নতুন টোকেনটিকে ইনপুটের শেষে যুক্ত করে, এবং পুরো সিকোয়েন্সটি আবার মডেলের ভেতর দিয়ে পাঠিয়ে পরবর্তী টোকেন অনুমান করে। এই লুপকে বলা হয় **Autoregressive Generation**।

```text
Step 1: Input = ["Fine-Tuning", "হলো"]       -> Model predicts: "একটি"
Step 2: Input = ["Fine-Tuning", "হলো", "একটি"] -> Model predicts: "প্রক্রিয়া"
Step 3: Input = ["Fine-Tuning", "হলো", "একটি", "প্রক্রিয়া"] -> Model predicts: "<EOS>" (Stop)
```

এই লুপ তখনই থামে যখন মডেল একটি বিশেষ **End-of-Sequence (`<EOS>`)** টোকেন জেনারেট করে অথবা নির্ধারিত `max_new_tokens` সীমায় পৌঁছে যায়।

---

### মূল বিল্ডিং ব্লকসমূহ (Core Building Blocks)

#### ১. Tokens, Tokenization এবং Vocabulary

কম্পিউটার সরাসরি অক্ষর বা বাংলা/ইংরেজি শব্দ বোঝে না; এটি কেবল সংখ্যা বোঝে। **Tokenization** হলো ইনপুট টেক্সটকে ছোট ছোট অর্থপূর্ণ ইউনিটে ভাগ করার প্রক্রিয়া, আর প্রতিটি ইউনিটকে বলে **Token**। একটি Token একটি সম্পূর্ণ শব্দ, শব্দের অংশ (subword), বিরামচিহ্ন, অথবা একটি স্পেসও হতে পারে।

মডেল যে নির্দিষ্ট সংখ্যক ইউনিক টোকেন চেনে, তাদের সম্পূর্ণ তালিকাকে বলে **Vocabulary** (`V`)। প্রতিটি টোকেনের একটি নির্দিষ্ট পূর্ণসংখ্যা আইডি (**Token ID**) থাকে। উদাহরণস্বরূপ, `Qwen2.5` ফ্যামিলির মডেলের Vocabulary আকার প্রায় `151,936` টোকেন।

::: warning বাংলা টেক্সটে Token Fertility সতর্কতা
অনেক ইংরেজি-কেন্দ্রিক টোকেনাইজারে একটি ইংরেজি শব্দ সাধারণত ১টি টোকেন নেয়, কিন্তু একটি বাংলা শব্দ ২ থেকে ৪টি টোকেনে ভেঙে যেতে পারে। একে **High Token Fertility** বলে। এর ফলে বাংলা টেক্সটে Context Window দ্রুত ভরে যায় এবং Fine-Tuning এ মেমোরি ও সময় বেশি লাগে। Chapter 14-এ আমরা এটি কোডসহ গভীরভাবে বিশ্লেষণ করব।
:::

#### ২. Embeddings (Vector Representations)

একটি Token ID (যেমন `4521`) কেবল একটি ক্রমিক নম্বর; এর নিজের কোনো গাণিতিক অর্থ নেই। উদাহরণস্বরূপ, Token ID `100` আর `101` এর অর্থ যে কাছাকাছি, এমন কোনো নিশ্চয়তা নেই।

তাই মডেল প্রতিটি Token ID কে একটি **Embedding Lookup Table** (`E`, যার আকার `V × d_model`) এর মাধ্যমে একটি ঘন ভেক্টরে (Dense Vector) রূপান্তর করে। যেমন `Qwen2.5-3B` মডেলে প্রতিটি টোকেন `d_model = 2048` দৈর্ঘ্যের একটি ফ্লোটিং-পয়েন্ট সংখ্যার ভেক্টরে রূপান্তরিত হয়। এই ভেক্টর স্পেসে অর্থগতভাবে কাছাকাছি শব্দগুলো (যেমন `"model"` ও `"network"`) জ্যামিতিকভাবে কাছাকাছি অবস্থান করে।

#### ৩. Parameters এবং Model Weights

**Parameters** হলো নিউরাল নেটওয়ার্কের ভেতরে থাকা সেই সব শিক্ষণীয় সংখ্যা (**Weights** এবং **Biases**), যেগুলো ট্রেনিংয়ের সময় আপডেট হয়। যখন আমরা বলি `Qwen2.5-3B` একটি ৩ বিলিয়ন (3B) প্যারামিটারের মডেল, তার মানে এর Embedding, Attention Projection, Feed-Forward Network এবং Output Head এর সব ম্যাট্রিক্স মিলিয়ে মোট প্রায় ৩ বিলিয়ন ফ্লোটিং-পয়েন্ট সংখ্যা রয়েছে।

প্রতিটি প্যারামিটার যদি `16-bit` (`BF16`/`FP16`, অর্থাৎ ২ বাইট) ফরম্যাটে মেমোরিতে রাখা হয়, তবে শুধু মডেলের ওয়েট লোড করতেই লাগবে:

```text
3,000,000,000 parameters × 2 bytes ≈ 6.0 GB VRAM (শুধু ওয়েটের জন্য)
```

এই হিসাবটি মনে রাখা অত্যন্ত জরুরি, কারণ Chapter 8 ও 10-এ আমরা দেখব Full Fine-Tuning এর তুলনায় LoRA ও QLoRA কীভাবে এই মেমোরি চাহিদা নাটকীয়ভাবে কমিয়ে আনে।

#### ৪. Context Window

**Context Window** হলো সর্বোচ্চ কতগুলো টোকেন (Input Prompt + Generated Output মিলে) একটি মডেল একবারে দেখতে এবং প্রক্রিয়াকরণ করতে পারে। যেমন: `4,096`, `8,192`, `32,768` বা `128,000` টোকেন।

Context Window সীমাহীন নয়, কারণ স্ট্যান্ডার্ড Self-Attention মেকানিজমে প্রতিটি টোকেনকে অন্য সব টোকেনের সাথে তুলনা করতে হয়। ফলে সিকোয়েন্সের দৈর্ঘ্য `L` হলে Attention স্কোর ম্যাট্রিক্সের আকার হয় `L × L` (অর্থাৎ `O(L²)` মেমোরি ও কম্পিউট খরচ)। Context যত বড় হয়, GPU মেমোরি এবং ইনফারেন্স লেটেন্সি তত দ্রুত বাড়ে।

---

### Transformer Architecture এর ৩টি ধরন

২০১৭ সালে *"Attention Is All You Need"* (Vaswani et al.) পেপারে Transformer আর্কিটেকচার প্রথম প্রকাশিত হয়। মূল Transformer-এ দুটি অংশ ছিল: **Encoder** (ইনপুটকে দ্বিমুখীভাবে বোঝার জন্য) এবং **Decoder** (ধারাবাহিকভাবে আউটপুট জেনারেট করার জন্য)। পরবর্তীতে কাজের ধরন অনুযায়ী তিনটি প্রধান আর্কিটেকচার তৈরি হয়েছে:

| আর্কিটেকচার ধরন | Attention ধরন | জনপ্রিয় উদাহরণ | প্রধান ব্যবহার |
|---|---|---|---|
| **Encoder-Only** | Bidirectional (বামের ও ডানের সব টোকেন দেখে) | BERT, RoBERTa, DeBERTa | Text Classification, NER, Embeddings, Reranking |
| **Decoder-Only** | Causal / Unidirectional (শুধু আগের টোকেন দেখে) | GPT-4, Llama 3, Qwen2.5, Gemma 2, Mistral | Chatbots, Code Generation, Reasoning, General LLM Fine-Tuning |
| **Encoder-Decoder** | Encoder এ Bidirectional + Decoder এ Causal ও Cross-Attention | T5, Flan-T5, BART, mT5 | Machine Translation, Summarization, Seq2Seq Tasks |

::: tip কেন আধুনিক LLM প্রায় সবই Decoder-Only?
Decoder-only মডেলগুলোতে কোনো আলাদা Encoder-Decoder বিভাজন নেই। একই Next-Token Prediction অবজেক্টিভ ব্যবহার করে এগুলো ট্রিলিয়ন টোকেনে অত্যন্ত দক্ষভাবে স্কেল (scale) করা যায়, KV-Cache অপ্টিমাইজেশন সহজ হয়, এবং প্রম্পট বা ইনস্ট্রাকশন ফলো করার ক্ষমতা অসাধারণ। এই পুরো Fine-Tuning সিরিজে আমাদের মূল ফোকাস থাকবে **Decoder-Only (GPT-style)** মডেলগুলোর ওপর।
:::

---

### GPT-Style Causal Language Modeling ও Pre-training Intuition

**Causal Language Modeling (CLM)** এর মূল নিয়ম হলো: মডেল `t` নম্বর অবস্থানে দাঁড়িয়ে পরবর্তী টোকেন অনুমান করার সময় **কেবল আগের টোকেনগুলো (`1` থেকে `t`) দেখতে পারবে**, ভবিষ্যতের (`t+1` থেকে `L`) কোনো টোকেন দেখতে পারবে না। এটি নিশ্চিত করার জন্য Self-Attention ম্যাট্রিক্সের ওপরের ত্রিভুজাকার অংশে `-∞` (নেগেটিভ ইনফিনিটি) বসিয়ে **Causal Mask** প্রয়োগ করা হয়, যাতে Softmax এর পর ভবিষ্যতের টোকেনগুলোর গুরুত্ব শূন্য (`0.0`) হয়ে যায়।

```text
Causal Attention Mask (বাক্য: "AI | learns | fast"):

              AI    learns   fast
AI        [  1       0        0  ]   <- শুধু "AI" দেখতে পারে
learns    [  1       1        0  ]   <- "AI", "learns" দেখতে পারে
fast      [  1       1        1  ]   <- সব আগের টোকেন দেখতে পারে
```

#### Pre-training কীভাবে বুদ্ধিমত্তা তৈরি করে? (Intuition)

প্রথম দর্শনে মনে হতে পারে, "শুধু পরের শব্দ অনুমান করে একটি মডেল কীভাবে কোডিং, অঙ্ক বা যুক্তি শেখে?"

একটি উদাহরণ ভাবুন। ইন্টারনেটের একটি প্রবন্ধে লেখা আছে:
*"একটি ত্রিভুজের দুই কোণ ৬০° এবং ৫০° হলে তৃতীয় কোণ হবে..."*

এই বাক্যের পরের টোকেন `"৭০°"` নির্ভুলভাবে অনুমান করতে হলে মডেলকে কেবল শব্দের বানান জানলে চলবে না; তাকে জ্যামিতির নিয়ম (`180 - 60 - 50 = 70`) ভেতরের ওয়েটে শিখে নিতে হবে। একইভাবে কোটি কোটি Python কোড, বই এবং নিবন্ধের ওপর ট্রিলিয়ন বার পরবর্তী টোকেন অনুমান করতে গিয়ে মডেল বাধ্য হয় ব্যাকরণ, ফ্যাক্ট, কোড সিনট্যাক্স এবং ধাপে ধাপে যুক্তি (reasoning patterns) নিজের প্যারামিটারে এনকোড করতে। এটিই **Pre-training** এর মূল শক্তি।

---

### সুবিধা, সীমাবদ্ধতা ও কখন ব্যবহার করবেন

- **সুবিধা:** একটি ফাউন্ডেশন মডেল দিয়েই বহুবিধ ভাষা ও কোডিং কাজ করা যায়; নতুন টাস্কে শূন্য থেকে ট্রেনিং না করে অল্প ডেটায় Fine-Tuning করা যায়।
- **সীমাবদ্ধতা:** প্রি-ট্রেইন্ড মডেল সত্য-মিথ্যা যাচাই করে না (Hallucination ঝুঁকি), নির্দিষ্ট তারিখের পরের তথ্য জানে না (Knowledge Cutoff), এবং বড় মডেল চালাতে উল্লেখযোগ্য GPU VRAM ও ইনফারেন্স খরচ লাগে।
- **কখন LLM ব্যবহার করবেন:** আনস্ট্রাকচার্ড টেক্সট বোঝা, জেনারেটিভ রাইটিং, কোড অ্যাসিস্ট্যান্স, সংলাপ বা ডোমেইন-স্পেসিফিক রিজনিংয়ের ক্ষেত্রে। কিন্তু আপনার ডেটা যদি সাধারণ ট্যাবুলার (যেমন বাড়ির দাম বা ফ্রড স্কোর প্রেডিকশন) হয়, তবে LLM এর বদলে XGBoost বা LightGBM অনেক বেশি দ্রুত, সাশ্রয়ী এবং নির্ভুল।

---

## 1.4 Architecture or Workflow

নিচের Mermaid ডায়াগ্রামটি একটি **Decoder-Only Transformer LLM** এর ভেতরে ইনপুট টেক্সট থেকে শুরু করে পরবর্তী টোকেন জেনারেট হওয়ার সম্পূর্ণ ফরওয়ার্ড পাস (Forward Pass) দেখায়:

```mermaid
flowchart TD
    A["Input Text<br/>(যেমন: 'Fine-Tuning হলো')"] --> B["Tokenizer<br/>Token IDs: [18412, 912, 48210]"]
    B --> C["Token Embedding Lookup<br/>Shape: (Seq_Len, d_model)"]
    C --> D["Positional Encoding (RoPE)<br/>টোকেনের অবস্থান তথ্য যুক্ত করা"]
    D --> E

    subgraph Block["Transformer Decoder Block (× N Layers)"]
        E["RMSNorm / LayerNorm"] --> F["Masked Multi-Head Self-Attention<br/>(Causal Mask: ভবিষ্যৎ টোকেন লুকানো)"]
        F --> G["Residual Connection (+)"]
        G --> H["RMSNorm / LayerNorm"]
        H --> I["Feed-Forward Network (SwiGLU MLP)<br/>তথ্য প্রক্রিয়াকরণ ও নন-লিনিয়ারিটি"]
        I --> J["Residual Connection (+)"]
    end

    J --> K["Final Normalization"]
    K --> L["LM Head (Linear Projection)<br/>d_model -> Vocabulary Size (V)"]
    L --> M["Logits (Raw Scores for all V tokens)"]
    M --> N["Softmax -> Probability Distribution"]
    N --> O["Decoding (Greedy / Sampling)<br/>Next Token Selected"]
    O -.->|"Autoregressive Loop<br/>নতুন টোকেন ইনপুটে যোগ"| A
```

**ডায়াগ্রাম ব্যাখ্যা:** ইনপুট টেক্সট প্রথমে Tokenizer দিয়ে Token ID তে রূপান্তরিত হয়ে Embedding ভেক্টর ও পজিশনাল তথ্য (আধুনিক মডেল যেমন Qwen2.5 ও Llama 3-এ `RoPE`) পায়। এরপর ভেক্টরগুলো `N` সংখ্যক Decoder লেয়ারের (যেমন `Qwen2.5-3B` এ ৩৬টি লেয়ার) ভেতর দিয়ে যায়, যেখানে প্রতিটি লেয়ারে **Masked Self-Attention** পূর্ববর্তী টোকেনগুলোর মধ্য থেকে প্রাসঙ্গিক কনটেক্সট সংগ্রহ করে এবং **Feed-Forward Network (MLP)** সেই তথ্যকে রূপান্তর করে। সবশেষে **LM Head** শেষ টোকেনের হিডেন ভেক্টরকে পুরো Vocabulary সাইজে প্রজেক্ট করে `Logits` তৈরি করে, যা Softmax হয়ে পরবর্তী টোকেনের সম্ভাবনা দেয়।

---

## 1.5 Mathematical Foundation

একটি Decoder-only LLM এর মূল গাণিতিক লক্ষ্য হলো একটি টোকেন সিকোয়েন্স `X = (x₁, x₂, ..., xₜ)` এর যৌথ সম্ভাবনা (Joint Probability) মডেল করা। সম্ভাব্যতার Chain Rule অনুযায়ী একে প্রতিটি ধাপের শর্তাধীন সম্ভাবনার গুণফল হিসেবে লেখা যায়:

```text
P(x₁, x₂, ..., xₜ) = ∏_{t=1}^{T} P(xₜ | x₁, x₂, ..., xₜ₋₁)
```

এখানে প্রতিটি ভ্যারিয়েবলের অর্থ:
- `T`: সিকোয়েন্সের মোট টোকেন সংখ্যা।
- `xₜ`: `t` নম্বর অবস্থানের টোকেন।
- `x₁, ..., xₜ₋₁` (সংক্ষেপে `x_{<t}`): `t` এর আগের সব কনটেক্সট টোকেন।

### Logits থেকে Probability (Softmax) — ছোট নিউমেরিক্যাল উদাহরণ

ধরুন একটি ক্ষুদ্র মডেলের Vocabulary-তে মাত্র ৩টি টোকেন আছে: `["ঢাকা", "চট্টগ্রাম", "আকাশ"]`। ইনপুট `"বাংলাদেশের রাজধানী হলো"` দেওয়ার পর মডেলের **LM Head** এই ৩টি টোকেনের জন্য নিচের কাঁচা স্কোর (**Logits**, `z`) তৈরি করল:

```text
z = [ 4.0,  2.0,  0.0 ]
      ঢাকা  চট্টগ্রাম আকাশ
```

Softmax ফাংশন এই Logits কে সম্ভাব্যতায় রূপান্তর করে (যাদের যোগফল সর্বদা `1.0`):

```text
Softmax(zᵢ) = exp(zᵢ) / ∑ⱼ exp(zⱼ)

exp(4.0) ≈ 54.60
exp(2.0) ≈  7.39
exp(0.0) =  1.00
যোগফল    = 62.99

P("ঢাকা")     = 54.60 / 62.99 ≈ 0.8668  (86.68%)
P("চট্টগ্রাম") =  7.39 / 62.99 ≈ 0.1173  (11.73%)
P("আকাশ")     =  1.00 / 62.99 ≈ 0.0159  ( 1.59%)
```

মডেল এখানে `"ঢাকা"` টোকেনকে `86.68%` সম্ভাবনা দিচ্ছে। আর ট্রেনিংয়ের সময় সঠিক উত্তর `"ঢাকা"` হলে মডেল কতটা ভুল করল তা মাপা হয় **Negative Log-Likelihood (Cross-Entropy Loss)** দিয়ে:

```text
Loss = -ln(P(সঠিক টোকেন)) = -ln(0.8668) ≈ 0.143
```

যদি মডেল `"ঢাকা"` কে মাত্র `0.10` সম্ভাবনা দিত, তবে Loss হতো `-ln(0.10) ≈ 2.303` (অনেক বড় পেনাল্টি)। Pre-training এবং Fine-Tuning উভয় ক্ষেত্রেই মডেলের মূল কাজ হলো এই Loss যতটা সম্ভব কমিয়ে আনা। Chapter 7-এ আমরা Backpropagation ও Gradient Descent দিয়ে কীভাবে এই Loss কমানো হয় তা বিস্তারিত দেখব।

---

## 1.6 Practical Implementation

এখন আমরা বাস্তবে Python ব্যবহার করে আমাদের সিরিজের প্রাইমারি মডেল **`Qwen/Qwen2.5-3B-Instruct`** এর টোকেনাইজার, বাংলা বনাম ইংরেজি টোকেন সংখ্যা, মডেলের প্যারামিটার গণনা এবং সত্যিকারের **Next-Token Prediction Probabilities** পর্যবেক্ষণ করব।

প্রথমে প্রয়োজনীয় লাইব্রেরি ইনস্টল করুন (Python 3.10+ এবং PyTorch 2.2+ রেকমেন্ডেড):

```bash
pip install -U torch transformers>=4.46.0 accelerate
```

এবার নিচের কোডটি `nextgen-ft-lab/ch01_inspect_llm.py` নামে সেভ করুন:

```python
# nextgen-ft-lab/ch01_inspect_llm.py
import torch
from transformers import AutoTokenizer, AutoModelForCausalLM

MODEL_ID = "Qwen/Qwen2.5-3B-Instruct"

# ১. টোকেনাইজার লোড করা (CPU-তেও দ্রুত চলে)
tokenizer = AutoTokenizer.from_pretrained(MODEL_ID)

print(f"Vocabulary Size: {tokenizer.vocab_size:,}")
print(f"EOS Token: {tokenizer.eos_token!r} (ID: {tokenizer.eos_token_id})")

# ২. ইংরেজি বনাম বাংলা টোকেনাইজেশন তুলনা
en_text = "Fine-Tuning adapts a pre-trained LLM."
bn_text = "Fine-Tuning একটি pre-trained LLM-কে নির্দিষ্ট কাজের জন্য তৈরি করে।"

en_ids = tokenizer.encode(en_text, add_special_tokens=False)
bn_ids = tokenizer.encode(bn_text, add_special_tokens=False)

print(f"\nEnglish tokens ({len(en_ids)}): {[tokenizer.decode([i]) for i in en_ids]}")
print(f"Bangla  tokens ({len(bn_ids)}): {[tokenizer.decode([i]) for i in bn_ids]}")

# ৩. মডেল লোড করা (GPU থাকলে BF16/FP16, না থাকলে CPU-তে FP32)
device = "cuda" if torch.cuda.is_available() else "cpu"
dtype = torch.bfloat16 if (device == "cuda" and torch.cuda.is_bf16_supported()) else torch.float32

print(f"\nLoading {MODEL_ID} on {device} ({dtype})...")
model = AutoModelForCausalLM.from_pretrained(
    MODEL_ID,
    torch_dtype=dtype,
    device_map="auto" if device == "cuda" else None,
)
model.eval()

# ৪. আর্কিটেকচার ও প্যারামিটার গণনা
total_params = sum(p.numel() for p in model.parameters())
config = model.config
print(f"Total Parameters : {total_params:,} ({total_params / 1e9:.2f}B)")
print(f"Hidden Size (d)  : {config.hidden_size}")
print(f"Decoder Layers   : {config.num_hidden_layers}")
print(f"Attention Heads  : {config.num_attention_heads}")
print(f"Context Window   : {config.max_position_embeddings:,} tokens")

# ৫. হাতে-কলমে Next-Token Prediction (Logits -> Softmax -> Top-5)
prompt = "The capital of Bangladesh is"
inputs = tokenizer(prompt, return_tensors="pt").to(model.device)

with torch.no_grad():
    outputs = model(**inputs)

# outputs.logits shape: (batch_size=1, seq_len, vocab_size)
# আমরা কেবল শেষ টোকেনের পরের প্রেডিকশন নেব
next_token_logits = outputs.logits[0, -1, :]
probs = torch.softmax(next_token_logits.float(), dim=-1)

top_probs, top_ids = torch.topk(probs, k=5)

print(f"\nPrompt: {prompt!r}")
print("Top-5 Next Token Predictions:")
for rank, (prob, tid) in enumerate(zip(top_probs, top_ids), start=1):
    token_str = tokenizer.decode([tid.item()])
    print(f"  {rank}. {token_str!r:<15} | ID: {tid.item():<7} | Prob: {prob.item()*100:.2f}%")
```

::: info হার্ডওয়্যার নোট
এই স্ক্রিপ্টের ১ ও ২ নম্বর অংশ (Tokenization) যেকোনো সাধারণ CPU ল্যাপটপে ১ সেকেন্ডেই চলবে। তবে ৩ থেকে ৫ নম্বর অংশে পুরো `3B` মডেল লোড করতে ~6 GB GPU VRAM (যেমন ফ্রি Google Colab T4 16GB) অথবা ~12 GB System RAM (CPU মোডে) প্রয়োজন হবে। আপনার মেশিনে RAM কম থাকলে কেবল শেখার জন্য `MODEL_ID = "Qwen/Qwen2.5-0.5B-Instruct"` ব্যবহার করে একই এক্সপেরিমেন্ট চালাতে পারেন।
:::

---

## 1.7 Understanding the Code

কোডের গুরুত্বপূর্ণ অংশগুলো কেন এভাবে লেখা হয়েছে তা ধাপে ধাপে বুঝে নিই:

- `AutoTokenizer.from_pretrained(MODEL_ID)`: প্রতিটি মডেলের নিজস্ব Vocabulary এবং Tokenization রুলস থাকে। `AutoTokenizer` সরাসরি সেই মডেলের সঠিক টোকেনাইজার লোড করে; কখনোই এক মডেলের টোকেনাইজার দিয়ে অন্য মডেল চালানো উচিত নয়।
- `add_special_tokens=False`: শুধু মূল টেক্সটটি কয়টি টোকেনে ভাঙছে তা নির্ভুলভাবে দেখার জন্য স্পেশাল টোকেন বাদ দেওয়া হয়েছে।
- `model.eval()` এবং `with torch.no_grad()`: ইনফারেন্সের সময় আমাদের গ্রেডিয়েন্ট সংরক্ষণের প্রয়োজন নেই। `torch.no_grad()` ব্যবহার করলে বিশাল মেমোরি সাশ্রয় হয় এবং ফরওয়ার্ড পাস দ্রুত হয়।
- `outputs.logits[0, -1, :]`: মডেলের আউটপুট `logits` এর আকার `(batch_size, seq_len, vocab_size)`। `0` মানে প্রথম ব্যাচ আইটেম, `-1` মানে ইনপুট সিকোয়েন্সের **সর্বশেষ টোকেন পজিশন**, আর `:` মানে পুরো Vocabulary এর প্রতিটি টোকেনের স্কোর।
- `.float()` এর পর `torch.softmax(...)`: `bfloat16`/`float16` এ Softmax করার সময় নিউমেরিক্যাল প্রিসিশন লস এড়াতে আগে `float32` তে রূপান্তর করে নেওয়া একটি প্রোডাকশন বেস্ট প্র্যাকটিস।

---

## 1.8 Think First

নিচের প্রশ্নগুলো নিজে ভেবে উত্তর দেওয়ার চেষ্টা করুন, তারপর সমাধান খুলুন:

**প্রশ্ন ১:** যদি একটি Decoder-only LLM এর `d_model = 2048` এবং `vocab_size = 151,936` হয়, তবে শুধু Token Embedding টেবিলটিই কতগুলো প্যারামিটার ধারণ করবে?

<details>
<summary>সমাধান দেখুন</summary>

Token Embedding টেবিলের আকার হলো `vocab_size × d_model`।
সুতরাং মোট প্যারামিটার = `151,936 × 2,048 = 311,164,928` (প্রায় ৩১১ মিলিয়ন প্যারামিটার)!
অর্থাৎ একটি `3B` মডেলের প্রায় ১০% প্যারামিটার কেবল ইনপুট Embedding টেবিলেই থাকে।

</details>

**প্রশ্ন ২:** Autoregressive জেনারেশনের সময় মডেল যদি `EOS` টোকেন কখনো জেনারেট না করে, তবে কী ঘটবে?

<details>
<summary>সমাধান দেখুন</summary>

মডেল থামার সংকেত না পেলে `max_new_tokens` অথবা Context Window পূর্ণ না হওয়া পর্যন্ত অনবরত টেক্সট (প্রায়ই একই বাক্য পুনরাবৃত্তি করে) জেনারেট করতে থাকবে। Fine-Tuning ডেটাসেটে প্রতিটি ট্রেনিং উদাহরণের শেষে সঠিকভাবে `EOS` টোকেন না দিলে এই সমস্যা সবচেয়ে বেশি দেখা যায় (যা Chapter 13 ও 26-এ বিস্তারিত আলোচিত হবে)।

</details>

**প্রশ্ন ৩:** BERT (Encoder-only) দিয়ে কি সরাসরি ChatGPT এর মতো দীর্ঘ উত্তর জেনারেট করা ভালো আইডিয়া? কেন নয়?

<details>
<summary>সমাধান দেখুন</summary>

না। BERT এর Attention হলো Bidirectional এবং এটি Masked Language Modeling (মাঝখানের ফাঁকা শব্দ পূরণ) দিয়ে প্রি-ট্রেইন্ড, বাম থেকে ডানে ধারাবাহিক Next-Token Prediction এর জন্য নয়। তাই ফ্রি-ফর্ম টেক্সট জেনারেশনের জন্য Decoder-only আর্কিটেকচার উপযুক্ত, আর Classification বা Embedding এর জন্য Encoder-only।

</details>

---

## 1.9 Test and Verify

স্ক্রিপ্টটি রান করুন:

```bash
python nextgen-ft-lab/ch01_inspect_llm.py
```

**Expected Output (সম্ভাব্য আউটপুট):**

```text
Vocabulary Size: 151,643
EOS Token: '<|im_end|>' (ID: 151645)

English tokens (9): ['Fine', '-T', 'uning', ' adapts', ' a', ' pre', '-trained', ' LLM', '.']
Bangla  tokens (28): ['Fine', '-T', 'uning', ' ', 'এক', 'টি', ' pre', '-trained', ' LLM', '-কে', ...]

Total Parameters : 3,085,938,688 (3.09B)
Hidden Size (d)  : 2048
Decoder Layers   : 36
Attention Heads  : 16
Context Window   : 32,768 tokens

Prompt: 'The capital of Bangladesh is'
Top-5 Next Token Predictions:
  1. ' Dhaka'        | ID: 69134   | Prob: 96.42%
  2. ' the'          | ID: 279     | Prob: 1.15%
  3. ' now'          | ID: 1431    | Prob: 0.41%
  4. ' located'      | ID: 7407    | Prob: 0.35%
  5. ' a'            | ID: 264     | Prob: 0.28%
```

*(নোট: `transformers` ভার্সন ও `torch_dtype` অনুযায়ী সম্ভাবনার দশমিক মান সামান্য ভিন্ন হতে পারে, তবে `' Dhaka'` শীর্ষ স্থানেই থাকবে। লক্ষ্য করুন, টোকেনটির শুরুতে একটি স্পেস `' Dhaka'` রয়েছে, কারণ আধুনিক BPE টোকেনাইজারগুলো শব্দের আগের স্পেসকে টোকেনের অংশ হিসেবে এনকোড করে।)*

---

## 1.10 Common Mistakes and Troubleshooting

| সাধারণ ভুল / সমস্যা | কেন ঘটে | সমাধান |
|---|---|---|
| **Token = Word মনে করা** | বাংলা বা কম্পাউন্ড ইংরেজি শব্দ একাধিক subword টোকেনে ভেঙে যায় | সবসময় `tokenizer.encode()` দিয়ে প্রকৃত টোকেন সংখ্যা মাপুন, `len(text.split())` দিয়ে নয়। |
| **`CUDA out of memory` এরর** | ডিফল্ট `float32` এ `3B` মডেল ~12 GB VRAM নেয়, সাথে activation যোগ হয় | GPU-তে `torch_dtype=torch.bfloat16` বা `torch.float16` এবং ইনফারেন্সে `with torch.no_grad():` ব্যবহার করুন। |
| **ভুল পজিশনের Logits নেওয়া** | `outputs.logits[0, 0, :]` নিলে প্রথম টোকেনের পরের প্রেডিকশন পাওয়া যায়, পুরো প্রম্পটের নয় | পরবর্তী টোকেনের জন্য সর্বদা শেষ ইনডেক্স `outputs.logits[0, -1, :]` ব্যবহার করুন। |
| **অন্য মডেলের Tokenizer ব্যবহার** | প্রতিটি মডেলের Vocabulary ID ম্যাপিং সম্পূর্ণ ভিন্ন | সর্বদা মডেলের নিজস্ব `MODEL_ID` থেকেই `AutoTokenizer.from_pretrained(MODEL_ID)` লোড করুন। |

---

## 1.11 Experiment

নিচের ছোট এক্সপেরিমেন্টটি চালিয়ে নিজে যাচাই করুন Context কীভাবে মডেলের Probability Distribution বদলে দেয়:

1. উপরের স্ক্রিপ্টে `prompt` বদলে বাংলায় লিখুন: `prompt = "বাংলাদেশের রাজধানী হলো"` এবং Top-5 প্রেডিকশন নোট করুন।
2. এবার একটু অস্পষ্ট প্রম্পট দিন: `prompt = "আজকের আবহাওয়া অনেক"` এবং দেখুন কীভাবে সম্ভাব্যতা একটি টোকেনে কেন্দ্রীভূত না থেকে একাধিক বৈধ শব্দের (`ভালো`, `সুন্দর`, `গরম`, `ঠান্ডা`) মধ্যে ছড়িয়ে পড়ে।
3. **পর্যবেক্ষণ:** কনটেক্সট যত নির্দিষ্ট হয়, Probability Distribution তত **Sharp (Low Entropy)** হয়; আর কনটেক্সট যত উন্মুক্ত হয়, Distribution তত **Flat (High Entropy)** হয়।

---

## 1.12 Checkpoint

পরের অধ্যায়ে যাওয়ার আগে নিশ্চিত হয়ে নিন আপনি নিচের বিষয়গুলো পরিষ্কারভাবে ব্যাখ্যা করতে পারছেন:

- [ ] একটি LLM কীভাবে এক বারে একটি টোকেন প্রেডিক্ট করে (Autoregressive Loop)?
- [ ] Token ID এবং Embedding ভেক্টরের মধ্যে মূল পার্থক্য কী?
- [ ] একটি `3B` মডেলের প্যারামিটার সংখ্যা থেকে কীভাবে আনুমানিক `BF16` VRAM হিসাব করা যায়?
- [ ] Encoder-only, Decoder-only এবং Encoder-Decoder মডেলের মধ্যে পার্থক্য কী?
- [ ] Causal Attention Mask কেন ভবিষ্যতের টোকেন লুকিয়ে রাখে?
- [ ] `Logits -> Softmax -> Probability Distribution` ধাপটি কীভাবে কাজ করে?

---

## 1.13 Chapter Summary

- **Large Language Model** হলো বিপুল প্যারামিটারবিশিষ্ট Transformer-ভিত্তিক প্রবাবিলিস্টিক মডেল, যা পূর্ববর্তী কনটেক্সট দেখে পরবর্তী টোকেন অনুমান করে।
- টেক্সট সরাসরি মডেলে যায় না; এটি **Tokenizer** দিয়ে **Token ID** এবং এরপর **Embedding** ভেক্টরে রূপান্তরিত হয়। বাংলা টেক্সটে Token Fertility সাধারণত ইংরেজির চেয়ে বেশি হয়।
- আধুনিক জেনারেটিভ LLM (যেমন `Qwen2.5`, `Llama 3`, `Gemma 2`) হলো **Decoder-only Transformer**, যা **Causal Attention Mask** ব্যবহার করে বাম থেকে ডানে Next-Token Prediction করে।
- মডেলের সব জ্ঞান ও প্যাটার্ন এর **Weights (Parameters)** এর ভেতর সংরক্ষিত থাকে, আর একবারে দেখার সীমাকে **Context Window** বলে।
- **Pre-training** এ বিশাল কর্পাসের ওপর পরবর্তী টোকেন অনুমান করতে গিয়েই মডেল ব্যাকরণ, তথ্য ও যুক্তির ভিত্তি অর্জন করে।

**পরবর্তী ধাপ:** Chapter 2-এ আমরা দেখব এই প্রি-ট্রেইন্ড মডেলগুলো একদম শুরু থেকে কীভাবে ট্রেইন করা হয় (Data Pipeline, Self-Supervised Objective, Backpropagation, AdamW, LR Scheduling এবং Checkpointing), এবং শূন্য থেকে ট্রেনিং বনাম প্রি-ট্রেইন্ড মডেল অ্যাডাপ্টেশনের পার্থক্য কী।

---

## 1.14 Additional Resources

- **Primary Research Paper (Transformer):** Vaswani et al. (2017), [*Attention Is All You Need*](https://arxiv.org/abs/1706.03762)
- **Primary Research Paper (GPT / Causal LM):** Radford et al. (2018), [*Improving Language Understanding by Generative Pre-Training*](https://cdn.openai.com/research-covers/language-unsupervised/language_understanding_paper.pdf)
- **Model Family Reference:** Qwen Team (2024), [*Qwen2.5 Technical Report*](https://arxiv.org/abs/2412.15115) এবং [Qwen2.5-3B-Instruct Model Card](https://huggingface.co/Qwen/Qwen2.5-3B-Instruct)
- **Official Documentation:** [Hugging Face Transformers — Causal Language Modeling](https://huggingface.co/docs/transformers/tasks/language_modeling) এবং [PyTorch `torch.nn.functional.softmax`](https://pytorch.org/docs/stable/generated/torch.nn.functional.softmax.html)
