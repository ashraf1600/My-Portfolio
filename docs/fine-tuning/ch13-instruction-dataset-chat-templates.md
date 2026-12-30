---
title: "Chapter 13: Instruction Dataset and Chat Templates"
description: "LLM Fine-Tuning-এর জন্য Instruction Dataset ও Chat Templates এর সম্পূর্ণ বাংলা গাইড: Alpaca, ShareGPT, ChatML, JSONL, System/User/Assistant Roles, Special ও EOS Token, Padding/Truncation, Attention Mask এবং PyTorch -100 Label Masking।"
head:
  - - meta
    - name: keywords
      content: chat templates bangla, chatml alpaca sharegpt jsonl, label masking -100 pytorch, eos token pad token llm, attention mask sft, multi-turn fine-tuning, llm fine-tuning chapter 13
---

# Chapter 13: Instruction Dataset and Chat Templates

## 13.1 Introduction

Chapter 12-এ আমরা কাঁচা ডেটা পরিষ্কার করে লিকেজ-মুক্ত `train.jsonl`, `val.jsonl` এবং `test.jsonl` বানিয়েছি। কিন্তু একটি LLM সরাসরি JSON ডিকশনারি (`{"instruction": ..., "output": ...}`) পড়তে পারে না — এটি কেবল **একটি একটানা টোকেনের সারি (1D Token Sequence)** বোঝে!

তাহলে মডেল কীভাবে বুঝবে কোথায় `system` নির্দেশনা শেষ হলো, কোথায় `user`-এর প্রশ্ন শুরু হলো, কোথায় `assistant`-এর উত্তর দিতে হবে, আর কোথায় উত্তর বলা থামাতে হবে? এই পুরো ব্যাকরণটিই নির্ধারণ করে **Chat Template** এবং **Special Tokens**। বাস্তবে LLM ফাইন-টিউনিং ব্যর্থ হওয়ার (যেমন মডেল উত্তর থামাতে না পারা, নিজেই ইউজারের হয়ে প্রশ্ন করা, বা ইনফারেন্সে অদ্ভুত আউটপুট দেওয়া) সবচেয়ে বড় ও গোপন কারণ হলো **ভুল Chat Template, মিসিং EOS টোকেন, অথবা ভুল `-100` Label Masking**।

এই অধ্যায়ে আমরা ইন্ডাস্ট্রির সব প্রধান ডেটাসেট ফরম্যাট (Alpaca, ShareGPT, OpenAI/HF `messages`, ChatML), JSONL স্ট্রাকচার, Special/EOS টোকেন, Padding/Truncation, Attention Mask এবং **`-100` Label Masking**-এর ভেতরের সম্পূর্ণ মেকানিজম হাতে-কলমে শিখব।

---

## 13.2 Learning Objectives

এই অধ্যায় শেষে আপনি পারবেন:

- **Compare** **Alpaca**, **ShareGPT**, **OpenAI/HF `messages`** এবং **ChatML** ডেটাসেট ফরম্যাট এবং এদের মধ্যে রূপান্তর করতে।
- **Explain** কেন LLM ট্রেনিংয়ে সাধারণ `.json` অ্যারের বদলে **JSONL (JSON Lines)** স্ট্যান্ডার্ড।
- **Distinguish** Single-Turn বনাম Multi-Turn কনভারসেশন এবং `system`, `user`, `assistant` রোলের ভূমিকা।
- **Configure** `tokenizer.apply_chat_template()` এবং ব্যাখ্যা করতে **Special Tokens** ও **EOS Token** মিস হলে কেন মডেল অনন্তকাল টেক্সট জেনারেট করতে থাকে।
- **Explain** **Padding** (Training-এ Right বনাম Batched Inference-এ Left), **Truncation** এবং **Attention Mask** কীভাবে কাজ করে।
- **Implement** **Completion-Only Label Masking (`-100`)** যাতে কেবল `assistant`-এর উত্তর ও EOS টোকেনের ওপর Cross-Entropy Loss হিসাব হয়।

---

## 13.3 Understanding the Concept

### বাস্তব জীবনের উপমা (Real-World Analogy)

একটি নাটকের স্ক্রিপ্টের কথা ভাবুন। স্ক্রিপ্টে যদি চরিত্রগুলোর নাম (`[পরিচালক]`, `[দর্শক]`, `[অভিনেতা]`) আর `[সংলাপ শেষ]` চিহ্ন না থাকত, তবে পুরো স্ক্রিপ্টটি একটানা অনুচ্ছেদের মতো দেখাত — অভিনেতা বুঝতেই পারতেন না কোন লাইন তাঁর বলার আর কোথায় থেমে অন্যজনকে বলতে দিতে হবে! **Chat Template** হলো LLM-এর সেই নাটকের স্ক্রিপ্ট ফরম্যাট, আর **Special Tokens** হলো মঞ্চের সেই স্পষ্ট সীমানা-চিহ্ন।

---

### ১. JSON বনাম JSONL (JSON Lines)

ফাইন-টিউনিং ডেটাসেট প্রায় সর্বদা `.jsonl` ফাইলে সংরক্ষণ করা হয় — যেখানে **প্রতিটি লাইন নিজেই একটি সম্পূর্ণ বৈধ JSON অবজেক্ট** (কোনো বাইরের `[...]` বা লাইনের শেষে কমা নেই)।

- **কেন JSONL?** একটি `5 GB`-এর `.json` অ্যারে পড়তে পুরো ফাইল RAM-এ লোড করতে হয়, কিন্তু `.jsonl` ফাইল লাইন-বাই-লাইন **Stream** করা যায়, নতুন রেকর্ড ফাইলের শেষে সহজে `append` করা যায় এবং একটি লাইন নষ্ট হলেও পুরো ফাইল অকেজো হয় না।

---

### ২. ইন্ডাস্ট্রির ৪টি জনপ্রিয় ফরম্যাট (Complete Examples)

#### ক) Alpaca Format (Single-Turn Instruction-Response)
Stanford Alpaca থেকে জনপ্রিয় হওয়া এই ফরম্যাটে ৩টি ফিল্ড থাকে (`instruction`, ঐচ্ছিক `input`, এবং `output`)। এটি কেবল **Single-Turn** টাস্কের জন্য উপযোগী।

```json
{"instruction": "নিচের টেক্সট থেকে মূল বিষয়টি এক বাক্যে সারসংক্ষেপ করুন।", "input": "QLoRA ৪-বিট NF4 কোয়ান্টাইজেশন ও Double Quantization ব্যবহার করে GPU VRAM নাটকীয়ভাবে কমায়।", "output": "QLoRA ৪-বিট NF4 এবং Double Quantization দিয়ে LLM ট্রেনিংয়ের GPU মেমোরি অনেক কমিয়ে দেয়।"}
```

#### খ) ShareGPT Format (Multi-Turn Conversations)
ওপেন-সোর্স কমিউনিটি ও LLaMA-Factory-তে বহুল ব্যবহৃত। এখানে `conversations` তালিকায় `from` (`system`, `human`, `gpt`) ও `value` ফিল্ড থাকে:

```json
{"conversations": [{"from": "system", "value": "আপনি একজন বাংলা AI টিউটর।"}, {"from": "human", "value": "LoRA-র পূর্ণরূপ কী?"}, {"from": "gpt", "value": "LoRA-র পূর্ণরূপ হলো Low-Rank Adaptation।"}, {"from": "human", "value": "এটি কি বেস ওয়েট বদলায়?"}, {"from": "gpt", "value": "না, ট্রেনিংয়ের সময় মূল ওয়েট ফ্রিজ থাকে; কেবল ছোট A ও B ম্যাট্রিক্স ট্রেইন হয়।"}]}
```

#### গ) Canonical Hugging Face / OpenAI `messages` Format (আধুনিক স্ট্যান্ডার্ড!)
বর্তমানে **Hugging Face TRL, Transformers, OpenAI API, এবং Vertex AI** — প্রায় সব আধুনিক ফ্রেমওয়ার্কই `messages` (`role` + `content`) ফরম্যাটকে স্ট্যান্ডার্ড হিসেবে ধরে। আপনার ডেটাসেট সবসময় এই ফরম্যাটে সংরক্ষণ করা সবচেয়ে বুদ্ধিমানের কাজ, কারণ এতে মডেল বদলালেও ডেটাসেট বদলাতে হয় না!

```json
{"messages": [{"role": "system", "content": "আপনি একজন বাংলা AI টিউটর।"}, {"role": "user", "content": "LoRA-র পূর্ণরূপ কী?"}, {"role": "assistant", "content": "LoRA-র পূর্ণরূপ হলো Low-Rank Adaptation।"}, {"role": "user", "content": "এটি কি বেস ওয়েট বদলায়?"}, {"role": "assistant", "content": "না, ট্রেনিংয়ের সময় মূল ওয়েট ফ্রিজ থাকে; কেবল ছোট A ও B ম্যাট্রিক্স ট্রেইন হয়।"}]}
```

#### ঘ) ChatML (Rendered String Format — `Qwen2.5` নেটিভ ফরম্যাট!)
উপরের `messages` JSON-কে যখন আমরা **`Qwen/Qwen2.5-3B-Instruct`**-এর Chat Template দিয়ে রেন্ডার করি, তখন এটি **ChatML (Chat Markup Language)** স্ট্রিং-এ পরিণত হয়:

```text
<|im_start|>system
আপনি একজন বাংলা AI টিউটর।<|im_end|>
<|im_start|>user
LoRA-র পূর্ণরূপ কী?<|im_end|>
<|im_start|>assistant
LoRA-র পূর্ণরূপ হলো Low-Rank Adaptation।<|im_end|>
<|im_start|>user
এটি কি বেস ওয়েট বদলায়?<|im_end|>
<|im_start|>assistant
না, ট্রেনিংয়ের সময় মূল ওয়েট ফ্রিজ থাকে; কেবল ছোট A ও B ম্যাট্রিক্স ট্রেইন হয়।<|im_end|>
```

::: tip কেন ম্যানুয়ালি স্ট্রিং জোড়া না দিয়ে `tokenizer.apply_chat_template()` ব্যবহার করবেন?
প্রতিটি মডেল ফ্যামিলির নিজস্ব Special Token আলাদা — যেমন **Qwen2.5** ব্যবহার করে `<|im_start|>`/`<|im_end|>`, **Llama 3** ব্যবহার করে `<|start_header_id|>`/`<|eot_id|>`, আর **Gemma** ব্যবহার করে `<start_of_turn>`/`<end_of_turn>`। আপনি যদি ডেটা `messages` ফরম্যাটে রাখেন এবং `tokenizer.apply_chat_template()` কল করেন, তবে মডেলের `tokenizer_config.json`-এর ভেতরে থাকা Jinja2 টেমপ্লেট স্বয়ংক্রিয়ভাবে ১০০% নির্ভুল ফরম্যাট তৈরি করে দেয়!
:::

---

### ৩. Single-Turn বনাম Multi-Turn কনভারসেশন

| বৈশিষ্ট্য | Single-Turn | Multi-Turn |
|---|---|---|
| **কাঠামো** | ১টি `user` প্রশ্ন -> ১টি `assistant` উত্তর | একাধিক `user` ও `assistant` পালাক্রমে (Follow-up সহ) |
| **উপযুক্ত টাস্ক** | Summarization, Classification, JSON Extraction, Translation | Chatbot, Coding Assistant, AI Tutor, Clarifying Questions |
| **Loss Masking জটিলতা** | সহজ (শুরুর প্রম্পট মাস্ক, শেষের উত্তর আনমাস্ক) | সতর্কতা জরুরি: **প্রতিটি** `assistant` টার্ন আনমাস্ক ও **প্রতিটি** `user`/`system` টার্ন মাস্ক করতে হবে! |

---

### ৪. Special Tokens এবং EOS Token-এর জীবন-মরণ গুরুত্ব

**Special Tokens** হলো ভোকাবুলারির এমন কিছু সংরক্ষিত টোকেন ID যা সাধারণ টেক্সটের অংশ নয়, বরং মডেলের কন্ট্রোল সিগন্যাল হিসেবে কাজ করে:
- **Turn Delimiters:** `<|im_start|>`, `<|im_end|>` (কোন রোল শুরু ও শেষ হলো তা বোঝায়)।
- **EOS (End-of-Sequence / End-of-Turn) Token:** মডেলকে জানায় *"তোমার উত্তর এখানেই শেষ, এখন থামো!"*। `Qwen2.5-3B-Instruct`-এ `<|im_end|>` (ID `151645`) প্রতিটি টার্ন শেষ করে।
- **PAD Token:** একটি ব্যাচের ভেতর ছোট বাক্যগুলোকে বড় বাক্যের সমান দৈর্ঘ্যের করতে ফাঁকা জায়গা ভরাট করে।

::: danger দুটি ক্লাসিক EOS ও PAD বাগ যা ফাইন-টিউনিং ধ্বংস করে!
1. **EOS টোকেন বাদ পড়া:** আপনার ট্রেনিং উদাহরণের শেষে যদি `<|im_end|>` (বা EOS) না থাকে, অথবা সেটি মাস্ক (`-100`) হয়ে যায়, তবে মডেল কখনোই থামা শিখবে না! ইনফারেন্সে উত্তর শেষ হওয়ার পরও সেটি নিজেই নতুন `user:` প্রশ্ন বানিয়ে বকবক করতে থাকবে যতক্ষণ না `max_new_tokens` শেষ হয়।
2. **`pad_token = eos_token` ফাঁদ:** Llama-এর মতো কিছু মডেলে ডিফল্ট `pad_token = None` থাকে। অনেকেই শর্টকাটে `tokenizer.pad_token = tokenizer.eos_token` সেট করেন। এতে কোনো সমস্যা নেই **যদি** কেবল padding পজিশনের লেবেলগুলো `-100` করা হয়, **কিন্তু** বাস্তব উত্তরের শেষের প্রথম EOS টোকেনটিকে অবশ্যই আনমাস্ক রাখতে হবে! যদি সব EOS টোকেনকেই একসাথে `-100` করে দেন, তবে মডেল আর কখনোই EOS প্রেডিক্ট করবে না! (স্বস্তির বিষয়: `Qwen2.5`-এ `pad_token = <|endoftext|>` (ID `151643`) এবং `eos_token = <|im_end|>` (ID `151645`) আগে থেকেই সম্পূর্ণ আলাদা!)
:::

---

### ৫. Padding, Truncation এবং Attention Mask

GPU-তে ব্যাচ (`batch_size > 1`) চালাতে গেলে ব্যাচের সব সিকোয়েন্সের দৈর্ঘ্য সমান হতে হয়।

- **Padding Direction (কোন দিকে প্যাক করবেন?):**
  - **Training-এ `Right Padding`:** সাধারণত সিকোয়েন্সের ডানদিকে `<PAD>` বসানো হয়।
  - **Batched Inference / Generation-এ `Left Padding`:** জেনারেট করার সময় Decoder-only মডেল সর্বশেষ ডানদিকের টোকেন থেকে পরবর্তী টোকেন প্রেডিক্ট করে; তাই ব্যাচ ইনফারেন্সে ডানদিকে `<PAD>` থাকলে আউটপুট নষ্ট হয় — সেখানে অবশ্যই `tokenizer.padding_side = "left"` করতে হয়!
- **Truncation:** কোনো উদাহরণ `max_seq_length` (যেমন `2048`) ছাড়িয়ে গেলে ডানদিক থেকে কেটে দেওয়া হয়। **সতর্কতা:** Truncation-এ যদি `assistant`-এর উত্তরের শেষাংশ ও `<|im_end|>` কেটে পড়ে, তবে মডেল অসম্পূর্ণ উত্তর দেওয়া শিখবে! তাই ট্রেনিংয়ের আগে `max_seq_length`-এর চেয়ে বড় উদাহরণগুলো লগ করে বাদ দেওয়া বা ছোট করে নেওয়া ভালো।
- **Attention Mask:** প্রতিটি টোকেনের জন্য `1` (বাস্তব টোকেন — Attention দাও) অথবা `0` (PAD টোকেন — সম্পূর্ণ উপেক্ষা করো)।

---

### ৬. Label Masking এবং `-100`-এর রহস্য

আমরা যখন একটি ChatML সিকোয়েন্স দিয়ে Supervised Fine-Tuning (SFT) চালাই, তখন সিকোয়েন্সের ভেতর থাকে `system` প্রম্পট, `user`-এর প্রশ্ন, `assistant`-এর উত্তর এবং `<PAD>` টোকেন।

এখন প্রশ্ন হলো: **মডেলের কি `user`-এর প্রশ্নগুলো মুখস্থ করার জন্য পেনাল্টি (Loss) পাওয়া উচিত?**
উত্তর হলো: **সাধারণত না!** প্রোডাকশনে `user` নিজে প্রশ্ন দেবে; মডেলের কাজ কেবল সঠিক `assistant` উত্তর ও তার শেষের `<|im_end|>` জেনারেট করা।

তাই **Completion-Only Loss (Assistant-Only Label Masking)**-এ আমরা:
- `system` ও `user` টোকেনগুলোর `labels` সেট করি **`-100`**।
- `<PAD>` টোকেনগুলোর `labels` সেট করি **`-100`**।
- কেবল `assistant`-এর উত্তর এবং তার শেষের `<|im_end|>` টোকেনের `labels` রাখি আসল `input_ids`-এর সমান!

#### কেন ঠিক `-100` সংখ্যাটিই ব্যবহার করা হয়?
এটি কোনো ম্যাজিক সংখ্যা নয়; PyTorch-এর `torch.nn.CrossEntropyLoss(ignore_index=-100)` ফাংশনের ডিফল্ট `ignore_index` প্যারামিটারই হলো **`-100`**! যেহেতু কোনো টোকেনাইজারের বৈধ Token ID কখনোই ঋণাত্মক হতে পারে না (`ID >= 0`), তাই PyTorch `-100` দেখলেই সেই পজিশনের Loss ও Gradient সম্পূর্ণ বাদ দিয়ে দেয়।

---

## 13.4 Architecture or Workflow

নিচের ডায়াগ্রামে দেখুন একটি Multi-Turn `messages` রেকর্ড কীভাবে ChatML টোকেন, `attention_mask`, এবং `-100`-মাস্কড `labels`-এ রূপান্তরিত হয়:

```mermaid
flowchart TB
    JSONL["1. Raw JSONL Record<br/>(Alpaca / ShareGPT / messages)"] --> CANON["2. Canonical messages Schema<br/>(system, user, assistant turns)"]
    CANON --> TMPL["3. tokenizer.apply_chat_template()<br/>(Renders ChatML with <|im_start|> & <|im_end|>)"]
    TMPL --> TOK["4. Tokenization + Padding / Truncation<br/>(input_ids & attention_mask)"]

    TOK --> SPLIT_L["5. Build Training Tensors (Length L)"]
    SPLIT_L --> INP["input_ids:<br/>[sys...] [user...] [asst... <|im_end|>] [PAD]"]
    SPLIT_L --> ATT["attention_mask:<br/>[1, 1, ...] [1, 1, ...] [1, 1, ... 1] [0]"]
    SPLIT_L --> LAB["labels (Completion-Only Masking):<br/>[-100...] [-100...] [asst_ids... 151645] [-100]"]

    INP --> MODEL["Qwen2.5 Causal LM Forward Pass"]
    ATT --> MODEL
    MODEL --> LOSS["CrossEntropyLoss(ignore_index=-100)<br/>(Loss & Gradients ONLY on Assistant + <|im_end|>)"]
    LAB --> LOSS
```

**ডায়াগ্রাম ব্যাখ্যা:**
মডেল ফরওয়ার্ড পাসে `input_ids` এবং `attention_mask` ব্যবহার করে পুরো কনভারসেশনের কনটেক্সট (`system` + `user` + আগের টার্ন) মনোযোগ দিয়ে পড়ে (`attention_mask = 1`)। কিন্তু `labels`-এ কেবল `assistant`-এর টোকেন ও তার সমাপ্তি টোকেন `<|im_end|>` (`151645`) আনমাস্ক থাকায় ব্যাকপ্রোপাগেশনে গ্র্যাডিয়েন্ট ও ওয়েট আপডেট ঘটে **শুধুমাত্র অ্যাসিস্ট্যান্টের উত্তরের ওপর**!

---

## 13.5 Mathematical Foundation

Chapter 2 ও Chapter 7-এ আমরা Causal Language Modeling-এর Cross-Entropy Loss দেখেছি। এবার `-100` Label Masking যোগ করলে সমীকরণটি কীভাবে বদলায় তা দেখুন।

ধরুন একটি সিকোয়েন্সের টোকেনগুলো `x₁, x₂, ..., x_T`। মডেলের লজিট `z_t` পরবর্তী টোকেন `y_t = x_{t+1}` প্রেডিক্ট করে। আমরা একটি বাইনারি মাস্ক ভেরিয়েবল `m_t` সংজ্ঞায়িত করি:

```text
m_t = 0   যদি label_t == -100   (system, user, অথবা PAD টোকেন)
m_t = 1   যদি label_t != -100   (assistant উত্তরের টোকেন এবং <|im_end|>)
```

তাহলে PyTorch-এর `CrossEntropyLoss(ignore_index=-100, reduction="mean")` ঠিক এই সূত্রটি হিসাব করে:

```text
L_SFT = - ( 1 / Σ_t m_t ) · Σ_t [ m_t · log P( y_t | x_1, ..., x_t ) ]
```

**লক্ষ্য করার মতো অতি গুরুত্বপূর্ণ গাণিতিক বিষয়:**
`-100` দিয়ে মাস্ক করলে শুধু লবের যোগফল (Numerator) থেকেই টোকেন বাদ যায় না, বরং **হরের গড় ভাগফল (`Σ_t m_t`) থেকেও** মাস্কড টোকেনগুলো বাদ পড়ে!

**ক্ষুদ্র সংখ্যাগত উদাহরণ:**
ধরুন একটি ৬-টোকেনের সিকোয়েন্সে প্রথম ৩টি টোকেন প্রম্পট (`label = -100`), পরের ২টি টোকেন অ্যাসিস্ট্যান্ট উত্তর (যাদের `-log P` যথাক্রমে `1.20` ও `0.80`), এবং শেষ টোকেনটি `<PAD>` (`label = -100`)।
- ভুল গড় (সব ৬ টোকেন দিয়ে ভাগ করলে): `(0 + 0 + 0 + 1.20 + 0.80 + 0) / 6 = 0.3333` (লস ও গ্র্যাডিয়েন্ট কৃত্রিমভাবে ৩ গুণ ছোট হয়ে যেত!)
- সঠিক PyTorch `-100` গড় (কেবল আনমাস্কড `2` টোকেন দিয়ে ভাগ): `(1.20 + 0.80) / 2 = 1.0000`!

---

## 13.6 Practical Implementation

এবার আমরা একটি সম্পূর্ণ প্র্যাকটিক্যাল স্ক্রিপ্ট লিখব (`nextgen-ft-lab/ch13_chat_templates_and_masking.py`), যা সরাসরি **`Qwen/Qwen2.5-3B-Instruct`**-এর আসল টোকেনাইজার ব্যবহার করে (কোনো GPU বা মডেল ওয়েট ডাউনলোড ছাড়াই — শুধু ছোট্ট `tokenizer` ফাইল ডাউনলোড করে CPU-তে চলবে!):
1. Alpaca এবং ShareGPT রেকর্ডকে ক্যাননিক্যাল `messages` ফরম্যাটে রূপান্তর করবে।
2. `tokenizer.apply_chat_template()` দিয়ে আসল ChatML স্ট্রিং দেখাবে।
3. Multi-Turn কনভারসেশনের প্রতিটি টোকেনের জন্য নির্ভুল `input_ids`, `attention_mask`, এবং **Multi-Turn Completion-Only `labels` (`-100` মাস্কিংসহ)** তৈরি করবে।
4. শেষের দিকে `F.cross_entropy(..., ignore_index=-100)` চালিয়ে গাণিতিকভাবে যাচাই করবে যে মাস্কড টোকেনগুলোর ওপর শূন্য গ্র্যাডিয়েন্ট যাচ্ছে।

ফাইল তৈরি করুন: `nextgen-ft-lab/ch13_chat_templates_and_masking.py`

```python
"""
Chapter 13: Instruction Dataset Formats, ChatML Templates & Multi-Turn -100 Label Masking
Model Tokenizer: Qwen/Qwen2.5-3B-Instruct (CPU-friendly, downloads only tokenizer files!)
"""

import torch
import torch.nn.functional as F
from transformers import AutoTokenizer

MODEL_ID = "Qwen/Qwen2.5-3B-Instruct"


def alpaca_to_messages(record: dict, system_prompt: str) -> list[dict]:
    """Convert Alpaca (instruction, input, output) -> canonical messages list."""
    user_text = record["instruction"]
    if record.get("input"):
        user_text = f"{user_text}\n\nইনপুট:\n{record['input']}"
    return [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_text},
        {"role": "assistant", "content": record["output"]},
    ]


def sharegpt_to_messages(record: dict) -> list[dict]:
    """Convert ShareGPT (from/value) -> canonical messages (role/content)."""
    role_map = {"system": "system", "human": "user", "gpt": "assistant"}
    return [
        {"role": role_map[turn["from"]], "content": turn["value"]}
        for turn in record["conversations"]
    ]


def tokenize_with_assistant_masking(
    tokenizer,
    messages: list[dict],
    max_length: int = 256,
) -> dict[str, list[int]]:
    """
    Build ChatML input_ids, attention_mask, and completion-only labels (-100).
    Supports BOTH single-turn and multi-turn conversations on Qwen2.5 ChatML.
    """
    # Render full conversation with ChatML special tokens
    full_text = tokenizer.apply_chat_template(
        messages, tokenize=False, add_generation_prompt=False
    )
    encoded = tokenizer(
        full_text,
        add_special_tokens=False,
        truncation=True,
        max_length=max_length,
    )
    input_ids = encoded["input_ids"]
    labels = [-100] * len(input_ids)

    # Identify the exact token sequence that marks the start & end of assistant content
    # In Qwen2.5 ChatML: "<|im_start|>assistant\n" ... "<|im_end|>"
    asst_header_ids = tokenizer.encode("<|im_start|>assistant\n", add_special_tokens=False)
    im_end_id = tokenizer.convert_tokens_to_ids("<|im_end|>")

    i = 0
    n = len(input_ids)
    header_len = len(asst_header_ids)

    while i < n:
        # Look for "<|im_start|>assistant\n"
        if input_ids[i : i + header_len] == asst_header_ids:
            i += header_len  # Keep the header itself masked (-100)
            # Unmask assistant response tokens INCLUDING the closing "<|im_end|>" EOS!
            while i < n:
                labels[i] = input_ids[i]
                if input_ids[i] == im_end_id:
                    i += 1
                    break
                i += 1
        else:
            i += 1

    # Add 2 right-padding tokens manually to demonstrate PAD masking in action
    pad_id = tokenizer.pad_token_id
    pad_count = 2
    padded_input_ids = input_ids + [pad_id] * pad_count
    padded_attention_mask = [1] * len(input_ids) + [0] * pad_count
    padded_labels = labels + [-100] * pad_count

    return {
        "rendered_text": full_text,
        "input_ids": padded_input_ids,
        "attention_mask": padded_attention_mask,
        "labels": padded_labels,
    }


def main():
    print(f"Loading tokenizer: {MODEL_ID}")
    tokenizer = AutoTokenizer.from_pretrained(MODEL_ID)

    print(
        f"EOS token : {tokenizer.eos_token!r} (ID={tokenizer.eos_token_id})\n"
        f"PAD token : {tokenizer.pad_token!r} (ID={tokenizer.pad_token_id})\n"
    )

    # 1. Example Alpaca -> messages conversion
    alpaca_sample = {
        "instruction": "এক বাক্যে সংজ্ঞা দিন।",
        "input": "Fine-Tuning কী?",
        "output": "Fine-Tuning হলো প্রি-ট্রেইন্ড LLM-কে নির্দিষ্ট টাস্ক বা ডোমেইনের জন্য অ্যাডাপ্ট করার প্রক্রিয়া।",
    }
    single_msgs = alpaca_to_messages(alpaca_sample, "আপনি একজন বাংলা AI টিউটর।")

    # 2. Example ShareGPT Multi-Turn -> messages conversion
    sharegpt_sample = {
        "conversations": [
            {"from": "system", "value": "আপনি একজন সংক্ষিপ্ত বাংলা AI টিউটর।"},
            {"from": "human", "value": "LoRA কী?"},
            {"from": "gpt", "value": "লো-র‍্যাঙ্ক অ্যাডাপ্টার মেথড।"},
            {"from": "human", "value": "মার্জ করা যায়?"},
            {"from": "gpt", "value": "হ্যাঁ, শূন্য লেটেন্সিতে।"},
        ]
    }
    multi_msgs = sharegpt_to_messages(sharegpt_sample)

    print("=== Single-Turn Canonical Messages (from Alpaca) ===")
    print(single_msgs[1], "\n")

    # 3. Tokenize Multi-Turn with Completion-Only -100 Label Masking
    sample = tokenize_with_assistant_masking(tokenizer, multi_msgs)

    print("=== Rendered Qwen2.5 ChatML String (Multi-Turn) ===")
    print(sample["rendered_text"])

    print("=== Token-by-Token Masking Audit ===")
    print(f"{'Pos':>3} | {'ID':>6} | {'Attn':>4} | {'Label':>6} | {'Status':<11} | Token Text")
    print("-" * 68)
    for idx, (tid, amask, lab) in enumerate(
        zip(sample["input_ids"], sample["attention_mask"], sample["labels"])
    ):
        tok_str = repr(tokenizer.decode([tid]))
        status = "TRAINED" if lab != -100 else "MASKED -100"
        print(f"{idx:>3} | {tid:>6} | {amask:>4} | {lab:>6} | {status:<11} | {tok_str}")

    # 4. Verify PyTorch CrossEntropyLoss ignore_index=-100 behavior
    # Simulate logits with random values, and verify shifted next-token loss
    vocab_size = len(tokenizer)
    seq_len = len(sample["input_ids"])
    torch.manual_seed(42)
    dummy_logits = torch.randn(1, seq_len, vocab_size, requires_grad=True)
    labels_tensor = torch.tensor([sample["labels"]], dtype=torch.long)

    # Causal LM shift: logits[:, :-1] predicts labels[:, 1:]
    shift_logits = dummy_logits[:, :-1, :].contiguous()
    shift_labels = labels_tensor[:, 1:].contiguous()

    loss = F.cross_entropy(
        shift_logits.view(-1, vocab_size),
        shift_labels.view(-1),
        ignore_index=-100,
    )
    loss.backward()

    unmasked_count = (shift_labels != -100).sum().item()
    masked_grad_norm = dummy_logits.grad[0, :-1][shift_labels[0] == -100].abs().sum().item()
    trained_grad_norm = dummy_logits.grad[0, :-1][shift_labels[0] != -100].abs().sum().item()

    print("\n=== PyTorch -100 Masking Verification ===")
    print(f"Total shifted positions : {shift_labels.numel()}")
    print(f"Unmasked (trained) pos  : {unmasked_count} (ONLY assistant content + <|im_end|>)")
    print(f"Simulated CE Loss       : {loss.item():.4f}")
    print(f"Sum |grad| on -100 pos  : {masked_grad_norm:.6f}  <-- Must be 0.0!")
    print(f"Sum |grad| on trained   : {trained_grad_norm:.6f}  <-- Non-zero updates!")


if __name__ == "__main__":
    main()
```

---

## 13.7 Understanding the Code

1. **`add_special_tokens=False`:** `apply_chat_template(..., tokenize=False)` ইতোমধ্যে `<|im_start|>` ও `<|im_end|>` বসিয়ে দিয়েছে। এরপর `tokenizer(...)` কল করার সময় `add_special_tokens=False` না দিলে কিছু টোকেনাইজার (যেমন Llama-তে BOS) দুবার স্পেশাল টোকেন ঢুকিয়ে দেয়!
2. **Header মাস্কড, কিন্তু `<|im_end|>` আনমাস্কড:** লক্ষ্য করুন লুপে `<|im_start|>assistant\n` অংশটি `-100` রাখা হয়েছে (কারণ এটি ইনফারেন্সে `add_generation_prompt=True` দিয়ে আমরাই মডেলকে জোগান দিই), কিন্তু উত্তরের শেষের **`<|im_end|>` টোকেনটিকে অবশ্যই `labels[i] = input_ids[i]`** রাখা হয়েছে যাতে মডেল ঠিক সময়ে থামা শেখে!
3. **Shift-by-1 (`shift_logits` ও `shift_labels`):** Chapter 2-এ আমরা শিখেছি যে Causal LM-এ পজিশন `t`-এর লজিট পজিশন `t+1`-এর টোকেন প্রেডিক্ট করে। `transformers` মডেলের ভেতর `model(input_ids=..., labels=...)` এই শিফটটি স্বয়ংক্রিয়ভাবে করে দেয়; আমাদের স্ক্রিপ্টে আমরা তা সরাসরি দেখিয়েছি এবং প্রমাণ করেছি যে `-100` পজিশনগুলোতে `masked_grad_norm == 0.000000`।
4. **PAD-এ দুই স্তরের সুরক্ষা:** ডানদিকের `<PAD>` টোকেনগুলোতে একসাথে `attention_mask = 0` (যাতে অন্য টোকেনগুলো PAD-এর দিকে না তাকায়) এবং `labels = -100` (যাতে PAD-এর ওপর কোনো Loss না হয়) সেট করা হয়েছে।

---

## 13.8 Think First

নিচের প্রশ্নগুলোর উত্তর নিজে ভেবে নিন:

1. **ইনফারেন্সের সময় `tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)`-এ `add_generation_prompt=True` কেন দেওয়া হয়, অথচ ট্রেনিংয়ে `False` দেওয়া হয়?**
2. **একজন শিক্ষার্থী দেখলেন তাঁর ফাইন-টিউনড চ্যাটবট সুন্দর উত্তর দেওয়ার পর না থেমে নিজেই লিখছে: `\nuser\nআরেকটি প্রশ্ন বলুন\nassistant\n...`। এই বাগটির সবচেয়ে সম্ভাব্য কারণ কী?**
3. **আপনি `max_length=512` রেখে এমন একটি কনভারসেশন Truncate করলেন যার `user` প্রশ্নই ৬০০ টোকেনের। Completion-Only Label Masking চালালে ওই উদাহরণের সব `labels` কী হয়ে যাবে এবং এতে কী এরর হতে পারে?**

<details>
<summary>সমাধান দেখুন</summary>

1. **`add_generation_prompt` এর ভূমিকা:** ট্রেনিংয়ে `messages`-এর শেষে `assistant`-এর উত্তর আগেই দেওয়া থাকে, তাই `False` দিলে `<|im_start|>assistant\nউত্তর<|im_end|>` তৈরি হয়। কিন্তু ইনফারেন্সে `messages` শেষ হয় `user`-এর প্রশ্নে; তখন `add_generation_prompt=True` দিলে স্ট্রিংয়ের শেষে `<|im_start|>assistant\n` জুড়ে দেয়, যা মডেলকে সংকেত দেয় *"এখন তোমার উত্তর লেখা শুরু করো"*!
2. **EOS টোকেন না শেখার কারণ:** ট্রেনিং ডেটায় অ্যাসিস্ট্যান্টের উত্তরের শেষে `<|im_end|>` (EOS) টোকেন যুক্ত করা হয়নি, অথবা ভুলক্রমে সেটিও `-100` দিয়ে মাস্ক হয়ে গিয়েছিল, অথবা `pad_token == eos_token` হওয়ায় সব EOS মাস্ক হয়ে গেছে।
3. **সর্বনাশা `NaN` Loss বাগ!** প্রথম ৫১২ টোকেনের পুরোটাই `user` প্রশ্ন হওয়ায় অ্যাসিস্ট্যান্টের উত্তর সম্পূর্ণ কেটে বাদ পড়ে যাবে। ফলে ওই সিকোয়েন্সের **সবগুলো `labels` হয়ে যাবে `-100`**! তখন `Σ_t m_t = 0` হয়ে `0 / 0 = NaN` Loss তৈরি করে পুরো ট্রেনিং ক্র্যাশ করিয়ে দিতে পারে! এজন্যই ট্রেনিংয়ের আগে `max_length`-এর বাইরে পড়া বা শূন্য আনমাস্কড টোকেনযুক্ত স্যাম্পল ফিল্টার করে বাদ দিতে হয়।

</details>

---

## 13.9 Test and Verify

স্ক্রিপ্টটি রান করে প্রতিটি টোকেনের মাস্কিং টেবিল ও গ্র্যাডিয়েন্ট যাচাই করুন:

```bash
python nextgen-ft-lab/ch13_chat_templates_and_masking.py
```

**Expected Output (সংক্ষিপ্ত অংশবিশেষ):**

```text
Loading tokenizer: Qwen/Qwen2.5-3B-Instruct
EOS token : '<|im_end|>' (ID=151645)
PAD token : '<|endoftext|>' (ID=151643)

=== Rendered Qwen2.5 ChatML String (Multi-Turn) ===
<|im_start|>system
আপনি একজন সংক্ষিপ্ত বাংলা AI টিউটর।<|im_end|>
<|im_start|>user
LoRA কী?<|im_end|>
<|im_start|>assistant
লো-র‍্যাঙ্ক অ্যাডাপ্টার মেথড।<|im_end|>
<|im_start|>user
মার্জ করা যায়?<|im_end|>
<|im_start|>assistant
হ্যাঁ, শূন্য লেটেন্সিতে।<|im_end|>

=== Token-by-Token Masking Audit ===
Pos |     ID | Attn |  Label | Status      | Token Text
--------------------------------------------------------------------
  0 | 151644 |    1 |   -100 | MASKED -100 | '<|im_start|>'
  1 |   8948 |    1 |   -100 | MASKED -100 | 'system'
...
  ... | 151644 |    1 |   -100 | MASKED -100 | '<|im_start|>'
  ... |  77091 |    1 |   -100 | MASKED -100 | 'assistant'
  ... |    198 |    1 |   -100 | MASKED -100 | '\n'
  ... |  ...   |    1 |    ... | TRAINED     | (অ্যাসিস্ট্যান্টের বাংলা টোকেনগুলো)
  ... | 151645 |    1 | 151645 | TRAINED     | '<|im_end|>'
...
end-1 | 151643 |    0 |   -100 | MASKED -100 | '<|endoftext|>'
  end | 151643 |    0 |   -100 | MASKED -100 | '<|endoftext|>'

=== PyTorch -100 Masking Verification ===
Total shifted positions : ...
Unmasked (trained) pos  : ... (ONLY assistant content + <|im_end|>)
Simulated CE Loss       : ~12.4xxx
Sum |grad| on -100 pos  : 0.000000  <-- Must be 0.0!
Sum |grad| on trained   : 1.000000  <-- Non-zero updates!
```

*(বাস্তব আউটপুটে `Sum |grad| on -100 pos: 0.000000` দেখে আপনি ১০০% নিশ্চিত হতে পারবেন যে প্রম্পট ও PAD টোকেনের কোনো গ্র্যাডিয়েন্ট ওয়েট আপডেটে যাচ্ছে না!)*

---

## 13.10 Common Mistakes and Troubleshooting

| সাধারণ ভুল / সমস্যা | কেন ঘটে | সমাধান |
|---|---|---|
| **ট্রেনিংয়ে এক টেমপ্লেট, ইনফারেন্সে আরেক টেমপ্লেট** | ট্রেনিংয়ে Alpaca স্ট্রিং ব্যবহার করে ইনফারেন্সে `apply_chat_template()` চালানো | ট্রেনিং ও ইনফারেন্স **উভয় স্থানেই** একই `tokenizer.apply_chat_template()` ব্যবহার করুন। |
| **দুইবার Special Token ঢুকে যাওয়া (`<|bos|><|bos|>`)** | `apply_chat_template()`-এর পর `tokenizer(..., add_special_tokens=True)` চালানো | টেমপ্লেট অ্যাপ্লাই করার পর টোকেনাইজেশনে `add_special_tokens=False` দিন। |
| **All-`-100` স্যাম্পল থেকে `NaN` Loss** | Truncation-এর কারণে পুরো অ্যাসিস্ট্যান্ট উত্তর কেটে যাওয়া | ডেটা প্রিপ্রসেসিংয়ে চেক করুন `any(l != -100 for l in labels)`; না থাকলে স্যাম্পল ড্রপ করুন বা `max_length` বাড়ান। |
| **Batched Generation-এ অদ্ভুত আউটপুট** | ইনফারেন্সে `padding_side="right"` রেখে ব্যাচ জেনারেট করা | ট্রেনিংয়ে `padding_side="right"`, কিন্তু ব্যাচড `model.generate()`-এর আগে অবশ্যই `tokenizer.padding_side = "left"` করুন। |

---

## 13.11 Experiment

`ch13_chat_templates_and_masking.py`-এ একটি ছোট পরীক্ষা চালান:
1. `tokenize_with_assistant_masking()` ফাংশনে `max_length = 20` করে রান করুন।
2. দেখবেন Truncation-এর কারণে প্রথম `assistant` টার্ন শুরু হওয়ার আগেই সিকোয়েন্স কেটে গেছে, ফলে `Unmasked (trained) pos : 0` এবং **`Simulated CE Loss : nan`** চলে এসেছে!

মাত্র ২ লাইনের এই পরীক্ষাই আপনাকে চোখে আঙুল দিয়ে দেখিয়ে দেবে কেন প্রোডাকশন ডেটা পাইপলাইনে টোকেন দৈর্ঘ্য অডিট ও `all(-100)` ভ্যালিডেশন ছাড়া ট্রেনিং শুরু করা কখনোই নিরাপদ নয়।

---

## 13.12 Checkpoint

- [ ] Alpaca, ShareGPT এবং Canonical `messages` ফরম্যাটের পার্থক্য কী এবং কেন `messages` ফরম্যাটে ডেটা সংরক্ষণ করা সেরা?
- [ ] `tokenizer.apply_chat_template()` কীভাবে ChatML রেন্ডার করে এবং `add_generation_prompt` কখন `True`/`False` হয়?
- [ ] অ্যাসিস্ট্যান্টের উত্তরের শেষের `<|im_end|>` (EOS) টোকেন কেন কখনোই `-100` দিয়ে মাস্ক করা যাবে না?
- [ ] Training-এ `right` padding বনাম Batched Inference-এ `left` padding কেন ব্যবহৃত হয়?
- [ ] PyTorch-এ `-100` Label Masking কীভাবে লস ফাংশনের লব ও হর উভয়কে প্রভাবিত করে?

---

## 13.13 Chapter Summary

- **Canonical `messages` + JSONL:** আধুনিক ফাইন-টিউনিংয়ে ডেটাসেট `.jsonl` ফাইলে `messages` (`system`, `user`, `assistant`) ফরম্যাটে রাখা সেরা অভ্যাস।
- **Chat Templates (`apply_chat_template`):** প্রতিটি মডেলের নিজস্ব Special Token (যেমন Qwen2.5-এ `<|im_start|>`, `<|im_end|>`) সঠিকভাবে বসাতে সবসময় মডেলের অফিসিয়াল Chat Template ব্যবহার করুন।
- **EOS ও PAD সতর্কতা:** উত্তরের শেষের EOS টোকেন আনমাস্কড থাকতে হবে যাতে মডেল থামা শেখে; PAD টোকেনে `attention_mask=0` এবং `labels=-100` উভয়ই প্রয়োজন।
- **Completion-Only `-100` Masking:** `CrossEntropyLoss(ignore_index=-100)` প্রম্পট ও PAD টোকেনকে লস এবং গ্র্যাডিয়েন্ট থেকে বাদ দিয়ে মডেলকে কেবল `assistant` উত্তর শেখায় মনোযোগী করে।

**পরবর্তী ধাপ:** ChatML স্ট্রিং থেকে টোকেন ID তৈরির সময় ঠিক ভেতরে কী ঘটে? কেন ইংরেজির চেয়ে **বাংলা টেক্সটে ২–৪ গুণ বেশি টোকেন** খরচ হয় (Token Fertility), BPE/WordPiece/Unigram/SentencePiece কীভাবে কাজ করে, আর **Sequence Packing** ও **Dynamic Padding** কীভাবে ট্রেনিং গতি `2×–4×` বাড়ায়? এগুলো সব আমরা শিখব Part IV-এর শেষ অধ্যায় **Chapter 14: Tokenization and Sequence Processing**-এ।

---

## 13.14 Additional Resources

- **Hugging Face Chat Templates Guide:** [Templates for Chat Models (Transformers Official Docs)](https://huggingface.co/docs/transformers/main/en/chat_templating)
- **PyTorch CrossEntropyLoss (`ignore_index=-100`):** [PyTorch Official Documentation](https://pytorch.org/docs/stable/generated/torch.nn.CrossEntropyLoss.html)
- **Qwen2.5 Model Card & ChatML Spec:** [Qwen/Qwen2.5-3B-Instruct on Hugging Face](https://huggingface.co/Qwen/Qwen2.5-3B-Instruct)
- **TRL Dataset Formats (`messages` & Completion-only):** [Hugging Face TRL SFT Dataset Formats](https://huggingface.co/docs/trl/sft_trainer#dataset-format-support)
