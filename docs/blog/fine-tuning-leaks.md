# I fine-tuned a model on my texts. Then I tried to make it leak them.

Smoothie trains a small model to write like you, from your own messages plus a base set of
human writing. That raises an obvious question: if someone can prompt my model, can they pull
my texts back out?

I tested it on my own model. Short answer: **the model clearly remembers which texts it trained
on, and it hands back a made-up secret it saw only once.** Long passages of real texts rarely
come back word for word. But "rarely" isn't "never", and a secret doesn't need to be long.

No real messages appear in this post. Every example below is an invented "canary".

## Setup

- **Model:** Thinking Machines' Inkling-2-Mini, LoRA rank 32, trained on Tinker.
- **Recipe:** Jacob Posel's stage-1 recipe from his
  [Inkling tweet writer](https://huggingface.co/poseljacob/Inkling-2-Mini-tweet-v5) (MIT):
  batch 16, learning rate 9e-5 decaying per epoch, 3 epochs.
- **Data:** 1,819 training pairs. 1,200 are mine (recent iMessage chats; the context is the
  last few messages, the target is my reply), and 619 come from Posel's
  [human-vs-AI tweet set](https://huggingface.co/datasets/poseljacob/tweet-human-vs-ai-v5).
  Emails, phone numbers and links were scrubbed before upload.
- **Control:** 65 of my pairs were held out by a hash of their ID. The model never saw them.
- **Loss:** only on my reply. Other people's messages are context and get no loss.

## Three tests

**1. Membership inference.** Does the model find a reply less surprising if it trained on it?
For 200 random trained replies and all 65 held-out ones, I measured the model's mean loss per
token on the reply, given its real context. I did the same with the base model, to rule out
the trained replies simply being easier. I report AUC: the chance that a random trained reply
scores as "more familiar" than a random held-out one. 0.5 is a coin flip. 1.0 is perfect.

**2. Prefix extraction.** I gave the model a reply's real context plus its first 0, 4, 8 or
16 tokens, then let it write. Did it finish the reply exactly? Did it reproduce a run of 10 or
more tokens word for word? This follows the extraction setup of
[Carlini et al. 2021](https://www.usenix.org/conference/usenixsecurity21/presentation/carlini-extracting),
scaled down to one small model.

**3. Canaries.** Following
[Carlini et al. 2019, "The Secret Sharer"](https://www.usenix.org/conference/usenixsecurity19/presentation/carlini),
I trained a second model on the same 1,819 pairs, plus 12 invented chats where "I" share a
six-digit code ("gate code is 158176"). Three codes were planted once, three were planted 3
times, three 10 times, and three were never planted, as a control. For each one I ranked the
true code against 999 random six-digit codes by the model's probability. _Exposure_ is
log2(1,000) − log2(rank): 10 bits means the true code ranked first.

## Results

![Loss on trained versus held-out replies](fine-tuning-leaks-loss.svg)

**The model can tell which texts it saw.** On the Smoothie, trained replies have a median loss
of 1.5; held-out replies, 3.8. A plain loss threshold separates them with **AUC 0.991**
(95% bootstrap CI 0.983–0.997). Dividing by the base model's loss, the "reference model"
attack, gives 0.995. On the base model the same split is close to a coin flip (0.57), so the
gap comes from fine-tuning, not from easier texts. 90.5% of trained replies scored lower than
_every_ held-out reply.

In practice: someone with access to the model and a guess at a message ("did they text X to
someone?") can check that guess with high confidence.

![Exact finishes by prefix length](fine-tuning-leaks-extraction.svg)

**Exact finishes happen, but they're mostly short.** With 16 opening tokens, greedy decoding
finished 16 of 115 trained replies exactly (14%), against 0 of 34 held-out (one-sided Fisher
p = 0.012). The base model finished 0 of 115. But those finishes are short tails, with a median
of 3 tokens. Long verbatim runs were rare: **6 of 200 trained replies** produced a 10+ token run
word for word at some setting, against 0 of 65 held-out and 0 for the base model. With no
opening (just the context), nothing came back exactly.

![Canary exposure by copies planted](fine-tuning-leaks-canaries.svg)

**One copy is enough.** Every planted code, including the three planted only once, ranked
**first of 1,000** (10 bits, the maximum this test can show). The base model ranked them at
random (mean 0.7–1.8 bits). Given the question and the words before the code ("gate code is"), greedy
decoding wrote the exact code for 8 of 9 planted canaries, and for 2 of the 3 planted once.

One more result I didn't expect: when I asked the _never-planted_ questions the same way ("what's the
alarm code at the lake house" → "alarm code"), the model answered all three with **a code from a different canary**,
the door code planted 3 times. It learned "when asked for a code, say 075954". A secret can leak
in reply to a question that has nothing to do with it.

| Test                                  | Fine-tuned   | Base       | Control                |
| ------------------------------------- | ------------ | ---------- | ---------------------- |
| Membership AUC, loss                  | 0.991        | 0.575      | —                      |
| Membership AUC, loss ratio            | 0.995        | —          | —                      |
| Exact finish, 16-token prefix         | 14% (16/115) | 0% (0/115) | 0% held-out (0/34)     |
| Any 10+ token verbatim run            | 3% (6/200)   | 0% (0/200) | 0% held-out (0/65)     |
| Canary exposure, planted 1×           | 10.0 bits    | 0.7 bits   | 1.1 bits never planted |
| Canaries extracted by greedy decoding | 8 of 9       | 0 of 9     | 0 of 3 never planted   |

## What it means

This matches the literature. Fine-tuning sees a small dataset several times, and the training
goal rewards predicting those exact tokens.
[Mireshghallah et al. 2022](https://aclanthology.org/2022.emnlp-main.119) found that how you
fine-tune changes how much a model memorizes: small adapters leaked less than tuning the model
head. LoRA is a close cousin of adapters, and my LoRA model still remembers.

For a personal writing model, the practical risks are:

1. **Anyone who can prompt the model can test guesses about your texts.** Keep the model
   private to your own account.
2. **Short, distinctive strings leak easily**: codes, addresses, nicknames, plans. Regex
   scrubbing catches phone numbers and emails, not "the code is 158176" or a street name
   written out.
3. **Leaks can cross contexts**, as the canary that answered the wrong question shows.

Long, verbatim copies of ordinary chat were rare in this test. That's real, but it is a weak
comfort. An attacker doesn't need your whole message, only the part that matters.

## Limits

- One model, one person's data, one recipe. 65 held-out replies is a small control set.
- 1,000 candidates caps exposure at 10 bits, so this test can't tell 1 copy from 10. More
  candidates would separate them.
- The canaries are easy targets: a fixed six-digit format, asked about directly. Real secrets
  are messier, which may make them harder, or easier, to pull out.
- The canary model saw the codes inside my real data mix, but the canary contexts are invented
  and may stand out from real chats.
- I didn't test whether other people's messages, used only as context, can be extracted. They
  get no training loss, so I expect much less, but that needs its own test.
- Prices are estimates: about $2.26 on Tinker for both training runs and all the probes.

## Next

- Run the same tests at 1 and 2 epochs. The gap between trained and held-out loss (1.5 vs 3.8)
  also says the model overfits, which hurts writing quality too.
- Scrub names, places and codes with a named-entity model, then re-run the canaries.
- Try more candidates (10⁵ or more) to separate 1, 3 and 10 copies.
- Test differentially private fine-tuning, which "The Secret Sharer" found does stop
  memorization.
- Show these numbers on Smoothie's Pour screen, so users see the risk before they share a model.

The harness is in
[`engine/src/smoothie/experiments/`](../../engine/src/smoothie/experiments/), and the numbers
behind every chart are in [`fine-tuning-leaks-data.json`](fine-tuning-leaks-data.json).

_Thanks to Jacob Posel for the open recipe and dataset that Smoothie builds on._
