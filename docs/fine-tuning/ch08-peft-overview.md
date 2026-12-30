---
title: "Chapter 8: Parameter-Efficient Fine-Tuning (PEFT)"
description: "PEFT কী, Full Fine-Tuning কেন ব্যয়বহুল, Trainable vs Frozen Parameters, Intrinsic Dimensionality, Adapter-based Architecture, Memory ও Multi-Task Storage সুবিধা এবং প্রধান PEFT মেথডগুলোর পরিচিতি।"
head:
  - - meta
    - name: keywords
      content: peft bangla guide, parameter efficient fine-tuning llm, frozen vs trainable parameters, adapter tuning houlsby, intrinsic dimensionality llm, lora learns less forgets less, llm fine-tuning chapter 8
---

# Chapter 8: Parameter-Efficient Fine-Tuning (PEFT)

## 8.1 Introduction

Chapter 6 এবং Chapter 7-এ আমরা গাণিতিকভাবে দেখেছি, মাত্র একটি `3B` মডেলের (`Qwen2.5-3B`) **Full Fine-Tuning** করতেই `~46–60 GB VRAM` লাগে, আর একটি `7B` মডেলে লাগে `~110+ GB VRAM`। শুধু ট্রেনিং মেমোরি নয়, প্রোডাকশনে যদি আপনার ১০টি ভিন্ন ক্লায়েন্ট বা ১০টি আলাদা টাস্ক (যেমন বাংলা টিউটর, JSON এক্সট্রাক্টর, SQL জেনারেটর, কাস্টমার সাপোর্ট) থাকে, তবে Full Fine-Tuning এ প্রতিটি টাস্কের জন্য আলাদা করে পুরো `14 GB` মডেল কপি সংরক্ষণ ও GPU-তে হোস্ট করতে হবে!

এই বিশাল মেমোরি, খরচ এবং ডিপ্লয়মেন্ট দেয়াল ভাঙার জন্যই জন্ম হয়েছে **Parameter-Efficient Fine-Tuning (PEFT)**-এর। PEFT-এর মূল কৌশলটি অসাধারণভাবে সরল: প্রি-ট্রেইন্ড মডেলের **৯৯% বা তার বেশি ওয়েটকে সম্পূর্ণ ফ্রিজ (`Frozen`)** রেখে কেবল **০.১% থেকে ১%** ক্ষুদ্র অ্যাডাপ্টেশন প্যারামিটার ট্রেইন করা। এই অধ্যায়ে আমরা বুঝব PEFT কেন কাজ করে, Adapter-ভিত্তিক আর্কিটেকচার কীভাবে গড়ে ওঠে, এর বাস্তব মেমোরি ও স্টোরেজ সুবিধা কতটুকু, এবং এর সৎ সীমাবদ্ধতাগুলো কী কী।

---

## 8.2 Learning Objectives

এই অধ্যায় শেষে আপনি পারবেন:

- **Explain** Full Fine-Tuning এর তিনটি বড় ব্যয় (Training VRAM, Multi-Task Storage, এবং Catastrophic Forgetting) এবং PEFT কীভাবে সেগুলোর সমাধান করে।
- **Distinguish** Trainable Parameters বনাম Frozen Parameters এর মেমোরি ফুটপ্রিন্ট (`16 bytes` বনাম `2 bytes` প্রতি প্যারামিটারে)।
- **Explain** **Intrinsic Dimensionality** ইনটিউশন, যা ব্যাখ্যা করে কেন মাত্র ১% প্যারামিটার বদলেই বড় LLM অ্যাডাপ্ট করা সম্ভব।
- **Compare** চারটি প্রধান PEFT পরিবার (Additive/Adapters, Selective, Reparameterized/LoRA, Soft-Prompt) এবং কখন PEFT এর বদলে Full FT দরকার হতে পারে।
- **Implement** PyTorch-এ শূন্য থেকে একটি **Bottleneck Adapter** মডিউল তৈরি ও মাল্টি-টাস্ক VRAM/Storage সাশ্রয় হিসাব করা।

---

## 8.3 Understanding the Concept

### Full Fine-Tuning কেন এত ব্যয়বহুল? (৩টি বড় বাধা)

১. **Training VRAM দেয়াল:** Chapter 6–7 এ দেখা গেছে, `BF16` মিক্সড প্রিসিশনে `AdamW` ব্যবহার করলে প্রতিটি **Trainable** প্যারামিটারের জন্য লাগে প্রায় **১৬ বাইট** (`2B weight + 2B grad + 4B FP32 master + 4B m + 4B v`)। `7B` মডেলে ১০০% প্যারামিটার আনফ্রিজ করলে শুধু স্ট্যাটিক মেমোরিই দাঁড়ায় `~112 GB`, যা সাধারণ কোনো সিঙ্গেল কনজিউমার GPU-তে (`16 GB T4` বা `24 GB RTX 4090`) চলেই না।
২. **Multi-Tenant Storage ও Serving সংকট:** ধরুন আপনার কোম্পানি ২০টি ভিন্ন ডোমেইনের জন্য ২০টি ফাইন-টিউনড `7B` মডেল বানাল। Full FT এ আপনাকে রাখতে হবে `20 × 14 GB = 280 GB` মডেল ওয়েট এবং আলাদা আলাদা GPU সার্ভার।
৩. **Catastrophic Forgetting:** সব ওয়েট বদলে ফেলায় মডেলটি তার প্রি-ট্রেইন্ড সাধারণ দক্ষতা হারানোর উচ্চ ঝুঁকিতে থাকে।

### PEFT কীভাবে কাজ করে? (Trainable vs Frozen Parameters)

PEFT-এ প্রি-ট্রেইন্ড মডেলের মূল ওয়েট `W₀` (যেমন `3.09B` প্যারামিটার) থাকে সম্পূর্ণ **Frozen (`requires_grad = False`)**। এর ফলে `W₀` এর জন্য কোনো Gradient বা AdamW স্টেট (`m`, `v`) তৈরি হয় না। কেবল খুব ছোট একটি নতুন প্যারামিটার সেট `Φ` (যেমন `~15M–30M` প্যারামিটার, যা মোট মডেলের মাত্র `0.5%–1%`) থাকে **Trainable (`requires_grad = True`)**।

- **Frozen `W₀`:** শুধু Forward Pass-এ ব্যবহৃত হয় (`2 bytes/param` BF16-এ, অথবা QLoRA-তে মাত্র `0.5 bytes/param` 4-bit এ!)।
- **Trainable `Φ`:** কেবল এই ক্ষুদ্র ১% অংশেই Backpropagation গ্র্যাডিয়েন্ট ও AdamW স্টেট তৈরি হয় (`16 bytes/param`)।

### বাস্তব জীবনের উপমা (Real-World Analogy)

ধরুন আপনার একটি দামি **প্রফেশনাল DSLR ক্যামেরা বডি** আছে (Frozen Base LLM `W₀`)। আপনি যদি ওয়াইল্ডলাইফ ফটোগ্রাফি, ম্যাক্রো ফটোগ্রাফি এবং নাইট-স্কাই ফটোগ্রাফি করতে চান, তবে কি প্রতিবার তিনটি আলাদা ক্যামেরা বডি কিনবেন (Full Fine-Tuning)?

না! আপনি **একটাই ক্যামেরা বডি** রেখে শুধু প্রয়োজনমতো ছোট ছোট **ইন্টারচেঞ্জেবল লেন্স** (PEFT Adapters) লাগিয়ে নেন। এতে খরচ কমে, ব্যাগের ওজন (Storage) কমে, এবং মূল ক্যামেরা বডির কোনো ক্ষতিও হয় না!

---

### কেন মাত্র ১% প্যারামিটার বদলেই কাজ হয়? (Intrinsic Dimensionality)

প্রশ্ন উঠতে পারে: *"একটি ৩ বিলিয়ন বা ৭০ বিলিয়ন প্যারামিটারের মডেলে মাত্র ০.৫% প্যারামিটার ট্রেইন করে কীভাবে এত ভালো ফল পাওয়া যায়?"*

২০২১ সালে Aghajanyan et al. (*Intrinsic Dimensionality Explains the Effectiveness of Language Model Fine-Tuning*) গবেষণা করে দেখান যে, একটি বড় প্রি-ট্রেইন্ড LLM ইতিমধ্যেই ভাষার প্রায় সব জটিল প্রতিনিধিত্ব (representations) শিখে ফেলেছে। কোনো নির্দিষ্ট ডাউনস্ট্রিম টাস্কে অ্যাডাপ্ট করার জন্য প্রয়োজনীয় পরিবর্তনগুলো পুরো বিলিয়ন-ডাইমেনশনাল স্পেসে ছড়িয়ে থাকে না; বরং একটি অত্যন্ত **Low-Dimensional Subspace (Intrinsic Dimension)** এর ভেতরেই থাকে! আর মডেল যত বড় ও শক্তিশালী হয়, এই Intrinsic Dimension সাধারণত আরও ছোট হয়।

---

### Adapter-Based Methods এবং ৪টি প্রধান PEFT পরিবার

PEFT কোনো একক অ্যালগরিদম নয়; এটি চারটি প্রধান পরিবারের সমষ্টি:

| PEFT পরিবার | কীভাবে কাজ করে | প্রধান উদাহরণ | Inference Overhead |
|---|---|---|---|
| **1. Additive (Adapter-Based)** | Transformer লেয়ারের ভেতরে ছোট নতুন Bottleneck লেয়ার (`d -> r -> d`) যোগ করা হয় | **Serial Adapters** (Houlsby 2019), **IA3** | সামান্য বাড়তি লেটেন্সি থাকে (কারণ আলাদা লেয়ার চালাতে হয়) |
| **2. Reparameterized (Low-Rank)** | মূল ওয়েটের সমান্তরালে লো-র‍্যাঙ্ক ম্যাট্রিক্স (`ΔW = BA`) ট্রেইন করে শেষে মূল ওয়েটে মার্জ করা যায় | **LoRA** (Ch 9), **QLoRA** (Ch 10), **DoRA** (Ch 11) | **শূন্য (Zero Overhead)** মার্জ করার পর! |
| **3. Soft-Prompt / Virtual Tokens** | মডেলের ওয়েট না ছুঁয়ে ইনপুট এমবেডিং বা প্রতিটি লেয়ারের শুরুতে শিক্ষণীয় কন্টিনিউয়াস ভেক্টর যোগ করা | **Prefix Tuning**, **Prompt Tuning**, **P-Tuning** (Ch 11) | অতি সামান্য (কয়েকটি ভার্চুয়াল টোকেন কনটেক্সট নেয়) |
| **4. Selective** | কোনো নতুন প্যারামিটার না যোগ করে বিদ্যমান মডেলের অতি ক্ষুদ্র একটি অংশ (যেমন শুধু Bias) আনফ্রিজ করা | **BitFit** (Ch 11), Layer Freezing | শূন্য |

#### Serial Bottleneck Adapter কীভাবে কাজ করে? (Houlsby et al., 2019)
প্রথম দিকের বিখ্যাত PEFT মেথড হলো **Serial Adapter**। এটি প্রতিটি Transformer সাব-লেয়ারের (Attention এবং FFN) পর একটি ক্ষুদ্র বোতলগ্রীবা (Bottleneck) নেটওয়ার্ক বসায়:

```text
Input h (dim d = 2048)
   -> Down-Projection W_down (2048 -> 64)
   -> Non-linearity (GELU / ReLU)
   -> Up-Projection   W_up   (64 -> 2048)
   -> Residual Add (+ h)
Output h' (dim d = 2048)
```

এখানে শুরুতে `W_up` প্রায় শূন্যের কাছাকাছি ইনিশিয়ালাইজ করা হয়, যাতে ট্রেনিংয়ের প্রথম স্টেপে `h' ≈ h` থাকে এবং প্রি-ট্রেইন্ড মডেলের আচরণ শুরুতেই ভেঙে না পড়ে।

---

### PEFT এর সুবিধা ও সৎ সীমাবদ্ধতা (Honest Trade-offs)

- **সুবিধা:**
  - `60%–85%` পর্যন্ত কম Training VRAM (QLoRA সহ আরও বেশি)।
  - প্রতিটি টাস্কের অ্যাডাপ্টার মাত্র `10 MB – 100 MB` (ডিস্ক স্টোরেজ ৯৯% সাশ্রয়)।
  - **Multi-Adapter Serving:** একটি বেস মডেল GPU-তে রেখে একসাথে ডজনখানেক কাস্টম অ্যাডাপ্টার সুইচ করে সার্ভ করা যায় (যেমন vLLM LoRA Serving)।
  - **কম Catastrophic Forgetting:** Biderman et al. (2024)-এর বিখ্যাত গবেষণা (*"LoRA Learns Less and Forgets Less"*) দেখিয়েছে, PEFT/LoRA মূল প্রি-ট্রেইন্ড জ্ঞান অনেক ভালোভাবে সুরক্ষিত রাখে।
- **সীমাবদ্ধতা (কখন PEFT যথেষ্ট নয়):**
  - **PEFT সর্বদা Full Fine-Tuning এর হুবহু সমান নয়।** আপনার কাছে যদি বিশাল ডেটাসেট (কোটি কোটি টোকেন) থাকে এবং আপনি মডেলকে সম্পূর্ণ নতুন কোনো ভাষা, নতুন প্রোগ্রামিং ল্যাঙ্গুয়েজ বা গভীর ডোমেইন Continued Pre-training শেখাতে চান, তবে PEFT এর কম প্যারামিটার ক্যাপাসিটি সীমাবদ্ধতা তৈরি করতে পারে এবং সেখানে Full Fine-Tuning এগিয়ে থাকে।

---

## 8.4 Architecture or Workflow

নিচের Mermaid ডায়াগ্রামটি **PEFT Plug-and-Play Multi-Task Architecture** দেখায়, যেখানে একটি মাত্র **Frozen Base Model** এর ওপর একাধিক ক্ষুদ্র অ্যাডাপ্টার যুক্ত করে ভিন্ন ভিন্ন প্রোডাকশন টাস্ক চালানো যায়:

```mermaid
flowchart TD
    IN["User Request + Task Routing"] --> BASE

    subgraph PEFT["PEFT Architecture (99% Frozen + 1% Trainable)"]
        BASE["Frozen Pre-trained Base LLM (W₀)<br/>Qwen2.5-3B (requires_grad = False)<br/>Shared Across All Tasks!"]
        A1["Adapter A (~30 MB)<br/>Bangla AI Tutor"]
        A2["Adapter B (~30 MB)<br/>Strict JSON Extractor"]
        A3["Adapter C (~30 MB)<br/>SQL Code Assistant"]

        BASE <-->|"Swap Dynamically<br/>or Merge"| A1
        BASE <-->|"Swap Dynamically<br/>or Merge"| A2
        BASE <-->|"Swap Dynamically<br/>or Merge"| A3
    end

    A1 --> OUT1["Bangla Educational Response"]
    A2 --> OUT2["Validated JSON Output"]
    A3 --> OUT3["PostgreSQL Query"]
```

**ডায়াগ্রাম ব্যাখ্যা:** Full Fine-Tuning এ ৩টি টাস্কের জন্য `3 × 6 GB = 18 GB` আলাদা মডেল লাগত। কিন্তু PEFT আর্কিটেকচারে মূল `Qwen2.5-3B` মডেলটি (`6 GB`) একবারই মেমোরিতে লোড হয় এবং এর ওপর মাত্র `~30 MB` আকারের আলাদা আলাদা অ্যাডাপ্টার প্লাগ-ইন করে তিনটি সম্পূর্ণ ভিন্ন বিশেষজ্ঞ সিস্টেম চালানো যায়।

---

## 8.5 Mathematical Foundation

### ১. Bottleneck Adapter এর প্যারামিটার গণনা

ধরুন একটি লেয়ারের হিডেন ডাইমেনশন `d = 2048` এবং Adapter Bottleneck ডাইমেনশন `r = 64`:

```text
Full Linear Layer (d × d) = 2048 × 2048              = 4,194,304 params
Bottleneck Adapter        = (d × r) + (r × d)        = 2 × 2048 × 64 = 262,144 params
```

অর্থাৎ মূল লেয়ারের তুলনায় মাত্র **`6.25%`** প্যারামিটার! (আর Chapter 9-এ LoRA তে `r = 16` নিলে এটি কমে মাত্র **`1.56%`** এ নেমে আসে!)

### ২. `Qwen2.5-3B` (3.09B) এর VRAM ও Multi-Task Storage তুলনা

| মেট্রিক (`3.09B` মডেল, `BF16` + `FP32 AdamW`) | Full Fine-Tuning (`100%`) | PEFT (`1%` = `30.9M` Trainable) | সাশ্রয় |
|---|---|---|---|
| **Frozen Base Weights (`2 B/param`)** | `0.00 GB` | `5.75 GB` | - |
| **Trainable Weights + Grads + AdamW (`16 B/param`)** | `45.98 GB` | `0.46 GB` | **~99% কম Optimizer মেমোরি!** |
| **মোট Static Training VRAM** | **`45.98 GB`** | **`6.21 GB`** | **~7.4× কম VRAM!** |
| **২০টি টাস্কের ডিস্ক স্টোরেজ** | `20 × 6.0 GB = 120 GB` | `6.0 GB + (20 × 0.06 GB) = 7.2 GB` | **~94% কম স্টোরেজ!** |

*(লক্ষ্য করুন: শুধু Optimizer ও Gradient মেমোরি ৯৯% কমে যাওয়ায় একটি `3B` মডেল `46 GB` থেকে নেমে মাত্র `~6.2 GB` স্ট্যাটিক VRAM-এ চলে আসে, ফলে অ্যাক্টিভেশনসহ এটি সহজেই একটি `16 GB` ফ্রি Colab T4 GPU-তে ফিট করে!)*

---

## 8.6 Practical Implementation

এখন আমরা PyTorch দিয়ে শূন্য থেকে একটি **Frozen Base Layer + Trainable Bottleneck Adapter** তৈরি করব (কোনো এক্সটার্নাল `peft` লাইব্রেরি ছাড়াই, যাতে ভেতরের মেকানিজম একদম স্বচ্ছ থাকে) এবং `Qwen2.5-3B` বনাম `Qwen2.5-7B` এর মাল্টি-টাস্ক মেমোরি ক্যালকুলেশন যাচাই করব।

কোডটি `nextgen-ft-lab/ch08_peft_memory_and_adapter.py` নামে সেভ করুন:

```python
# nextgen-ft-lab/ch08_peft_memory_and_adapter.py
import torch
import torch.nn as nn

class FrozenLinearWithAdapter(nn.Module):
    """
    একটি Frozen Pre-trained Linear Layer-এর সাথে Serial Bottleneck Adapter যুক্ত করার
    মিনিমাল PyTorch উদাহরণ (Houlsby et al., 2019 ইনটিউশন)।
    """
    def __init__(self, d_model: int, bottleneck_dim: int = 32):
        super().__init__()
        # ১. মূল Pre-trained ওয়েট (Frozen থাকবে)
        self.base_layer = nn.Linear(d_model, d_model, bias=False)
        for param in self.base_layer.parameters():
            param.requires_grad = False  # কোনো Gradient বা AdamW স্টেট লাগবে না!

        # ২. ক্ষুদ্র Trainable Bottleneck Adapter (d -> r -> GELU -> d)
        self.down_proj = nn.Linear(d_model, bottleneck_dim, bias=False)
        self.act = nn.GELU()
        self.up_proj = nn.Linear(bottleneck_dim, d_model, bias=False)

        # Near-Identity Initialization: শুরুতে up_proj = 0 রাখলে ট্রেনিংয়ের Step 0 তে
        # অ্যাডাপ্টারের আউটপুট 0 হয়, ফলে প্রি-ট্রেইন্ড মডেলের আচরণ অক্ষত থাকে।
        nn.init.zeros_(self.up_proj.weight)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        base_out = self.base_layer(x)
        adapter_out = self.up_proj(self.act(self.down_proj(x)))
        return base_out + adapter_out  # Residual Connection

def compare_peft_savings(model_name: str, total_params_b: float, peft_ratio: float = 0.01, n_tasks: int = 20):
    total = total_params_b * 1e9
    trainable = total * peft_ratio
    frozen = total - trainable

    full_vram_gb = (total * 16) / (1024 ** 3)
    peft_vram_gb = (frozen * 2 + trainable * 16) / (1024 ** 3)

    base_disk_gb = (total * 2) / (1024 ** 3)
    adapter_disk_gb = (trainable * 2) / (1024 ** 3)
    full_disk_20 = base_disk_gb * n_tasks
    peft_disk_20 = base_disk_gb + adapter_disk_gb * n_tasks

    print(f"\n--- {model_name} ({total_params_b:.1f}B Params, {n_tasks} Tasks) ---")
    print(f"  Static VRAM (Full FT vs PEFT 1%) : {full_vram_gb:.2f} GB -> {peft_vram_gb:.2f} GB")
    print(f"  Disk for {n_tasks} Tasks (Full vs PEFT)  : {full_disk_20:.1f} GB -> {peft_disk_20:.2f} GB")

if __name__ == "__main__":
    torch.manual_seed(42)
    d_model = 2048  # Qwen2.5-3B এর প্রকৃত hidden_size
    layer = FrozenLinearWithAdapter(d_model=d_model, bottleneck_dim=32)

    total_p = sum(p.numel() for p in layer.parameters())
    train_p = sum(p.numel() for p in layer.parameters() if p.requires_grad)

    print("=== Bottleneck Adapter Layer Inspection (d_model=2048, r=32) ===")
    print(f"Total Parameters     : {total_p:,}")
    print(f"Trainable Parameters : {train_p:,} ({train_p / total_p * 100:.2f}%)")

    # Near-Identity যাচাই: Step 0-তে অ্যাডাপ্টারসহ ও ছাড়া আউটপুট হুবহু সমান
    x = torch.randn(2, 10, d_model)
    diff = (layer(x) - layer.base_layer(x)).abs().max().item()
    print(f"Step-0 Output Diff vs Base Layer : {diff:.6f} (Identity Preserved!)")

    # ৩B এবং ৭B মডেলের সাশ্রয় তুলনা
    compare_peft_savings("Qwen2.5-3B", 3.09, peft_ratio=0.01, n_tasks=20)
    compare_peft_savings("Qwen2.5-7B", 7.62, peft_ratio=0.01, n_tasks=20)
```

---

## 8.7 Understanding the Code

- `param.requires_grad = False`: `base_layer` ফ্রিজ করে দেওয়ায় PyTorch অটোগ্র্যাড কেবল `down_proj` ও `up_proj` এর জন্য গ্র্যাডিয়েন্ট হিসাব করে।
- `nn.init.zeros_(self.up_proj.weight)`: এটি PEFT ডিজাইনের অন্যতম গুরুত্বপূর্ণ নীতি (**Zero/Identity Initialization**)। শুরুতে `up_proj = 0` রাখলে প্রথম ফরওয়ার্ড পাসে `adapter_out = 0` হয়, অর্থাৎ `output = base_out + 0 = base_out`। ফলে মডেল শুরুর মুহূর্তে তার প্রি-ট্রেইন্ড বুদ্ধিমত্তা হারায় না এবং গ্র্যাডিয়েন্ট স্মুথলি `down_proj` ও `up_proj`-এ প্রবাহিত হতে শুরু করে। (Chapter 9-এ LoRA তেও আমরা হুবহু এই `B = 0` ট্রিকটি দেখব!)
- `compare_peft_savings(...)`: একটি `7.62B` মডেলের ২০টি টাস্কের জন্য ডিস্ক স্টোরেজ কীভাবে `283.9 GB` থেকে মাত্র `17.0 GB`-এ নেমে আসে তা স্পষ্ট করে।

---

## 8.8 Think First

**প্রশ্ন ১:** `FrozenLinearWithAdapter`-এ যদি আমরা `down_proj` এবং `up_proj` **দুটিরই** ওয়েট `0` দিয়ে ইনিশিয়ালাইজ করে দিতাম, তবে কী সমস্যা হতো?

<details>
<summary>সমাধান দেখুন</summary>

উভয় ম্যাট্রিক্স `0` হলে ব্যাকপ্রোপাগেশনে Chain Rule অনুযায়ী `down_proj` ও `up_proj` দুটির গ্র্যাডিয়েন্টই শূন্য হয়ে যেত (**Symmetry / Zero-Gradient Trap**), ফলে অ্যাডাপ্টারটি কখনোই শিখত না! তাই একটিকে র‍্যান্ডম (যেমন `down_proj`) এবং কেবল অন্যটিকে (`up_proj`) শূন্য দিয়ে ইনিশিয়ালাইজ করা হয়।

</details>

**প্রশ্ন ২:** Serial Adapter (`Houlsby`) এবং LoRA-র মধ্যে প্রোডাকশন Inference Latency-তে মূল পার্থক্য কী?

<details>
<summary>সমাধান দেখুন</summary>

Serial Adapter-এর ভেতরে নন-লিনিয়ারিটি (`GELU`) থাকায় এটিকে মূল ওয়েট `W₀`-এর সাথে গাণিতিকভাবে যোগ (merge) করা যায় না; তাই প্রতিবার ইনফারেন্সে অতিরিক্ত ম্যাট্রিক্স গুণ ও অ্যাক্টিভেশন চালাতে হয়, যা Latency বাড়ায়। অন্যদিকে LoRA-তে কোনো নন-লিনিয়ারিটি নেই (`W₀ + BA`), তাই ট্রেনিং শেষে এটি সরাসরি `W₀`-এর সাথে মার্জ হয়ে যায় এবং **ইনফারেন্সে শূন্য অতিরিক্ত লেটেন্সি** দেয়।

</details>

---

## 8.9 Test and Verify

স্ক্রিপ্টটি রান করুন:

```bash
python nextgen-ft-lab/ch08_peft_memory_and_adapter.py
```

**Expected Output:**

```text
=== Bottleneck Adapter Layer Inspection (d_model=2048, r=32) ===
Total Parameters     : 4,325,376
Trainable Parameters : 131,072 (3.03%)
Step-0 Output Diff vs Base Layer : 0.000000 (Identity Preserved!)

--- Qwen2.5-3B (3.1B Params, 20 Tasks) ---
  Static VRAM (Full FT vs PEFT 1%) : 46.04 GB -> 6.22 GB
  Disk for 20 Tasks (Full vs PEFT)  : 115.1 GB -> 6.91 GB

--- Qwen2.5-7B (7.6B Params, 20 Tasks) ---
  Static VRAM (Full FT vs PEFT 1%) : 113.55 GB -> 15.33 GB
  Disk for 20 Tasks (Full vs PEFT)  : 283.9 GB -> 17.03 GB
```

---

## 8.10 Common Mistakes and Troubleshooting

| সাধারণ ভুল / সমস্যা | কেন ঘটে | সমাধান |
|---|---|---|
| **PEFT করলে কোনো Activation মেমোরি লাগে না ভাবা** | ফরওয়ার্ড ও ব্যাকওয়ার্ড পাসে এখনো বেস মডেলের মধ্য দিয়ে গ্র্যাডিয়েন্ট প্রবাহিত হয়ে অ্যাডাপ্টারে পৌঁছাতে হয় | মেমোরি আরও কমাতে PEFT এর সাথে **Gradient Checkpointing** এবং **4-bit Quantization (QLoRA)** ব্যবহার করুন। |
| **PEFT-এ Full FT-এর খুব ছোট LR (`1e-5`) দেওয়া** | মাত্র ১% প্যারামিটার আপডেট হওয়ায় খুব ছোট LR-এ মডেল খুব ধীর গতিতে শেখে (Underfitting) | PEFT/LoRA-তে সাধারণত Full FT এর চেয়ে `5×–10×` বড় LR (যেমন `1e-4` থেকে `3e-4`) বেশি কার্যকর। |
| **সর্বক্ষেত্রে PEFT-কে Full FT এর সমান ধরে নেওয়া** | বিশাল ডোমেইন ডেটাসেট বা নতুন ভাষায় PEFT ক্যাপাসিটি কম পড়তে পারে | টাস্কের জটিলতা ও ডেটার আকার বড় হলে Rank (`r`) বাড়ান অথবা সম্ভব হলে Full FT বেঞ্চমার্ক করুন। |

---

## 8.11 Experiment

`ch08_peft_memory_and_adapter.py`-এ `nn.init.zeros_(self.up_proj.weight)` এর পাশাপাশি `nn.init.zeros_(self.down_proj.weight)` যোগ করে একটি ডামি `loss = layer(x).pow(2).mean(); loss.backward()` চালিয়ে দেখুন উভয় ওয়েটের `.grad.abs().max()` শূন্য হয়ে যায়! তারপর `down_proj` কে আবার র‍্যান্ডম রেখে দেখুন `up_proj.weight.grad` নন-জিরো হয়ে ট্রেনিং শুরু হয়।

---

## 8.12 Checkpoint

- [ ] কেন Full Fine-Tuning এর তুলনায় PEFT-এ Optimizer VRAM ~99% কমে যায়?
- [ ] **Intrinsic Dimensionality** কীভাবে PEFT এর সাফল্য ব্যাখ্যা করে?
- [ ] PEFT এর ৪টি প্রধান পরিবার কী কী এবং কোন পরিবারে মার্জিংয়ের পর শূন্য ইনফারেন্স লেটেন্সি পাওয়া যায়?
- [ ] কেন অ্যাডাপ্টারের আউটপুট প্রজেকশন শুরুতে `0` দিয়ে ইনিশিয়ালাইজ করা হয়?
- [ ] কোন পরিস্থিতিতে PEFT-এর বদলে Full Fine-Tuning বেশি উপযোগী হতে পারে?

---

## 8.13 Chapter Summary

- **PEFT** প্রি-ট্রেইন্ড মডেলের `99%+` ওয়েট ফ্রিজ রেখে মাত্র `0.1%–1%` প্যারামিটার ট্রেইন করে, ফলে ট্রেনিং VRAM (`~7×` কম), মাল্টি-টাস্ক স্টোরেজ (`~94%` কম) এবং Catastrophic Forgetting উল্লেখযোগ্যভাবে কমে।
- **Intrinsic Dimensionality** দেখায় যে ডাউনস্ট্রিম অ্যাডাপ্টেশনের জন্য পুরো বিলিয়ন প্যারামিটার নয়, একটি লো-ডাইমেনশনাল সাবস্পেসই যথেষ্ট।
- চারটি PEFT পরিবারের মধ্যে **Reparameterized Low-Rank Adaptation (LoRA / QLoRA)** আজকের ইন্ডাস্ট্রি স্ট্যান্ডার্ড, কারণ এতে ইনফারেন্সের সময় কোনো বাড়তি লেটেন্সি যোগ হয় না।

**পরবর্তী ধাপ:** এখন আমরা পুরো সিরিজের সবচেয়ে গুরুত্বপূর্ণ ও বহুল ব্যবহৃত অ্যালগরিদমটি গভীরভাবে শিখব! **Chapter 9: LoRA — Low-Rank Adaptation** এ আমরা `W' = W₀ + (α/r)BA` এর সম্পূর্ণ গাণিতিক ডেরিভেশন, Rank (`r`), Alpha (`α`), Scaling Factor, Target Modules, LoRA Dropout, নিউমেরিক্যাল উদাহরণ এবং **Diagram 5 (LoRA Architecture)** শিখব।

---

## 8.14 Additional Resources

- **Serial Adapters Paper:** Houlsby et al. (2019), [*Parameter-Efficient Transfer Learning for NLP*](https://arxiv.org/abs/1902.00751)
- **Intrinsic Dimensionality Paper:** Aghajanyan et al. (2021), [*Intrinsic Dimensionality Explains the Effectiveness of Language Model Fine-Tuning*](https://arxiv.org/abs/2012.13255)
- **PEFT vs Full FT Trade-off Study:** Biderman et al. (2024), [*LoRA Learns Less and Forgets Less*](https://arxiv.org/abs/2405.09673)
- **Official Documentation:** [Hugging Face PEFT Documentation](https://huggingface.co/docs/peft/index)
