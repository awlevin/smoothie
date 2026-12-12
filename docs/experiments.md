# Data-mix experiments

Status: plan. Runs once the engine can ingest and train.

## Question

What mix of training data gives the most human-sounding writer, and does
writing from many of your own sources beat any single one?

A model trained only on your tweets learns your Twitter voice. Only email, your
email voice. Each source is one register. The bet is that breadth across your
sources, on top of a base of other people's human writing, gives a rounder
voice that holds up on tasks it didn't see.

## Arms

All arms use the same recipe: Inkling-2-Mini, LoRA rank 32, 3 epochs.

| Arm | Base (human seed) | Your data          |
| --- | ----------------- | ------------------ |
| A   | Yes               | None               |
| B   | Yes               | Texts              |
| C   | Yes               | Email              |
| D   | Yes               | Posts and notes    |
| E   | Yes               | Site copy you like |
| F   | Yes               | All of B–E         |
| G   | No                | All of B–E         |

- **Control for size.** Breadth must not just mean "more data". Cap the
  personal part of each arm at the same pair count, and add an F-uncapped arm
  to see what extra data buys on top.
- **Keep the base fixed** across A–F, so only the personal mix changes.

## Evaluation

Hold out prompts from every register, so each arm is tested on registers it
was and wasn't trained on (a train × test matrix):

- texts: thread context → your reply
- email: thread → your reply
- short post: spark → post
- long form: brief → passage
- web copy: brief → hero or section

Measures, per arm and register:

1. **Real or Smoothie.** You pick the real answer from a pair of real answer
   and model answer. Fool rate is the headline number. You are the judge who
   knows the voice best.
2. **AI tells.** Rate of antithesis, em-dashes and crutch phrases, by Posel's
   voice gate (`voice_gate_v5.py`).
3. **Detector score.** Posel's MIT detector ensemble (ModernBERT, DeBERTa,
   RoBERTa). It was trained on tweets, so treat it as weak outside that register.
4. **Faithfulness.** An LLM check that the output makes sense and follows the
   prompt, so a model can't score "human" by writing nonsense.

## Cost

About $1–2 per arm on Tinker at the estimated rate (see
[architecture.md](architecture.md#open-items)). Eight arms cost under $20.

## Data hygiene

- Runs read personal data from the local store and write results to a
  gitignored folder.
- Commit only configs and aggregate numbers. Never commit samples, prompts or
  outputs that hold personal data.

## Open questions

- **The base is tweets only.** Posel's set is 619 tweets from 64 writers, so
  the base has the same one-register problem. See "Candidate base sets" below.
- How much personal data moves the voice? Sweep the personal share in arm F
  (for example 10%, 30%, 60%).
- Does a mode tag in the prompt (chat, email, brief) keep registers apart, or
  does it pay to blend them?

## Candidate base sets

Surveyed Dec 2026. Licenses are as each dataset's own page states them; for
scraped sets the tag is the uploader's claim and the authors still own the
text. Prefer writing from before late 2022, to keep AI text out.

| Set                                                                                             | Register                      | License                          | Pairs from                                            |
| ----------------------------------------------------------------------------------------------- | ----------------------------- | -------------------------------- | ----------------------------------------------------- |
| [webis/tldr-17](https://huggingface.co/datasets/webis/tldr-17)                                  | Personal posts, 2006–16       | CC BY 4.0                        | The author's own TL;DR → post. A natural brief        |
| [common-pile/cccc](https://huggingface.co/datasets/common-pile/cccc)                            | Blogs, essays, some site copy | CC BY / BY-SA / CC0 per document | Reverse brief → passage. Filter to before 2022        |
| [google/civil_comments](https://huggingface.co/datasets/google/civil_comments)                  | Casual comments, 2015–17      | CC0                              | Topic → comment                                       |
| [common-pile/stackexchange](https://huggingface.co/datasets/common-pile/stackexchange)          | Forum Q&A                     | CC BY-SA                         | Question → answer. Filter to before 2022              |
| [SMS Spam Collection](https://archive.ics.uci.edu/dataset/228/sms+spam+collection) ("ham" only) | Real texts, 2011–12           | CC BY 4.0 (UCI)                  | Brief → text. Small, no threads                       |
| [common-pile/ubuntu_irc](https://huggingface.co/datasets/common-pile/ubuntu_irc)                | Multi-turn chat               | Public domain                    | Thread → reply. Tech support tone                     |
| [GoEmotions](https://huggingface.co/datasets/google-research-datasets/go_emotions)              | Short comments, to 2019       | Apache 2.0                       | Brief → comment                                       |
| [HC3](https://huggingface.co/datasets/Hello-SimpleAI/HC3) human answers                         | Q&A                           | CC BY-SA 4.0                     | Question → answer. Its AI answers make eval negatives |

Avoid: non-commercial licenses (Blog Authorship Corpus, DailyDialog, Yelp),
no license (Amazon Reviews 2023, Cornell Movie Dialogs), AI-generated or
AI-contaminated sets (OASST, SODA, WildChat), and anything under X or Reddit
platform terms after 2022. Enron is research-only and full of personal data.

Gaps: no clean open set of email or marketing copy. Email will lean on the
user's own mail; site copy on cccc or pre-2022 web crawls with a landing-page
filter.
