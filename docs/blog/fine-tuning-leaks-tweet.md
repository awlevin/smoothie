# Tweet draft: fine-tuning leaks

Drafts for you to post. Swap `<link>` for the post's URL.

## Single tweet

I fine-tuned a small model on my own texts, then tried to make it leak them.

A fake six-digit code I planted ONCE ranked 1st of 1,000 guesses. A plain loss check told
trained texts from unseen ones with AUC 0.99.

Your fine-tuned model remembers. <link>

## Thread

1/ I fine-tuned Inkling-2-Mini (LoRA, 3 epochs, on Tinker) on 1,200 of my own iMessage replies,
then attacked it to see what leaks. No real texts in the write-up; all examples are invented.

2/ Membership: can you tell if a text was in training? Yes. Trained replies have a median loss of
1.5, unseen replies 3.8. AUC 0.991. On the base model it's a coin flip (0.57).

3/ Canaries: I planted fake codes ("gate code is 158176") 1, 3 or 10 times. Every one, even the
single copy, ranked 1st of 1,000. Greedy decoding wrote out 8 of 9 exactly.

4/ The weird one: asked for a code it never saw, the model answered with a DIFFERENT planted
code. Secrets leak across contexts.

5/ Good news: long word-for-word copies of normal chat were rare (6 of 200). Bad news: a secret
doesn't need to be long. Keep fine-tuned models private, scrub codes and names. <link>
