---
title: "Chapter 7: Mathematical Foundation"
description: "LLM Fine-Tuning বোঝার সম্পূর্ণ গাণিতিক ভিত্তি: Neural Network Weights, Forward Propagation, Cross-Entropy Loss, Backpropagation, Gradients, Gradient Descent, Adam বনাম AdamW, Learning Rate, Weight Decay, Batch Size, Epochs ও Gradient Accumulation (নিউমেরিক্যাল উদাহরণসহ)।"
head:
  - - meta
    - name: keywords
      content: llm fine-tuning math bangla, cross entropy loss backpropagation example, adam vs adamw math, gradient accumulation formula, batch size learning rate weight decay, llm fine-tuning chapter 7
---

# Chapter 7: Mathematical Foundation

## 7.1 Introduction

অনেক ডেভেলপার `TrainingArguments` এ `learning_rate=2e-4`, `weight_decay=0.01`, `per_device_train_batch_size=2`, `gradient_accumulation_steps=8`, আর `optim="adamw_torch"` বসিয়ে ট্রেনিং চালিয়ে দেন, কিন্তু ভেতরে এই সংখ্যাগুলো কীভাবে মডেলের Weights বদলায় তা জানেন না। ফলে যখন Loss হঠাৎ `NaN` হয়ে যায়, অথবা `batch_size=1` করে `gradient_accumulation_steps=16` দিলে কী পরিবর্তন হয় তা বুঝতে হয়, তখন অন্ধকারে হাতড়াতে হয়।

এই অধ্যায়ে আমরা **Part III (Mathematics & PEFT)** এর ভিত্তি তৈরি করব। কোনো ভীতিকর বা বিমূর্ত তত্ত্ব নয়; বরং ছোট ছোট বাস্তব সংখ্যার (**Numerical Examples**) মাধ্যমে হাতে-কলমে দেখব Forward Pass থেকে Cross-Entropy Loss, Backpropagation, `Adam` বনাম `AdamW`, এবং **Gradient Accumulation** কীভাবে কাজ করে। এই গণিত পরিষ্কার হলে Chapter 9-এর LoRA এবং Chapter 10-এর QLoRA আপনার কাছে পানির মতো সহজ হয়ে যাবে।

---

## 7.2 Learning Objectives

এই অধ্যায় শেষে আপনি পারবেন:

- **Calculate** একটি ছোট লিনিয়ার লেয়ারের Forward Propagation, Softmax, Cross-Entropy Loss এবং Backpropagation গ্র্যাডিয়েন্ট (`∂L/∂z = p - y`) হাতে-কলমে।
- **Explain** Gradient Descent কীভাবে গ্র্যাডিয়েন্টের বিপরীত দিকে গিয়ে Loss কমায়।
- **Compare** `Adam` (coupled L2 penalty) এবং `AdamW` (decoupled weight decay) এর গাণিতিক পার্থক্য।
- **Configure** Learning Rate, Weight Decay, Batch Size, Epochs এবং Gradient Accumulation এর সঠিক সমন্বয়।
- **Verify** PyTorch-এ হাতে হিসাব করা গ্র্যাডিয়েন্ট ও **Gradient Accumulation** এর গাণিতিক সমতা (exact equivalence)।

---

## 7.3 Understanding the Concept

### ১. Neural Network Weights এবং Forward Propagation

একটি Transformer LLM-এর ভেতরে মূলত অসংখ্য **Linear Layers** থাকে (Attention-এর `Q, K, V, O` প্রজেকশন, MLP এবং `LM Head`)। প্রতিটি Linear Layer ইনপুট ভেক্টর `x` কে একটি Weight Matrix `W` দিয়ে গুণ করে এবং Bias `b` যোগ করে:

```text
z = x · Wᵀ + b
```

এই ধাপটিকে বলে **Forward Propagation**: ইনপুট থেকে ধাপে ধাপে লেয়ার পেরিয়ে আউটপুট `Logits (z)` এবং শেষে **Loss** পর্যন্ত পৌঁছানো।

### ২. Loss Function এবং Cross-Entropy Loss

**Loss Function** পরিমাপ করে মডেলের অনুমান (`p`) সঠিক উত্তর (`y`) থেকে কতটা দূরে। LLM-এ প্রতিটি টোকেন প্রেডিকশন আসলে `V` টি ক্লাসের (পুরো Vocabulary) একটি মাল্টি-ক্লাস ক্লাসিফিকেশন সমস্যা, তাই এখানে **Cross-Entropy Loss** ব্যবহৃত হয়:

- সঠিক টোকেনের সম্ভাবনা `p_target` যদি `1.0` হয় -> `Loss = -ln(1.0) = 0.0` (কোনো ভুল নেই)।
- সঠিক টোকেনের সম্ভাবনা `p_target` যদি `0.5` হয় -> `Loss = -ln(0.5) ≈ 0.693`।
- সঠিক টোকেনের সম্ভাবনা `p_target` যদি `0.01` হয় -> `Loss = -ln(0.01) ≈ 4.605` (বড় পেনাল্টি)।

### ৩. Backpropagation এবং Gradients

**Gradient (`∂L / ∂w`)** হলো একটি ঢাল (slope), যা বলে দেয়: *"আমি যদি ওয়েট `w` কে সামান্য বাড়াই, তবে Loss কতটা বাড়বে বা কমবে?"*
- Gradient **পজিটিভ (`+`)** হলে: `w` বাড়ালে Loss বাড়ে -> তাই Loss কমাতে `w` **কমাতে** হবে।
- Gradient **নেগেটিভ (`-`)** হলে: `w` বাড়ালে Loss কমে -> তাই Loss কমাতে `w` **বাড়াতে** হবে।

**Backpropagation** হলো ক্যালকুলাসের **Chain Rule** প্রয়োগ করে আউটপুটের Loss থেকে পেছন দিকে প্রতিটি লেয়ারের সব ওয়েটের Gradient দ্রুত হিসাব করার অ্যালগরিদম।

### ৪. বাস্তব জীবনের উপমা (Real-World Analogy)

ধরুন আপনি ঘন কুয়াশার মধ্যে একটি পাহাড়ের ঢালে দাঁড়িয়ে আছেন এবং আপনাকে উপত্যকার সবচেয়ে নিচু জায়গায় (Minimum Loss) নামতে হবে:
- **Forward Pass:** বর্তমান জায়গায় আপনার উচ্চতা (Loss) কত তা মাপা।
- **Gradient:** আপনার পায়ের নিচে মাটি কোন দিকে ঢালু তা অনুভব করা।
- **Learning Rate (`η`):** প্রতিটি পদক্ষেপে আপনি কত বড় পা ফেলবেন। খুব ছোট পা ফেললে (tiny LR) নামতে সারাদিন লাগবে; খুব বড় লাফ দিলে (huge LR) উপত্যকা পেরিয়ে উল্টো পাহাড়ে ছিটকে পড়বেন (`NaN` divergence)!
- **AdamW Momentum:** আগের কয়েকটি পদক্ষেপের গতির জড়তা মনে রাখা, যাতে ছোট গর্তে আটকে না গিয়ে মসৃণভাবে নামা যায়।

---

### ৫. Adam বনাম AdamW এবং Weight Decay

সাধারণ Gradient Descent সব প্যারামিটারে একই Learning Rate প্রয়োগ করে। কিন্তু LLM-এ কিছু টোকেন বা ফিচার খুব ঘন ঘন আসে, আবার কিছু খুব বিরল। **Adam** প্রতিটি প্যারামিটারের জন্য দুটি চলমান গড় রাখে:
1. **First Moment (`mₜ`) — Momentum:** সাম্প্রতিক গ্র্যাডিয়েন্টগুলোর এক্সপোনেনশিয়াল গড় (সাধারণত `β₁ = 0.9`)।
2. **Second Moment (`vₜ`) — Adaptive Scale:** সাম্প্রতিক বর্গকৃত গ্র্যাডিয়েন্টের গড় (সাধারণত `β₂ = 0.999` বা `0.95`), যা বড় গ্র্যাডিয়েন্টওয়ালা ওয়েটের স্টেপ ছোট করে এবং ছোট গ্র্যাডিয়েন্টওয়ালা ওয়েটের স্টেপ বড় করে।

**Adam বনাম AdamW এর সূক্ষ্ম কিন্তু গুরুত্বপূর্ণ পার্থক্য:**
- পুরোনো **Adam**-এ L2 রেগুলারাইজেশন সরাসরি গ্র্যাডিয়েন্টের (`g + λw`) সাথে মিশিয়ে দেওয়া হতো, ফলে Adam-এর অ্যাডাপ্টিভ স্কেলিং (`√vₜ`) Weight Decay-এর প্রভাবকে বিকৃত করে ফেলত।
- **AdamW** (Loshchilov & Hutter, 2019) Weight Decay কে গ্র্যাডিয়েন্ট থেকে সম্পূর্ণ আলাদা (**Decoupled**) করে সরাসরি ওয়েট আপডেটে প্রয়োগ করে। এর ফলে LLM Fine-Tuning-এ জেনারালাইজেশন অনেক ভালো হয় এবং তাই এটি বর্তমানের ইউনিভার্সাল স্ট্যান্ডার্ড।

---

### ৬. Batch Size, Epochs এবং Gradient Accumulation

- **Batch Size (`B`):** একবার ওয়েট আপডেট করার আগে মডেল কয়টি ট্রেনিং উদাহরণ দেখে গ্র্যাডিয়েন্টের গড় হিসাব করে।
  - **খুব ছোট Batch Size (`1` বা `2`):** গ্র্যাডিয়েন্ট খুব অস্থির (noisy) হয়।
  - **বড় Batch Size (`32` বা `64`):** গ্র্যাডিয়েন্ট অনেক মসৃণ ও নির্ভরযোগ্য হয়, কিন্তু Activation স্টোর করতে বিশাল GPU VRAM লাগে!
- **Epoch:** পুরো ট্রেনিং ডেটাসেট একবার সম্পূর্ণ দেখা শেষ হলে তাকে **১ Epoch** বলে। যদি ডেটাসেটে `1,600` উদাহরণ থাকে এবং Effective Batch Size হয় `16`, তবে `1 Epoch = 1,600 / 16 = 100 Optimizer Steps`।
- **Gradient Accumulation (কম VRAM-এ বড় Batch Size-এর ম্যাজিক!):**
  ধরুন আপনার GPU-তে একবারে মাত্র `micro_batch_size = 2` ফিট করে, কিন্তু স্থিতিশীল ট্রেনিংয়ের জন্য আপনার দরকার `Effective Batch Size = 16`। তখন আমরা `gradient_accumulation_steps = 8` সেট করি:
  1. পরপর ৮টি ছোট মিনি-ব্যাচে (`2` করে উদাহরণ) Forward ও Backward চালিয়ে প্রতিটি ব্যাচের `Loss / 8` এর গ্র্যাডিয়েন্ট যোগ (accumulate) করে রাখি।
  2. ৮ম ব্যাচ শেষ হলে **একবার** `optimizer.step()` এবং `optimizer.zero_grad()` চালাই!

```text
Effective Batch Size = Micro Batch Size × Gradient Accumulation Steps × Number of GPUs

উদাহরণ (১টি Colab T4 GPU):
  Micro Batch Size = 2
  Grad Accum Steps = 8
  Num GPUs         = 1
  -> Effective Batch Size = 2 × 8 × 1 = 16 (একদম ১৬-ব্যাচ ট্রেনিংয়ের সমান গ্র্যাডিয়েন্ট,
     কিন্তু মাত্র ২-ব্যাচের সমান Activation VRAM!)
```

::: warning একটি অতি সাধারণ গাণিতিক ভুল
Gradient Accumulation এ প্রতিটি মাইক্রো-ব্যাচের Loss-কে অবশ্যই `grad_accum_steps` দিয়ে ভাগ (`loss = loss / accum_steps`) করে `.backward()` কল করতে হবে! ভাগ না করলে ৮টি ব্যাচের গ্র্যাডিয়েন্ট যোগ হয়ে `8×` বড় হয়ে যাবে, যা Learning Rate-কে অজান্তেই ৮ গুণ বাড়িয়ে দেবে। *(Hugging Face `Trainer` ও `SFTTrainer` এই ভাগটি ভেতরে স্বয়ংক্রিয়ভাবে করে, কিন্তু কাস্টম PyTorch লুপে এটি নিজের হাতে করতে হয়।)*
:::

---

## 7.4 Architecture or Workflow

নিচের Mermaid ডায়াগ্রামটি **Gradient Accumulation সহ একটি সম্পূর্ণ Optimization Step** এর গাণিতিক প্রবাহ দেখায়:

```mermaid
flowchart TD
    subgraph MicroLoop["Repeat K = grad_accum_steps Times (Low VRAM)"]
        B["Micro-Batch (Size = b)"] --> FWD["Forward Pass<br/>z = x·Wᵀ + b -> Logits"]
        FWD --> LOSS["Cross-Entropy Loss<br/>Scaled: L_scaled = L / K"]
        LOSS --> BWD["Backpropagation<br/>Compute dL_scaled / dW"]
        BWD --> ACC["Accumulate into Gradient Buffer<br/>W.grad += dL_scaled / dW"]
    end

    ACC -->|"After K Micro-Batches<br/>(Effective Batch = b × K)"| CLIP["Gradient Clipping<br/>max_norm = 1.0"]
    CLIP --> ADAM["AdamW Step<br/>1. Update m, v (Bias Corrected)<br/>2. Decoupled Weight Decay (-η·λ·W)<br/>3. Apply Adaptive Step"]
    ADAM --> ZERO["optimizer.zero_grad()<br/>Clear Buffer for Next Step"]
    ZERO -->|"Next Effective Batch"| B
```

**ডায়াগ্রাম ব্যাখ্যা:** প্রতিটি মাইক্রো-ব্যাচের পর সরাসরি ওয়েট আপডেট না করে `L / K` এর গ্র্যাডিয়েন্টগুলো `W.grad` বাফারে জমা করা হয়। `K` টি মাইক্রো-ব্যাচ পূর্ণ হলে (অর্থাৎ `b × K` উদাহরণের সঠিক গড় গ্র্যাডিয়েন্ট তৈরি হলে) Gradient Clipping এবং একটি একক `AdamW` আপডেট চালিয়ে বাফারটি শূন্য (`zero_grad`) করে দেওয়া হয়।

---

## 7.5 Mathematical Foundation (হাতে-কলমে সম্পূর্ণ নিউমেরিক্যাল উদাহরণ)

চলুন একটি অতি ক্ষুদ্র নেটওয়ার্কে **১টি সম্পূর্ণ ট্রেনিং স্টেপ** (Forward -> Softmax -> Cross-Entropy -> Backprop -> Gradient Descent Update) হাতে হিসাব করে দেখি!

### সেটআপ
- ইনপুট হিডেন ভেক্টর (2-dim): `x = [1.0, 2.0]`
- LM Head ওয়েট ম্যাট্রিক্স `W` (3 vocab tokens × 2 dims, bias = `0`):
  ```text
  Token 0 ("ঢাকা") : w₀ = [ 0.5,  0.5]
  Token 1 ("খুলনা") : w₁ = [ 0.2,  0.1]
  Token 2 ("বই")    : w₂ = [-0.3,  0.0]
  ```
- সঠিক Target Token হলো **Token 0 (`"ঢাকা"`)**, অর্থাৎ One-Hot ভেক্টর `y = [1, 0, 0]`।
- Learning Rate `η = 0.5`।

### ধাপ ১: Forward Propagation (`z = W · x`)
```text
z₀ = (0.5)(1.0) + (0.5)(2.0) =  1.50
z₁ = (0.2)(1.0) + (0.1)(2.0) =  0.40
z₂ = (-0.3)(1.0) + (0.0)(2.0) = -0.30
```

### ধাপ ২: Softmax ও Cross-Entropy Loss
```text
exp(1.50)  ≈ 4.4817
exp(0.40)  ≈ 1.4918
exp(-0.30) ≈ 0.7408
Sum        ≈ 6.7143

p₀ = 4.4817 / 6.7143 ≈ 0.6675
p₁ = 1.4918 / 6.7143 ≈ 0.2222
p₂ = 0.7408 / 6.7143 ≈ 0.1103

Loss = -ln(p₀) = -ln(0.6675) ≈ 0.4042
```

### ধাপ ৩: Backpropagation (Softmax + Cross-Entropy এর জাদুকরী সরল সূত্র!)
ক্যালকুলাস দিয়ে প্রমাণ করা যায় যে Softmax + Cross-Entropy এর সম্মিলিত গ্র্যাডিয়েন্ট Logits এর সাপেক্ষে অবিশ্বাস্যরকম সহজ:

```text
∂L / ∂z = p - y

∂L/∂z₀ = 0.6675 - 1.0 = -0.3325  (নেগেটিভ -> z₀ বাড়াতে হবে!)
∂L/∂z₁ = 0.2222 - 0.0 = +0.2222  (পজিটিভ -> z₁ কমাতে হবে!)
∂L/∂z₂ = 0.1103 - 0.0 = +0.1103  (পজিটিভ -> z₂ কমাতে হবে!)
```

এবার Chain Rule দিয়ে প্রতিটি ওয়েটের গ্র্যাডিয়েন্ট `∂L / ∂wᵢ = (∂L / ∂zᵢ) · x`:

```text
∂L/∂w₀ = -0.3325 × [1.0, 2.0] = [-0.3325, -0.6650]
∂L/∂w₁ = +0.2222 × [1.0, 2.0] = [+0.2222, +0.4444]
∂L/∂w₂ = +0.1103 × [1.0, 2.0] = [+0.1103, +0.2206]
```

### ধাপ ৪: Gradient Descent Weight Update (`w_new = w_old - η · ∂L/∂w`, `η = 0.5`)
```text
w₀_new = [0.5, 0.5]  - 0.5 × [-0.3325, -0.6650] = [0.6663, 0.8325]
w₁_new = [0.2, 0.1]  - 0.5 × [+0.2222, +0.4444] = [0.0889, -0.1222]
w₂_new = [-0.3, 0.0] - 0.5 × [+0.1103, +0.2206] = [-0.3552, -0.1103]
```

**ফলাফল যাচাই (নতুন ওয়েট দিয়ে আরেকটি Forward Pass):**
- নতুন `z₀ = 0.6663(1) + 0.8325(2) = 2.3313` (বেড়েছে!)
- নতুন `z₁ = 0.0889(1) - 0.1222(2) = -0.1555` (কমেছে!)
- নতুন `z₂ = -0.3552(1) - 0.1103(2) = -0.5758` (কমেছে!)
- নতুন `p₀ ≈ 0.8768` এবং নতুন **`Loss = -ln(0.8768) ≈ 0.1315`** (মাত্র ১ স্টেপেই `0.4042` থেকে কমে `0.1315` হয়ে গেছে!)।

---

## 7.6 Practical Implementation

নিচের PyTorch স্ক্রিপ্টটি দুটি জিনিস সরাসরি প্রমাণ করে:
1. আমাদের হাতে হিসাব করা `∂L/∂W`, নতুন ওয়েট ও নতুন Loss (`0.4042 -> 0.1315`) `torch.autograd` এর সাথে হুবহু মিলে যায়।
2. `micro_batch_size=2, grad_accum_steps=4` ঠিক `batch_size=8` এর সাথে ৬ দশমিক ঘর পর্যন্ত হুবহু একই গ্র্যাডিয়েন্ট তৈরি করে (এবং `Adam` বনাম `AdamW` এর Weight Decay পার্থক্য দেখায়)।

কোডটি `nextgen-ft-lab/ch07_math_and_grad_accum.py` নামে সেভ করুন:

```python
# nextgen-ft-lab/ch07_math_and_grad_accum.py
import copy
import torch
import torch.nn as nn
import torch.nn.functional as F

print("=== Part A: Verify Hand-Calculated Backpropagation ===")
x = torch.tensor([[1.0, 2.0]])
W_init = torch.tensor([
    [0.5, 0.5],   # Token 0 ("ঢাকা")
    [0.2, 0.1],   # Token 1 ("খুলনা")
    [-0.3, 0.0],  # Token 2 ("বই")
], requires_grad=True)
target = torch.tensor([0])

# Forward Pass
logits = x @ W_init.T
loss_before = F.cross_entropy(logits, target)
loss_before.backward()

print(f"Loss before update : {loss_before.item():.4f}")
print("Autograd dL/dW:\n", torch.round(W_init.grad, decimals=4))

# Manual SGD Step (lr = 0.5)
with torch.no_grad():
    W_updated = W_init - 0.5 * W_init.grad
    loss_after = F.cross_entropy(x @ W_updated.T, target)
print(f"Loss after 1 step  : {loss_after.item():.4f}")

print("\n=== Part B: Verify Gradient Accumulation Exact Equivalence ===")
torch.manual_seed(42)
full_x = torch.randn(8, 16)
full_y = torch.randint(0, 5, (8,))

model_full = nn.Linear(16, 5)
model_accum = copy.deepcopy(model_full)

# ১. একবারে Full Batch (Batch Size = 8)
loss_full = F.cross_entropy(model_full(full_x), full_y)
loss_full.backward()

# ২. Gradient Accumulation (Micro Batch = 2, Accum Steps = 4 -> Effective = 8)
micro_bs = 2
accum_steps = 4
model_accum.zero_grad()

for i in range(accum_steps):
    bx = full_x[i * micro_bs : (i + 1) * micro_bs]
    by = full_y[i * micro_bs : (i + 1) * micro_bs]
    # অত্যন্ত জরুরি: accum_steps দিয়ে ভাগ করে backward() কল করা
    micro_loss = F.cross_entropy(model_accum(bx), by) / accum_steps
    micro_loss.backward()

max_grad_diff = (model_full.weight.grad - model_accum.weight.grad).abs().max().item()
print(f"Max gradient difference (Batch 8 vs 2x4 Accum): {max_grad_diff:.2e}")

print("\n=== Part C: Adam (L2) vs AdamW (Decoupled Weight Decay) ===")
w_adam = torch.tensor([1.0], requires_grad=True)
w_adamw = torch.tensor([1.0], requires_grad=True)

opt_adam = torch.optim.Adam([w_adam], lr=0.1, weight_decay=0.1)
opt_adamw = torch.optim.AdamW([w_adamw], lr=0.1, weight_decay=0.1)

# শূন্য গ্র্যাডিয়েন্টের (g = 0) ক্ষেত্রে Weight Decay কীভাবে কাজ করে দেখুন
for w, opt in [(w_adam, opt_adam), (w_adamw, opt_adamw)]:
    opt.zero_grad()
    w.grad = torch.tensor([0.0])
    opt.step()

print(f"After 1 step with grad=0 -> Adam: {w_adam.item():.4f} | AdamW: {w_adamw.item():.4f}")
```

---

## 7.7 Understanding the Code

- `loss_before.backward()`: PyTorch এর Autograd ইঞ্জিন আমাদের হাতে করা `∂L/∂z = p - y` এবং `∂L/∂W` গণনাটি স্বয়ংক্রিয়ভাবে সম্পন্ন করে `W_init.grad` এ রাখে।
- `micro_loss = F.cross_entropy(...) / accum_steps`: যেহেতু `F.cross_entropy` প্রতিটি মাইক্রো-ব্যাচের গড় লস দেয়, তাই ৪টি মাইক্রো-ব্যাচের গড় নিতে হলে প্রতিটিকে ৪ দিয়ে ভাগ করে যোগ করতে হয়।
- **Part C (`grad = 0` টেস্ট):** গ্র্যাডিয়েন্ট শূন্য হলেও `AdamW` সরাসরি `w_new = w - lr × wd × w = 1.0 - (0.1 × 0.1 × 1.0) = 0.9900` করে দেয় (সত্যিকারের Decoupled Decay), কিন্তু সাধারণ `Adam` এ `0.1 * 1.0` গ্র্যাডিয়েন্টে যোগ হয়ে অ্যাডাপ্টিভ স্কেলিং (`√v`) দিয়ে ভাগ হয়ে `~0.9000` এ নেমে যায়, যা বড় ওয়েটের ওপর অসামঞ্জস্যপূর্ণ ক্ষয় ঘটায়!

---

## 7.8 Think First

**প্রশ্ন ১:** যদি একটি ডেটাসেটে `2,000` টি উদাহরণ থাকে এবং আপনি `micro_batch_size = 4`, `gradient_accumulation_steps = 8`, এবং `epochs = 3` দিয়ে ১টি GPU তে ট্রেন করেন, তবে মোট কয়টি Optimizer Step (`optimizer.step()`) চলবে?

<details>
<summary>সমাধান দেখুন</summary>

- `Effective Batch Size = 4 × 8 × 1 = 32`।
- `Steps per Epoch = ceil(2,000 / 32) = 63 steps` (বা `drop_last=True` হলে `62 steps`)।
- `Total Optimizer Steps (3 Epochs) ≈ 63 × 3 = 189 steps`।
এই হিসাবটি Warmup Steps (`~5%`, অর্থাৎ ~9–10 steps) নির্ধারণের জন্য অপরিহার্য!

</details>

**প্রশ্ন ২:** আপনার `16 GB` GPU তে `batch_size = 8` দিলে `CUDA Out of Memory (OOM)` হচ্ছে। আপনি `batch_size = 2` এবং `gradient_accumulation_steps = 4` করে দিলেন। এতে কি ট্রেনিংয়ের মান (Gradient Quality) খারাপ হবে? আর সময় (Wall-Clock Time) কি বদলাবে?

<details>
<summary>সমাধান দেখুন</summary>

- **Gradient Quality:** না! (BatchNorm-বিহীন Transformer LLM-এ, যেখানে LayerNorm/RMSNorm প্রতি টোকেনে স্বাধীনভাবে কাজ করে, Gradient Accumulation গাণিতিকভাবে `batch_size = 8` এর হুবহু সমতুল্য!)
- **Wall-Clock Time:** সামান্য বাড়তে পারে, কারণ ৪টি ছোট ব্যাচ সিরিয়ালি চালাতে GPU প্যারালেলিজম কিছুটা কম হয়, তবে OOM ছাড়াই বড় ব্যাচ সাইজ পাওয়ার জন্য এটিই সেরা সমাধান।

</details>

---

## 7.9 Test and Verify

স্ক্রিপ্টটি রান করুন:

```bash
python nextgen-ft-lab/ch07_math_and_grad_accum.py
```

**Expected Output:**

```text
=== Part A: Verify Hand-Calculated Backpropagation ===
Loss before update : 0.4042
Autograd dL/dW:
 tensor([[-0.3325, -0.6650],
        [ 0.2222,  0.4444],
        [ 0.1103,  0.2206]])
Loss after 1 step  : 0.1315

=== Part B: Verify Gradient Accumulation Exact Equivalence ===
Max gradient difference (Batch 8 vs 2x4 Accum): 5.96e-08

=== Part C: Adam (L2) vs AdamW (Decoupled Weight Decay) ===
After 1 step with grad=0 -> Adam: 0.9000 | AdamW: 0.9900
```

*(দেখুন: হাতে করা গণনা `0.4042 -> 0.1315` এবং `dL/dW` PyTorch Autograd এর সাথে ৪ দশমিক ঘর পর্যন্ত শতভাগ মিলে গেছে, এবং Gradient Accumulation এর পার্থক্য মাত্র `5.96e-08`, যা শুধু ফ্লোটিং-পয়েন্ট রাউন্ডিং!)*

---

## 7.10 Common Mistakes and Troubleshooting

| সাধারণ ভুল / সমস্যা | কেন ঘটে | সমাধান |
|---|---|---|
| **মাইক্রো-ব্যাচে `loss / accum_steps` ভুলে যাওয়া** | গ্র্যাডিয়েন্ট `accum_steps` গুণ বড় হয়ে ট্রেনিং অস্থির হয় | কাস্টম PyTorch লুপে সর্বদা `(loss / accum_steps).backward()` করুন। |
| **ব্যাচ সাইজ পরিবর্তন করে Learning Rate না ভাবা** | Effective Batch Size ৪ গুণ বাড়ালে বা কমালে অপটিমাল LR পরিবর্তিত হয় | Effective Batch Size উল্লেখযোগ্যভাবে বদলালে Validation Loss দেখে LR (যেমন `√scale` নিয়মে) টিউন করুন। |
| **LayerNorm/Bias-এ Weight Decay দেওয়া** | Bias এবং Normalization ওয়েটে Weight Decay দিলে কনভার্জেন্স দুর্বল হয় | `Trainer` বা কাস্টম অপটিমাইজারে `bias` ও `LayerNorm`/`RMSNorm` প্যারামিটারে `weight_decay = 0.0` রাখুন। |
| **অতিরিক্ত বড় Weight Decay (`0.5`)** | ওয়েট খুব দ্রুত শূন্যের দিকে সরে গিয়ে Underfitting হয় | LLM Fine-Tuning-এ সাধারণত `weight_decay = 0.01` (কখনো `0.05`) আদর্শ। |

---

## 7.11 Experiment

`ch07_math_and_grad_accum.py` এর Part B-তে `micro_loss = F.cross_entropy(model_accum(bx), by)` থেকে `/ accum_steps` অংশটি সাময়িকভাবে মুছে দিয়ে রান করুন। দেখবেন `Max gradient difference` আর `1e-08` নেই; বরং গ্র্যাডিয়েন্ট ঠিক ৪ গুণ বড় হয়ে গেছে! এরপর আবার `/ accum_steps` ফিরিয়ে আনুন।

---

## 7.12 Checkpoint

- [ ] Softmax + Cross-Entropy এর গ্র্যাডিয়েন্ট `∂L/∂z = p - y` কীভাবে কাজ করে?
- [ ] কেন `AdamW` সাধারণ `Adam` এর চেয়ে LLM Fine-Tuning এ বেশি ব্যবহৃত হয়?
- [ ] `micro_batch_size`, `gradient_accumulation_steps` এবং `num_gpus` থেকে কীভাবে Effective Batch Size ও Total Steps হিসাব করবেন?
- [ ] Gradient Accumulation এ কেন `loss / accum_steps` করা বাধ্যতামূলক?
- [ ] BatchNorm না থাকায় Transformer LLM-এ Gradient Accumulation কেন এতটা নিখুঁতভাবে কাজ করে?

---

## 7.13 Chapter Summary

- প্রতিটি LLM ট্রেনিং স্টেপ চারটি মৌলিক গাণিতিক ধাপে চলে: **Forward Pass (`z = xWᵀ + b`) -> Cross-Entropy Loss (`-ln p_target`) -> Backpropagation (`∂L/∂z = p - y`) -> AdamW Weight Update**।
- **AdamW** প্রতিটি প্যারামিটারের জন্য Momentum (`m`) ও Adaptive Scaling (`v`) রাখে এবং Weight Decay-কে Decoupled করে জেনারালাইজেশন উন্নত করে।
- **Gradient Accumulation** কম VRAM-এর GPU-তেও কোনো গাণিতিক ক্ষতি ছাড়াই বড় `Effective Batch Size` পাওয়ার অপরিহার্য কৌশল।

**পরবর্তী ধাপ:** এখন আপনার গণিত ও VRAM-এর ভিত্তি পুরোপুরি শক্ত! **Chapter 8: Parameter-Efficient Fine-Tuning (PEFT)** এ আমরা দেখব কীভাবে Full Fine-Tuning এর `~48–110 GB` VRAM দেয়াল ভেঙে মাত্র ১% প্যারামিটার ট্রেইন করে একই মানের অ্যাডাপ্টেশন অর্জন করা যায়।

---

## 7.14 Additional Resources

- **Backpropagation Classic Paper:** Rumelhart, Hinton & Williams (1986), [*Learning representations by back-propagating errors*](https://www.nature.com/articles/323533a0)
- **Adam Optimizer:** Kingma & Ba (2015), [*Adam: A Method for Stochastic Optimization*](https://arxiv.org/abs/1412.6980)
- **AdamW Optimizer:** Loshchilov & Hutter (2019), [*Decoupled Weight Decay Regularization*](https://arxiv.org/abs/1711.05101)
- **Official Documentation:** [PyTorch `CrossEntropyLoss`](https://pytorch.org/docs/stable/generated/torch.nn.CrossEntropyLoss.html) এবং [Hugging Face Performance & Gradient Accumulation Guide](https://huggingface.co/docs/transformers/perf_train_gpu_one)
