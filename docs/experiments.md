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
  the base has the same one-register problem. We need human sets for other
  registers (email, long form, conversation), with licenses that allow
  training. Check what is available before the first run.
- How much personal data moves the voice? Sweep the personal share in arm F
  (for example 10%, 30%, 60%).
- Does a mode tag in the prompt (chat, email, brief) keep registers apart, or
  does it pay to blend them?
