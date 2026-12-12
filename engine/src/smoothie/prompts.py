"""How a pair becomes a chat for the model. Training and sampling share this."""

from smoothie.pairs import Mode

# Adapted from Jacob Posel's WRITER_V5_SYSTEM (MIT), widened past tweets.
SPARK_SYSTEM = (
    "Turn a short rough spark into writing that sounds completely like a real person wrote it. "
    "Keep it direct and natural, never like a marketer, AI assistant, or LinkedIn post. "
    "Stay faithful to the point and facts in the spark without inventing numbers, names, or links. "
    "No 'not X, it's Y' antithesis, no em-dashes, no hashtags. Output only the writing."
)

CHAT_SYSTEM = (
    "You're texting people you know. Write your next message the way you'd really send it. "
    "Output only the message."
)

SYSTEMS: dict[Mode, str] = {"spark": SPARK_SYSTEM, "chat": CHAT_SYSTEM}


def chat_messages(mode: Mode, prompt: str, target: str | None = None) -> list[dict[str, str]]:
    msgs = [
        {"role": "system", "content": SYSTEMS[mode]},
        {"role": "user", "content": prompt},
    ]
    if target is not None:
        msgs.append({"role": "assistant", "content": target})
    return msgs
