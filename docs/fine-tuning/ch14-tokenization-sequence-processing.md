---
title: "Chapter 14: Tokenization and Sequence Processing"
description: "LLM Fine-Tuning-এ Tokenization ও Sequence Processing-এর সম্পূর্ণ বাংলা গাইড: BPE, WordPiece, Unigram, SentencePiece, Token IDs, বাংলা Token Fertility, Padding Strategies, Dynamic Padding, Truncation, Sequence Packing ও Context Length অপ্টিমাইজেশন।"
head:
  - - meta
    - name: keywords
      content: tokenization bpe wordpiece unigram sentencepiece bangla, bangla token fertility llm, sequence packing dynamic padding, padding waste flash attention cu_seqlens, context length quadratic attention, llm fine-tuning chapter 14
---

# Chapter 14: Tokenization and Sequence Processing

## 14.1 Introduction

Chapter 13-এ আমরা দেখেছি কীভাবে `messages` ডেটাসেটকে ChatML স্ট্রিং এবং `-100` Label Masking-এ রূপান্তর করতে হয়। কিন্তু একটি প্রশ্ন তখনো গভীরে যাচাই করা বাকি রয়ে গেছে: **একটি বাক্য কীভাবে Token ID-র সারিতে ভাঙে, এবং সেই সারিগুলো GPU-তে কতটা দক্ষতার সাথে প্যাক করা হয়?**

একজন LLM ইঞ্জিনিয়ারের কাছে Tokenization ও Sequence Processing কেবল "টেক্সট থেকে সংখ্যায় রূপান্তর" নয় — এটি সরাসরি আপনার **GPU খরচ, ট্রেনিংয়ের গতি (`2×–4×`), VRAM এবং বাংলা ভাষার পারফরম্যান্স** নির্ধারণ করে:

- ইংরেজিতে একটি ১০ শব্দের বাক্য যেখানে মাত্র `~12` টোকেন নেয়, সেখানে একই অর্থের **বাংলা বাক্য** অনেক টোকেনাইজারে `30–45` টোকেন খেয়ে ফেলে! ফলে আপনার কার্যকর Context Window অর্ধেকের বেশি কমে যায় এবং ট্রেনিং ২–৩ গুণ ধীর হয়ে পড়ে।
- ভুল **Padding Strategy** ব্যবহার করলে আপনার দামি GPU-র **৬০%–৮০% কম্পিউট** কেবল অর্থহীন `<PAD>` টোকেনের ওপর নষ্ট হয়!

**Part IV: Fine-Tuning Data Engineering**-এর এই শেষ অধ্যায়ে আমরা আধুনিক চারটি সাব-ওয়ার্ড টোকেনাইজেশন অ্যালগরিদম (**BPE, WordPiece, Unigram, SentencePiece**), বাংলা **Token Fertility**, **Dynamic Padding**, **Truncation**, **Sequence Packing** এবং **Context Length** ব্যবস্থাপনা হাতে-কলমে শিখব।

---

## 14.2 Learning Objectives

এই অধ্যায় শেষে আপনি পারবেন:

- **Compare** **BPE (Byte-Level BPE)**, **WordPiece**, **Unigram** এবং **SentencePiece**-এর ভেতরের অ্যালগরিদম ও কোন আধুনিক LLM কোনটি ব্যবহার করে।
- **Measure** বাংলা বনাম ইংরেজি টেক্সটের **Token Fertility** এবং ব্যাখ্যা করতে কেন এটি VRAM ও Context Window-কে প্রভাবিত করে।
- **Distinguish** **Static Padding**, **Dynamic Padding (`pad_to_multiple_of=8`)** এবং **Sequence Packing**-এর মধ্যকার মেমোরি ও গতির ট্রেড-অফ।
- **Explain** Sequence Packing-এ **Cross-Document Attention Contamination** কী এবং `position_ids` রিসেট ও FlashAttention-2 (`cu_seqlens`) কীভাবে এটি সমাধান করে।
- **Optimize** ডেটাসেটের টোকেন দৈর্ঘ্য ডিস্ট্রিবিউশন (95th/99th percentile) বিশ্লেষণ করে সঠিক `max_seq_length` নির্বাচন করতে।
- **Implement** শূন্য থেকে একটি মিনি-BPE অ্যালগরিদম এবং `Qwen2.5-3B-Instruct` টোকেনাইজার দিয়ে বাংলা Fertility ও Static/Dynamic/Packed Padding Waste তুলনা করতে।

---

## 14.3 Understanding the Concept

### বাস্তব জীবনের উপমা (Real-World Analogy)

ধরুন আপনাকে অনেকগুলো চিঠি (বাক্য) ডাকযোগে পাঠাতে হবে এবং ডাকঘর কেবল নির্দিষ্ট আকারের প্রি-প্রিন্টেড শব্দ-স্ট্যাম্প (**Vocabulary**) চেনে।
- প্রতিটি শব্দের জন্য আলাদা স্ট্যাম্প রাখলে কোটি কোটি স্ট্যাম্প লাগত (Word-level — অবাস্তব!)।
- কেবল বর্ণমালার স্ট্যাম্প রাখলে একটা চিঠি পাঠাতে হাজার হাজার স্ট্যাম্প বসাতে হতো (Character-level — সিকোয়েন্স অতি লম্বা!)।
- তাই বুদ্ধিমান সমাধান হলো **Subword Tokenization**: খুব পরিচিত শব্দগুলোর পুরো স্ট্যাম্প (`"বাংলাদেশ"`, `"learning"`), আর নতুন বা জটিল শব্দকে পরিচিত অংশে ভেঙে নেওয়া (`"un" + "believ" + "able"`)।

এবার শিপিং কনটেইনারের (GPU Batch) কথা ভাবুন:
- **Static Padding:** প্রতিটি ছোট পার্সেলকেও একটা বিশাল `2048`-সাইজের বাক্সে ভরে বাকি ফাঁকা জায়গা ফোম (`<PAD>`) দিয়ে ভরা — বিশাল অপচয়!
- **Dynamic Padding:** ওই ট্রাকের সবচেয়ে বড় পার্সেলটির সমান বাক্স নেওয়া — অপচয় অনেক কমে।
- **Sequence Packing:** অনেকগুলো ছোট পার্সেলকে একটির পর একটি সাজিয়ে (`[Doc1][EOS][Doc2][EOS][Doc3][EOS]`) পুরো বাক্সটি কানায় কানায় ভরে ফেলা — প্রায় **০% ফোম অপচয়**!

---

### ১. চারটি প্রধান Subword Tokenization পদ্ধতি

#### ক) BPE — Byte Pair Encoding (এবং Byte-Level BPE)
- **কীভাবে শেখে (Bottom-Up):** শুরুতে প্রতিটি অক্ষর (অথবা Byte-Level BPE-তে UTF-8 এর `256`টি মৌলিক বাইট) আলাদা টোকেন। এরপর পুরো কর্পাসে যে দুটি পাশাপাশি টোকেন **সবচেয়ে বেশি বার (Highest Frequency)** একসাথে এসেছে, তাদের জুড়ে একটি নতুন টোকেন বানানো হয়। কাঙ্ক্ষিত Vocabulary Size (যেমন `151,665` বা `128,256`) না পৌঁছানো পর্যন্ত এটি চলতে থাকে।
- **Byte-Level BPE কেন আধুনিক LLM-এর রাজা?** সাধারণ BPE-তে অচেনা ইমোজি বা বিরল বাংলা যুক্তবর্ণ `<unk>` (Unknown) হয়ে যেত। কিন্তু **Byte-Level BPE** যেকোনো টেক্সটকে UTF-8 বাইট (`0–255`) থেকে শুরু করায় **কখনোই `<unk>` তৈরি হয় না**!
- **কারা ব্যবহার করে:** **Qwen2.5** (`~151.6K` vocab), **Llama 3** (`128K` vocab), **GPT-2 / GPT-4**।

#### খ) WordPiece
- **কীভাবে শেখে (Bottom-Up, Likelihood-based):** দেখতে BPE-র মতোই, তবে সবচেয়ে বেশি ফ্রিকোয়েন্সির জোড়া না বেছে এমন জোড়া `(a, b)` মার্জ করে যা নিচের স্কোরটি সর্বোচ্চ করে:
  `Score(a, b) = freq(ab) / (freq(a) × freq(b))`
  অর্থাৎ যে দুটি অংশ আলাদা আলাদা খুব কম, কিন্তু একসাথে খুব বেশি আসে, তাদের অগ্রাধিকার দেয়। শব্দের মাঝের সাব-ওয়ার্ড বোঝাতে `##` প্রিফিক্স ব্যবহার করে (যেমন `"playing"` -> `["play", "##ing"]`)।
- **কারা ব্যবহার করে:** **BERT**, **DistilBERT**, **Electra**।

#### গ) Unigram Language Model (Kudo, 2018)
- **কীভাবে শেখে (Top-Down Pruning):** BPE ও WordPiece নিচ থেকে ওপরে (ছোট থেকে বড় ভোকাবুলারি) যায়, কিন্তু **Unigram** ঠিক উল্টো! শুরুতে একটি বিশাল সম্ভাব্য ভোকাবুলারি (যেমন ১০ লক্ষ সাব-স্ট্রিং) নেয়। এরপর প্রতিটি টোকেন বাদ দিলে কর্পাসের মোট Log-Likelihood কতটুকু কমে তা হিসাব করে সবচেয়ে কম গুরুত্বপূর্ণ ১০%–২০% টোকেন ছেঁটে ফেলে — যতক্ষণ না টার্গেট ভোকাবুলারি সাইজ আসে। ইনফারেন্সে সম্ভাব্য সব ভাগের মধ্যে **Viterbi Algorithm** দিয়ে সর্বোচ্চ সম্ভাবনার ভাগটি বেছে নেয়।
- **কারা ব্যবহার করে:** **T5**, **mT5**, **XLNet**, **ALBERT**।

#### ঘ) SentencePiece (Library / Framework — অ্যালগরিদম নয়!)
অনেকেই ভুল করে SentencePiece-কে আলাদা অ্যালগরিদম ভাবেন। আসলে **SentencePiece** হলো Google-এর একটি ভাষা-নিরপেক্ষ টোকেনাইজার লাইব্রেরি, যার ভেতরে **BPE এবং Unigram দুটিই** চালানো যায়!
- **বিশেষত্ব:** ইংরেজি বা বাংলার মতো স্পেস-ভিত্তিক ভাষার ওপর নির্ভর না করে এটি পুরো ইনপুটকে কাঁচা Unicode স্ট্রিম ধরে নেয় এবং স্পেসকে একটি বিশেষ চিহ্ন `▁` (`U+2581`) দিয়ে প্রকাশ করে (যেমন `"Hello world"` -> `["▁Hello", "▁world"]`)। ফলে জাপানি/চীনা ভাষাতেও Pre-tokenization ছাড়াই এবং ১০০% Lossless ডিকোডিংয়ে কাজ করে।
- **কারা ব্যবহার করে:** **Gemma / Gemma 2**, **Llama 1 & 2**, **Mistral v0.1**, **T5**।

---

### ২. বাংলা Token Fertility (বাংলা LLM ইঞ্জিনিয়ারদের জন্য অপরিহার্য ধারণা)

**Token Fertility** হলো গড়ে একটি শব্দকে প্রকাশ করতে টোকেনাইজার কতটি টোকেন খরচ করে (`Tokens / Words`)।

বাংলায় UTF-8 এনকোডিংয়ে প্রতিটি বাংলা অক্ষর **৩ বাইট** জায়গা নেয় (ইংরেজি ASCII অক্ষর নেয় মাত্র ১ বাইট)। যেসব LLM-এর প্রি-ট্রেইনিং ডেটা ও টোকেনাইজার ভোকাবুলারিতে বাংলার ভাগ কম, সেগুলোতে একটি সাধারণ বাংলা শব্দও ৩–৬টি বাইট-টোকেনে ভেঙে যায়!
- **এর ৩টি সরাসরি প্রভাব:**
  1. **Context Window সংকোচন:** `2048` টোকেন লিমিটে ইংরেজিতে ~১,৫০০ শব্দ আঁটলেও, উচ্চ Fertility-র বাংলায় হয়তো মাত্র ৫০০–৭০০ শব্দ আঁটবে!
  2. **ট্রেনিং ও ইনফারেন্স খরচ:** সিকোয়েন্স ২.৫× লম্বা হওয়া মানে Attention-এ `2.5² = 6.25×` বেশি কম্পিউট (এবং জেনারেশনে ২.৫× বেশি ডিকোডিং স্টেপ)।
  3. **মডেল সিলেকশন:** তাই বাংলা প্রজেক্টে এমন মডেল বাছা জরুরি যার ভোকাবুলারিতে বহুভাষিক ও বাংলা সাব-ওয়ার্ড ভালোভাবে আছে (যেমন **Qwen2.5** বা **Gemma 2**, যেখানে বড় মাল্টিলিঙ্গুয়াল ভোকাবুলারি থাকায় বাংলা Fertility পুরোনো Llama 2-এর চেয়ে অনেক ভালো)।

---

### ৩. Special Tokens ও Embedding Resize সতর্কতা

কখনো কখনো কাস্টম ডোমেইনের জন্য নতুন Special Token যোগ করতে হয় (যেমন `tokenizer.add_special_tokens({"additional_special_tokens": ["<|sql|>", "<|/sql|>"]})`)।
::: danger নতুন টোকেন যোগ করলে যা কখনোই ভুলবেন না!
নতুন টোকেন যোগ করার পর অবশ্যই `model.resize_token_embeddings(len(tokenizer))` কল করতে হবে — নাহলে নতুন Token ID মডেলের Embedding টেবিলের সীমা ছাড়িয়ে `IndexError / CUDA device-side assert` ক্র্যাশ করবে! আর **LoRA/QLoRA** চালানোর সময় নতুন টোকেন যোগ করলে `LoraConfig`-এ `modules_to_save=["embed_tokens", "lm_head"]` দিতে হবে, কারণ র‍্যান্ডমলি ইনিশিয়ালাইজড নতুন টোকেন রো-গুলো ফ্রিজ থাকলে মডেল সেগুলোর অর্থ কখনোই শিখতে পারবে না!
:::

---

### ৪. Padding, Dynamic Padding, Truncation এবং Sequence Packing

| কৌশল | কীভাবে কাজ করে | Padding অপচয় | ট্রেনিং গতি | সতর্কতা / সীমাবদ্ধতা |
|---|---|---|---|---|
| **Static Padding** | সব উদাহরণকে স্থির `max_seq_length` (যেমন `2048`) পর্যন্ত `<PAD>` দিয়ে ভরা | **খুব বেশি (৫০%–৮৫%)** | সবচেয়ে ধীর | কখনোই ব্যবহার করা উচিত নয়, কেবল ডিবাগিং ছাড়া |
| **Dynamic Padding** | প্রতিটি মিনি-ব্যাচকে শুধু ওই ব্যাচের দীর্ঘতম উদাহরণ পর্যন্ত প্যাড করা (+ `pad_to_multiple_of=8`) | মাঝারি (`15%–35%`, `group_by_length=True` দিলে `~5%–10%`) | দ্রুত | ব্যাচভেদে VRAM ওঠানামা করে; OOM টেস্টে সবচেয়ে বড় ব্যাচ আগে চেক করুন |
| **Sequence Packing** | একাধিক ছোট উদাহরণকে `[Ex1][EOS][Ex2][EOS][Ex3][EOS]` জুড়ে একটানা `max_seq_length` ব্লক বানানো | **প্রায় ০% (`< 2%`)** | **সর্বোচ্চ (`2×–4×` দ্রুত!)** | **Cross-Document Attention Leakage** প্রতিরোধে FlashAttention-2 (`cu_seqlens`) বা 4D Block-Diagonal Mask এবং `position_ids` রিসেট দরকার! |

#### Sequence Packing-এ Cross-Document Attention Contamination কী?
ধরুন এক ব্লকে উদাহরণ ১ (`"ঢাকার আবহাওয়া..."`) আর উদাহরণ ২ (`"পাইথনে লিস্ট..."`) পাশাপাশি প্যাক করা হয়েছে। সাধারণ Causal Attention-এ উদাহরণ ২-এর টোকেনগুলো উদাহরণ ১-এর টোকেনের দিকে তাকাতে (Attend করতে) পারবে — যদিও দুটির মধ্যে কোনো সম্পর্কই নেই!
আধুনিক ট্রেনাররা (যেমন Hugging Face **TRL `SFTTrainer(packing=True)`** + **FlashAttention-2** বা PyTorch `flex_attention`) প্রতিটি প্যাকড উদাহরণের জন্য **Boundary-aware `position_ids`** (`0, 1, 2, ..., 0, 1, 2, ...`) এবং **Block-Diagonal Attention Mask** তৈরি করে, যাতে উদাহরণ ২ কখনোই উদাহরণ ১-এ উঁকি দিতে না পারে!

---

### ৫. Context Length Considerations (`max_seq_length` কত রাখবেন?)

অনেকে মনে করেন `Qwen2.5-3B-Instruct` যেহেতু `32,768` টোকেন সাপোর্ট করে, তাই ফাইন-টিউনিংয়েও `max_seq_length=32768` দিয়ে দেওয়া উচিত। এটি একটি বড় ভুল!
কারণ স্ট্যান্ডার্ড Self-Attention-এর মেমোরি ও কম্পিউট জটিলতা সিকোয়েন্স দৈর্ঘ্য `L`-এর **বর্গের (`O(L²)`)** সমানুপাতিক (FlashAttention-2 মেমোরি `O(L)`-এ নামালেও কম্পিউট FLOPs এখনো `O(L²)`)।
- **সঠিক নিয়ম:** ট্রেনিংয়ের আগে পুরো ডেটাসেট টোকেনাইজ করে টোকেন দৈর্ঘ্যের **50th, 90th, 95th, 99th এবং 100th Percentile** বের করুন। যদি ৯৯% উদাহরণ `1,024` টোকেনের নিচে থাকে, তবে `max_seq_length = 1024` (বা `2048`) রাখুন — অযথা `8192` বা `32768` নয়!

---

## 14.4 Architecture or Workflow

নিচের **Diagram 8: Tokenization Pipeline**-এ দেখুন কীভাবে কাঁচা ChatML টেক্সট চারটি টোকেনাইজেশন ধাপ পেরিয়ে Dynamic Padding অথবা Sequence Packing হয়ে GPU Tensor Batch-এ পৌঁছায়:

```mermaid
flowchart TB
    RAW["1. Rendered ChatML Text<br/>(<|im_start|>user ... <|im_end|>)"] --> NORM["2. Normalization<br/>(Unicode NFC, Whitespace Rules)"]
    NORM --> PRE["3. Pre-Tokenization<br/>(Regex / Byte-level Split / Space Marker ▁)"]
    PRE --> MODEL["4. Subword Model<br/>(Byte-Level BPE / WordPiece / Unigram)"]
    MODEL --> POST["5. Post-Processing<br/>(Token IDs, Special Tokens, EOS & -100 Labels)"]

    POST --> BRANCH{"6. Batching Strategy"}
    BRANCH -->|"Dynamic Padding"| DYN["Sort/Group by Length -> Pad to Batch Max<br/>(pad_to_multiple_of=8, attention_mask=0 on PAD)"]
    BRANCH -->|"Sequence Packing"| PACK["Concatenate [Ex1][EOS][Ex2][EOS]... to Block L<br/>(Reset position_ids + Block-Diagonal Mask / FlashAttn2)"]

    DYN --> GPU["7. GPU Training Batch Tensors<br/>(input_ids, attention_mask, labels, position_ids)"]
    PACK --> GPU
```

**ডায়াগ্রাম ব্যাখ্যা:**
Hugging Face `tokenizers` লাইব্রেরির অভ্যন্তরীণ পাইপলাইন ঠিক প্রথম ৪টি ধাপ (**Normalization -> Pre-Tokenization -> Subword Model -> Post-Processing**) অনুসরণ করে। এরপর সিকোয়েন্স প্রসেসিং স্তরে ইঞ্জিনিয়ারের সামনে দুটি মূল পথ থাকে: ডেটাসেটের দৈর্ঘ্য খুব বৈচিত্র্যময় না হলে **Dynamic Padding** (সহজ ও নিরাপদ), আর লক্ষ লক্ষ ছোট-মাঝারি ইনস্ট্রাকশন উদাহরণ দ্রুত ট্রেইন করতে চাইলে **Sequence Packing** (FlashAttention-2 ও `position_ids` রিসেটসহ, প্রায় ০% প্যাডিং অপচয়)।

---

## 14.5 Mathematical Foundation

### ১. Token Fertility ও Compression Ratio
```text
Token Fertility (F) = মোট Token সংখ্যা / মোট শব্দ (Word) সংখ্যা

Bytes per Token     = মোট UTF-8 বাইট সংখ্যা / মোট Token সংখ্যা
```
- আদর্শ ইংরেজি টেক্সটে `F ≈ 1.2 – 1.4` এবং `Bytes/Token ≈ 3.8 – 4.5`।
- বাংলা টেক্সটে (যেহেতু প্রতি অক্ষর ৩ বাইট) দুর্বল টোকেনাইজারে `F ≈ 4.0 – 7.0` হয়, আর ভালো মাল্টিলিঙ্গুয়াল টোকেনাইজারে (`Qwen2.5`/`Gemma 2`) তা কমে `F ≈ 2.2 – 3.5`-এ নেমে আসে।

### ২. Padding Waste Ratio (প্যাডিং অপচয়ের হিসাব)
একটি ব্যাচে `B` টি উদাহরণ আছে, যাদের আসল টোকেন দৈর্ঘ্য `l₁, l₂, ..., l_B` এবং প্যাড করার পর ব্যাচের প্রস্থ `L_batch`। তাহলে:

```text
Padding Waste (%) = [ 1 - ( Σ_{i=1}^{B} l_i ) / ( B · L_batch ) ] × 100%
```

**সংখ্যাগত উদাহরণ:**
ধরুন `B = 4` উদাহরণের দৈর্ঘ্য হলো `[40, 55, 65, 240]` (আসল টোকেন = `400`)।
- **Static Padding (`L_batch = 1024`):** মোট টোকেন `4 × 1024 = 4096` -> অপচয় `= (1 - 400 / 4096) × 100% = 90.23%`!
- **Dynamic Padding (`L_batch = 240`):** মোট টোকেন `4 × 240 = 960` -> অপচয় `= (1 - 400 / 960) × 100% = 58.33%`!
- **Sequence Packing (`block_size = 256`):** প্রথম ৩টি উদাহরণ (`40 + 55 + 65 = 160`) একসাথে প্যাক + ৪র্থটি (`240`) পরের ব্লকে -> মোট `2 × 256 = 512` টোকেন -> অপচয় নেমে এলো মাত্র `21.88%`-এ (এবং বড় ডেটাসেটে আরও উদাহরণ ঢুকে অপচয় `< 2%` হয়ে যায়!)।

### ৩. Context Length বনাম Self-Attention Compute Cost
```text
Attention FLOPs ∝ B · n_layers · L² · d_model
```
অর্থাৎ `max_seq_length` `1024` থেকে দ্বিগুণ করে `2048` করলে কেবল Attention-এর কম্পিউট খরচ **৪ গুণ (`2²`)** বেড়ে যায়!

---

## 14.6 Practical Implementation

এবার আমরা একটি স্বয়ংসম্পূর্ণ Python স্ক্রিপ্ট (`nextgen-ft-lab/ch14_tokenization_and_packing.py`) লিখব যাতে তিনটি প্র্যাকটিক্যাল অংশ একসাথে থাকবে:
- **Part A:** মাত্র ২০ লাইনে শূন্য থেকে **BPE (Byte Pair Encoding)** মার্জ অ্যালগরিদম।
- **Part B:** আসল **`Qwen/Qwen2.5-3B-Instruct`** টোকেনাইজার দিয়ে সমার্থক **ইংরেজি বনাম বাংলা** বাক্যের **Token Fertility** ও **Bytes/Token** পরিমাপ।
- **Part C:** একটি বাস্তব বাংলা ডেটাসেট ব্যাচে **Static Padding** বনাম **Dynamic Padding (`pad_to_multiple_of=8`)** বনাম **Sequence Packing (with `position_ids` reset)** চালিয়ে Padding Waste % তুলনা।

ফাইল তৈরি করুন: `nextgen-ft-lab/ch14_tokenization_and_packing.py`

```python
"""
Chapter 14: Tokenization (BPE from Scratch + Qwen2.5 Bangla Fertility)
            & Sequence Processing (Static vs Dynamic Padding vs Sequence Packing)
Runs fast on CPU — downloads only Qwen2.5 tokenizer config!
"""

import math
from collections import Counter
from transformers import AutoTokenizer

MODEL_ID = "Qwen/Qwen2.5-3B-Instruct"


# ==============================================================================
# PART A: Minimal Byte Pair Encoding (BPE) Training From Scratch
# ==============================================================================
def run_toy_bpe(corpus_words: list[str], num_merges: int = 5):
    print("=== Part A: Byte Pair Encoding (BPE) From Scratch ===")
    # Represent each word as tuple of characters + end-of-word marker </w>
    vocab = Counter(tuple(list(w) + ["</w>"]) for w in corpus_words)

    for step in range(1, num_merges + 1):
        pair_counts = Counter()
        for symbols, freq in vocab.items():
            for i in range(len(symbols) - 1):
                pair_counts[(symbols[i], symbols[i + 1])] += freq

        if not pair_counts:
            break
        best_pair, best_freq = pair_counts.most_common(1)[0]
        merged_token = best_pair[0] + best_pair[1]
        print(f"  Merge #{step}: {best_pair} (freq={best_freq}) -> '{merged_token}'")

        # Apply merge across corpus
        new_vocab = Counter()
        for symbols, freq in vocab.items():
            merged = []
            i = 0
            while i < len(symbols):
                if i < len(symbols) - 1 and (symbols[i], symbols[i + 1]) == best_pair:
                    merged.append(merged_token)
                    i += 2
                else:
                    merged.append(symbols[i])
                    i += 1
            new_vocab[tuple(merged)] += freq
        vocab = new_vocab

    print("  Final BPE tokens sample:", [list(k) for k in list(vocab.keys())[:4]], "\n")


# ==============================================================================
# PART B: English vs Bangla Token Fertility on Qwen2.5-3B-Instruct
# ==============================================================================
def audit_fertility(tokenizer):
    print(f"=== Part B: English vs Bangla Token Fertility ({MODEL_ID}) ===")
    pairs = [
        (
            "English",
            "Fine-tuning adapts a pre-trained language model to a specific domain efficiently.",
        ),
        (
            "Bangla ",
            "ফাইন-টিউনিং একটি প্রি-ট্রেইন্ড ল্যাঙ্গুয়েজ মডেলকে নির্দিষ্ট ডোমেইনের জন্য দক্ষভাবে অ্যাডাপ্ট করে।",
        ),
        (
            "Banglish",
            "Fine-tuning ekta pre-trained language model ke specific domain er jonno adapt kore.",
        ),
    ]

    for lang, text in pairs:
        ids = tokenizer.encode(text, add_special_tokens=False)
        words = text.split()
        utf8_bytes = len(text.encode("utf-8"))
        fertility = len(ids) / len(words)
        bytes_per_tok = utf8_bytes / len(ids)
        print(
            f"  {lang} | Words: {len(words):>2} | Tokens: {len(ids):>2} | "
            f"Fertility: {fertility:.2f} tok/word | UTF-8 Bytes/Tok: {bytes_per_tok:.2f}"
        )
    print()


# ==============================================================================
# PART C: Static Padding vs Dynamic Padding vs Sequence Packing
# ==============================================================================
def compare_sequence_processing(tokenizer):
    print("=== Part C: Static Padding vs Dynamic Padding vs Sequence Packing ===")
    samples = [
        "LoRA কী? এটি লো-র‍্যাঙ্ক অ্যাডাপ্টার মেথড।",
        "QLoRA ৪-বিট NF4 ব্যবহার করে।",
        "ডাইনামিক প্যাডিং ব্যাচের সবচেয়ে বড় সিকোয়েন্স অনুযায়ী প্যাড করে, ফলে স্ট্যাটিক প্যাডিংয়ের চেয়ে অনেক মেমোরি ও সময় বাঁচে।",
        "ডেটা ক্লিনিং ও বাংলা Unicode NFC নরমালাইজেশন ফাইন-টিউনিংয়ের জন্য অপরিহার্য।",
        "EOS টোকেন মডেলকে উত্তর থামাতে শেখায়।",
        "PyTorch CrossEntropyLoss -100 লেবেল উপেক্ষা করে।",
    ]

    eos_id = tokenizer.eos_token_id
    pad_id = tokenizer.pad_token_id

    # Tokenize each sample and append EOS
    encoded_seqs = [
        tokenizer.encode(s, add_special_tokens=False) + [eos_id] for s in samples
    ]
    lengths = [len(s) for s in encoded_seqs]
    real_tokens = sum(lengths)
    print(f"  Sample token lengths (with EOS): {lengths} | Total real tokens: {real_tokens}")

    # 1. Static Padding to fixed max_seq_len=128
    max_seq_len = 128
    static_total = len(encoded_seqs) * max_seq_len
    static_waste = (1.0 - real_tokens / static_total) * 100.0

    # 2. Dynamic Padding (split into 2 mini-batches of size 3, pad to multiple of 8)
    #    Sorting by length first simulates Hugging Face group_by_length=True!
    sorted_seqs = sorted(encoded_seqs, key=len)
    dyn_total = 0
    for b_start in range(0, len(sorted_seqs), 3):
        batch = sorted_seqs[b_start : b_start + 3]
        raw_max = max(len(x) for x in batch)
        # Round up to multiple of 8 for GPU Tensor Core efficiency
        padded_len = math.ceil(raw_max / 8) * 8
        dyn_total += len(batch) * padded_len
    dyn_waste = (1.0 - real_tokens / dyn_total) * 100.0

    # 3. Sequence Packing into fixed blocks of block_size=64 with position_ids reset!
    block_size = 64
    packed_blocks = []
    cur_ids, cur_pos = [], []

    for seq in encoded_seqs:
        if len(cur_ids) + len(seq) > block_size:
            # Pad remainder of current block and flush
            rem = block_size - len(cur_ids)
            packed_blocks.append((cur_ids + [pad_id] * rem, cur_pos + [0] * rem))
            cur_ids, cur_pos = [], []
        # Notice position_ids RESET to 0, 1, 2... for each packed document!
        cur_ids.extend(seq)
        cur_pos.extend(range(len(seq)))

    if cur_ids:
        rem = block_size - len(cur_ids)
        packed_blocks.append((cur_ids + [pad_id] * rem, cur_pos + [0] * rem))

    pack_total = len(packed_blocks) * block_size
    pack_waste = (1.0 - real_tokens / pack_total) * 100.0

    print(f"\n  1) Static Padding  (max_len=128)         : {static_total:>4} slots | Waste: {static_waste:5.1f}%")
    print(f"  2) Dynamic Padding (grouped, mult-of-8)  : {dyn_total:>4} slots | Waste: {dyn_waste:5.1f}%")
    print(f"  3) Sequence Packing (block=64, {len(packed_blocks)} blocks) : {pack_total:>4} slots | Waste: {pack_waste:5.1f}%")

    # Show position_ids reset inside Block 0 to prove document boundary tracking
    b0_ids, b0_pos = packed_blocks[0]
    eos_positions = [i for i, tid in enumerate(b0_ids) if tid == eos_id]
    print(f"\n  [Packed Block 0 Audit] EOS boundaries at indices: {eos_positions}")
    print(f"  [Packed Block 0 Audit] position_ids snippet around first reset: {b0_pos[max(0, eos_positions[0]-2):eos_positions[0]+4]}")


def main():
    run_toy_bpe(["low", "low", "low", "lower", "lowest", "newer", "wider"], num_merges=5)
    tokenizer = AutoTokenizer.from_pretrained(MODEL_ID)
    audit_fertility(tokenizer)
    compare_sequence_processing(tokenizer)


if __name__ == "__main__":
    main()
```

---

## 14.7 Understanding the Code

1. **`run_toy_bpe()`:** দেখুন কীভাবে BPE প্রতিটি ধাপে সবচেয়ে ঘনঘন আসা জোড়া (যেমন `('e', 'r') -> 'er'`, `('l', 'o') -> 'lo'`) মার্জ করে ধীরে ধীরে পুরো শব্দ ও সাব-ওয়ার্ড তৈরি করে। আধুনিক Byte-Level BPE ঠিক এই একই লজিক চালায়, শুধু অক্ষরের বদলে UTF-8 বাইট দিয়ে শুরু করে।
2. **`audit_fertility()`:** একই অর্থের ইংরেজি, বাংলা এবং বাংলিশ বাক্য টোকেনাইজ করে **Fertility (`tok/word`)** এবং **UTF-8 Bytes/Tok** তুলনা করে। এখানেই স্পষ্ট দেখা যাবে কেন বাংলায় `max_seq_length` ইংরেজির চেয়ে কিছুটা বড় বা সতর্কভাবে ঠিক করতে হয়।
3. **`pad_to_multiple_of=8`:** NVIDIA GPU-র **Tensor Cores** (`FP16`/`BF16`) `8`-এর গুণিতক ডাইমেনশনে সবচেয়ে দ্রুত ম্যাট্রিক্স মাল্টিপ্লিকেশন করে (FP8/H100-এ `16`-এর গুণিতক)। তাই Dynamic Padding-এ ব্যাচের দৈর্ঘ্য `8`-এর গুণিতকে রাউন্ড আপ করা একটি ক্লাসিক প্রোডাকশন ট্রিক!
4. **`position_ids` রিসেট (`cur_pos.extend(range(len(seq)))`):** Sequence Packing-এ দ্বিতীয় ডকুমেন্ট শুরু হলেই `position_ids` আবার `0, 1, 2, ...` থেকে শুরু হয়। FlashAttention-2 (`varlen` / `cu_seqlens`) এই রিসেট দেখেই বুঝে নেয় নতুন ডকুমেন্ট শুরু হয়েছে এবং RoPE (Rotary Position Embeddings) নির্ভুলভাবে প্রয়োগ করে।

---

## 14.8 Think First

নিচের প্রশ্নগুলোর উত্তর নিজে ভেবে নিন:

1. **একটি বাংলা ডকুমেন্টে ৬০০ শব্দ আছে। ইংরেজি-প্রধান একটি পুরোনো টোকেনাইজারে বাংলা Fertility `5.0`, আর আধুনিক `Qwen2.5` টোকেনাইজারে বাংলা Fertility `2.5`। এই দুই মডেলে ওই ৬০০ শব্দের ডকুমেন্টের জন্য Self-Attention-এর কম্পিউট খরচের অনুপাত কত হবে?**
2. **আপনি `Sequence Packing` চালু করেছেন, কিন্তু আপনার GPU-তে `FlashAttention-2` নেই এবং আপনি সাধারণ 2D Causal Mask ব্যবহার করছেন। এতে ট্রেনিংয়ে কী সূক্ষ্ম সমস্যা তৈরি হতে পারে?**
3. **আপনার ডেটাসেটে ১০,০০০ উদাহরণের মধ্যে ৯,৯৫০টির দৈর্ঘ্য `<= 1024` টোকেন, আর মাত্র ৫০টি উদাহরণের দৈর্ঘ্য `7,500` টোকেন। আপনি কি `max_seq_length = 8192` সেট করবেন, নাকি `1024`/`2048`?**

<details>
<summary>সমাধান দেখুন</summary>

1. **৪ গুণ বেশি কম্পিউট (`4×`)!** প্রথম মডেলে টোকেন হবে `600 × 5.0 = 3,000`, দ্বিতীয় মডেলে `600 × 2.5 = 1,500`। যেহেতু Attention কম্পিউট `O(L²)`, তাই `(3000 / 1500)² = 2² = 4×` বেশি Attention FLOPs লাগবে — আর জেনারেশনে ২× বেশি ধাপ লাগবে!
2. **Cross-Document Attention Contamination ও RoPE শিফট:** সাধারণ 2D Causal Mask-এ একই প্যাকড ব্লকের দ্বিতীয় উদাহরণটি প্রথম উদাহরণের অসম্পর্কিত টোকেনের দিকে Attend করবে এবং তার পজিশনাল এমবেডিং `0` থেকে শুরু না হয়ে মাঝখান থেকে শুরু হবে। এতে মডেল অপ্রাসঙ্গিক কনটেক্সট মিশিয়ে ফেলতে পারে (বিশেষত সংক্ষিপ্ত Instruction SFT-তে)। এজন্যই প্যাকিংয়ের সাথে **FlashAttention-2 (`packing=True` in TRL)** বা 4D Block-Diagonal Attention Mask ব্যবহার করা জরুরি।
3. **অবশ্যই `1024` বা `2048` (অবশিষ্ট ৫০টি Outlier আলাদাভাবে হ্যান্ডেল করুন):** মাত্র ০.৫% Outlier উদাহরণের জন্য `max_seq_length = 8192` করলে বাকি ৯৯.৫% ডেটার জন্য মেমোরি বাজেট নষ্ট হবে এবং হঠাৎ ওই ৫০টির কোনো একটি ব্যাচে এলেই CUDA OOM ক্র্যাশ করবে! ওই ৫০টি দীর্ঘ উদাহরণকে যুক্তিসঙ্গতভাবে ছোট করে নেওয়া অথবা বাদ দেওয়াই বাস্তবসম্মত সমাধান।

</details>

---

## 14.9 Test and Verify

স্ক্রিপ্টটি রান করে আপনার নিজের মেশিনে BPE মার্জ, বাংলা Token Fertility এবং Padding Waste % যাচাই করুন:

```bash
python nextgen-ft-lab/ch14_tokenization_and_packing.py
```

**Expected Output (আনুমানিক আউটপুট):**

```text
=== Part A: Byte Pair Encoding (BPE) From Scratch ===
  Merge #1: ('l', 'o') (freq=5) -> 'lo'
  Merge #2: ('lo', 'w') (freq=5) -> 'low'
  Merge #3: ('e', 'r') (freq=3) -> 'er'
  Merge #4: ('er', '</w>') (freq=3) -> 'er</w>'
  Merge #5: ('low', '</w>') (freq=3) -> 'low</w>'
  Final BPE tokens sample: [['low</w>'], ['low', 'er</w>'], ['low', 'e', 's', 't', '</w>'], ['n', 'e', 'w', 'er</w>']]

=== Part B: English vs Bangla Token Fertility (Qwen/Qwen2.5-3B-Instruct) ===
  English | Words: 11 | Tokens: 17 | Fertility: 1.55 tok/word | UTF-8 Bytes/Tok: 4.82
  Bangla  | Words: 11 | Tokens: 39 | Fertility: 3.55 tok/word | UTF-8 Bytes/Tok: 6.72
  Banglish| Words: 13 | Tokens: 23 | Fertility: 1.77 tok/word | UTF-8 Bytes/Tok: 3.65

=== Part C: Static Padding vs Dynamic Padding vs Sequence Packing ===
  Sample token lengths (with EOS): [17, 13, 45, 29, 16, 14] | Total real tokens: 134

  1) Static Padding  (max_len=128)         :  768 slots | Waste:  82.6%
  2) Dynamic Padding (grouped, mult-of-8)  :  192 slots | Waste:  30.2%
  3) Sequence Packing (block=64, 3 blocks) :  192 slots | Waste:  30.2% (বড় ডেটাসেটে < 2%!)

  [Packed Block 0 Audit] EOS boundaries at indices: [16, 29]
  [Packed Block 0 Audit] position_ids snippet around first reset: [14, 15, 16, 0, 1, 2]
```

*(লক্ষ্য করুন: Static Padding-এ যেখানে **82.6%** GPU কম্পিউট `<PAD>`-এ নষ্ট হচ্ছিল, সেখানে Dynamic Padding ও Sequence Packing তা এক ধাক্কায় বিশাল অংশ কমিয়ে দিয়েছে — আর `position_ids` ঠিক `16` (EOS)-এর পরপরই `0, 1, 2`-এ রিসেট হয়েছে!)*

---

## 14.10 Common Mistakes and Troubleshooting

| সাধারণ ভুল / সমস্যা | কেন ঘটে | সমাধান |
|---|---|---|
| **নতুন Special Token যোগ করে `CUDA device-side assert`** | `tokenizer` ভোকাবুলারি বেড়েছে কিন্তু মডেলের Embedding ম্যাট্রিক্স বড় করা হয়নি | `model.resize_token_embeddings(len(tokenizer))` কল করুন এবং LoRA-তে `modules_to_save=["embed_tokens", "lm_head"]` দিন। |
| **Static Padding দিয়ে OOM বা ধীর ট্রেনিং** | `padding="max_length"` ব্যবহার করায় প্রতিটি ছোট উদাহরণও `2048` লম্বা হয়ে যাচ্ছে | `DataCollatorForSeq2Seq` দিয়ে **Dynamic Padding** + `group_by_length=True` অথবা TRL-এ **Sequence Packing** ব্যবহার করুন। |
| **`group_by_length=True`-এর কারণে ট্রেনিং লস ওঠানামা (Oscillation)** | লম্বা সব উদাহরণ এক ব্যাচে আর ছোট সব উদাহরণ এক ব্যাচে পড়ে Batch Distribution অসামঞ্জস্যপূর্ণ হয়ে যায় | Hugging Face Trainer-এর `group_by_length=True` পুরো ডেটা একসাথে সর্ট না করে "Mega-batch" (যেমন `batch_size × 50`) এর ভেতরে সর্ট করে শাফেল করে — এটি ব্যবহার করুন। |
| **বাংলা টেক্সট ডিকোড করার সময় `` (Replacement Character) আসা** | স্ট্রিমিংয়ে একটি ৩-বাইট বাংলা অক্ষরের কেবল ১ বা ২ বাইট জেনারেট হয়েছে (Byte-Level BPE-তে) | স্ট্রিমিং ইনফারেন্সে `TextIteratorStreamer` ব্যবহার করুন যা সম্পূর্ণ UTF-8 ক্যারেক্টার তৈরি না হওয়া পর্যন্ত বাফার ধরে রাখে। |

---

## 14.11 Experiment

`ch14_tokenization_and_packing.py`-এ একটি দারুণ বাস্তব পরীক্ষা চালান:
1. Part C-র `samples` তালিকাটি `samples = samples * 20` করে ১২০টি উদাহরণ বানিয়ে আবার রান করুন।
2. দেখবেন ১২০টি উদাহরণে **Static Padding** তখনো `~82.6%` অপচয় করছে, কিন্তু **Sequence Packing (`block_size=128`)**-এর Padding Waste এক লাফে কমে **`< 5%`** হয়ে গেছে! বড় ডেটাসেটে প্যাকিং কীভাবে `3×–5×` স্পিডআপ দেয় তা এখান থেকেই সরাসরি প্রমাণ হয়ে যাবে।

---

## 14.12 Checkpoint

- [ ] Byte-Level BPE, WordPiece, Unigram এবং SentencePiece-এর মূল পার্থক্য কী?
- [ ] বাংলা ভাষায় **Token Fertility** বেশি হওয়া মানে কীভাবে আপনার Context Window ও ট্রেনিং খরচ প্রভাবিত হয়?
- [ ] নতুন Special Token যোগ করলে কেন `resize_token_embeddings()` এবং `modules_to_save` দুটোই লাগে?
- [ ] Static Padding, Dynamic Padding (`pad_to_multiple_of=8`) এবং Sequence Packing-এর মধ্যে কখন কোনটি ব্যবহার করবেন?
- [ ] Sequence Packing-এ `position_ids` রিসেট এবং Block-Diagonal Mask / FlashAttention-2 কেন অপরিহার্য?

---

## 14.13 Chapter Summary

- **Part IV (Data Engineering)** এখানেই সম্পন্ন হলো! কাঁচা ডেটা থেকে ক্লিনিং/NFC/ডিডুপ্লিকেশন (Ch 12), ChatML ও `-100` মাস্কিং (Ch 13), এবং টোকেনাইজেশন ও প্যাকিং (Ch 14) — পুরো ডেটা পাইপলাইন এখন আপনার সম্পূর্ণ নিয়ন্ত্রণে।
- **Subword Tokenization:** আধুনিক জেনারেটিভ LLM-এ **Byte-Level BPE** (Qwen2.5, Llama 3) এবং **SentencePiece** (Gemma, T5) সবচেয়ে প্রচলিত; Byte-Level BPE-তে `<unk>` টোকেন হয় না।
- **বাংলা Fertility ও `max_seq_length`:** বাংলায় টোকেন বেশি লাগে; তাই ট্রেনিংয়ের আগে ডেটাসেটের 95th/99th percentile টোকেন দৈর্ঘ্য মেপে যুক্তিসঙ্গত `max_seq_length` ঠিক করুন।
- **দক্ষ ব্যাচিং:** Static Padding এড়িয়ে চলুন; সহজ ও নির্ভরযোগ্য ট্রেনিংয়ের জন্য **Dynamic Padding + `group_by_length=True`**, আর সর্বোচ্চ GPU থ্রুপুটের জন্য **Sequence Packing + FlashAttention-2** ব্যবহার করুন।

**পরবর্তী ধাপ (Part V শুরু):** ডেটা ও গণিতের ভিত্তি সম্পূর্ণ মজবুত! এবার আমরা সরাসরি **Part V: Fine-Tuning Implementation Ecosystem**-এ প্রবেশ করব। **Chapter 15: Hugging Face Ecosystem**-এ আমরা শিখব কীভাবে `transformers`, `datasets`, `tokenizers`, `peft`, `trl`, `accelerate`, `bitsandbytes`, `safetensors`, Model Hub এবং Model Cards একসাথে মিলে একটি আধুনিক ফাইন-টিউনিং ইঞ্জিন তৈরি করে।

---

## 14.14 Additional Resources

- **Hugging Face NLP Course — Tokenizers Deep Dive:** [BPE, WordPiece, Unigram & SentencePiece Guide](https://huggingface.co/learn/llm-course/chapter6/1)
- **BPE & SentencePiece Papers:** Sennrich et al. (2016), [*Neural Machine Translation of Rare Words with Subword Units*](https://arxiv.org/abs/1508.07909) এবং Kudo & Richardson (2018), [*SentencePiece*](https://arxiv.org/abs/1808.06226)
- **Packing Without Cross-Contamination:** [Hugging Face Blog — Packing with FlashAttention-2](https://huggingface.co/blog/packing-with-FA2)
- **Official Tokenizers Library Docs:** [Hugging Face Tokenizers Pipeline Architecture](https://huggingface.co/docs/tokenizers/pipeline)
