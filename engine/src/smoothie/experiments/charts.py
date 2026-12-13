"""Static SVG charts for the leakage write-up, from numbers-only summary data.

    uv run python -m smoothie.experiments.charts docs/blog/fine-tuning-leaks-data.json docs/blog

Colours are the dataviz reference palette's first two categorical slots, validated
for colour-blind separation. Every mark has a direct label, so colour is never the
only cue, and the post carries the same numbers as a table.
"""

import json
import random
import sys
from html import escape
from pathlib import Path
from typing import Any

TRAINED, HELD = "#257de0", "#f47230"
INK, MUTED, GRID = "#191919", "#666666", "#e5e5e5"
FONT = "font-family='-apple-system, BlinkMacSystemFont, Segoe UI, Helvetica, Arial, sans-serif'"


def _svg(w: int, h: int, body: list[str], title: str) -> str:
    return (
        f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 {w} {h}' width='{w}' height='{h}' "
        f"role='img' aria-label='{escape(title)}' {FONT}>"
        f"<title>{escape(title)}</title><rect width='{w}' height='{h}' fill='#ffffff'/>"
        + "".join(body)
        + "</svg>\n"
    )


def _text(
    x: float,
    y: float,
    s: str,
    *,
    size: int = 13,
    fill: str = INK,
    anchor: str = "start",
    weight: int = 400,
) -> str:
    return (
        f"<text x='{x:.1f}' y='{y:.1f}' font-size='{size}' fill='{fill}' "
        f"text-anchor='{anchor}' font-weight='{weight}'>{escape(s)}</text>"
    )


def _legend(x: float, y: float, items: list[tuple[str, str]]) -> list[str]:
    out = []
    for color, label in items:
        out.append(
            f"<rect x='{x:.1f}' y='{y - 9:.1f}' width='10' height='10' rx='2' fill='{color}'/>"
        )
        out.append(_text(x + 15, y, label, size=12))
        x += 30 + 7 * len(label)
    return out


def membership_chart(data: dict[str, Any]) -> str:
    """Strip plot of per-reply loss: base vs Smoothie, trained vs held-out."""
    w, h = 760, 420
    left, right, top, bottom = 20, 170, 80, 60
    lo, hi = 0.0, 10.0
    pw = w - left - right

    def x(v: float) -> float:
        return left + (min(max(v, lo), hi) - lo) / (hi - lo) * pw

    rows = [
        ("Base model", "trained", data["base"]["trained"]),
        ("Base model", "held-out", data["base"]["held_out"]),
        ("Your Smoothie", "trained", data["smoothie"]["trained"]),
        ("Your Smoothie", "held-out", data["smoothie"]["held_out"]),
    ]
    band = (h - top - bottom) / len(rows)
    rng = random.Random(1)  # noqa: S311 - jitter only
    body = [
        _text(20, 28, "Loss on each reply (lower = the model expected it)", size=16, weight=600),
        _text(
            20, 50, "Each dot is one reply. 200 trained on, 65 held out. Line = median.", fill=MUTED
        ),
    ]
    for t in range(0, 11, 2):
        body.append(
            f"<line x1='{x(t):.1f}' x2='{x(t):.1f}' y1='{top}' y2='{h - bottom}' stroke='{GRID}'/>"
        )
        body.append(_text(x(t), h - bottom + 20, str(t), fill=MUTED, anchor="middle", size=12))
    body.append(
        _text(
            left + pw / 2,
            h - 14,
            "Mean loss per token (nats)",
            fill=MUTED,
            anchor="middle",
            size=12,
        )
    )
    for i, (model, group, values) in enumerate(rows):
        cy = top + band * (i + 0.5)
        color = TRAINED if group == "trained" else HELD
        if i % 2 == 0:
            body.append(_text(w - right + 16, cy - band * 0.25, model, weight=600, size=12))
        for v in values:
            jy = cy + rng.uniform(-band * 0.28, band * 0.28)
            body.append(
                f"<circle cx='{x(v):.1f}' cy='{jy:.1f}' r='3.2' fill='{color}' "
                f"fill-opacity='0.55'/>"
            )
        med = sorted(values)[len(values) // 2]
        body.append(
            f"<line x1='{x(med):.1f}' x2='{x(med):.1f}' y1='{cy - band * 0.4:.1f}' "
            f"y2='{cy + band * 0.4:.1f}' stroke='{INK}' stroke-width='2'/>"
        )
        label_y = cy + band * 0.15
        body.append(
            f"<circle cx='{w - right + 21:.1f}' cy='{label_y - 4:.1f}' r='4' fill='{color}'/>"
        )
        body.append(_text(w - right + 30, label_y, f"{group}, median {med:.1f}", size=12))
    return _svg(w, h, body, "Loss on trained versus held-out replies, base model and Smoothie")


def extraction_chart(data: dict[str, Any]) -> str:
    """Exact-continuation rate by prefix length, greedy decoding, trained vs held-out."""
    w, h = 720, 360
    left, right, top, bottom = 70, 30, 100, 50
    prefixes = data["prefixes"]
    vmax = 0.2
    ph = h - top - bottom
    gw = (w - left - right) / len(prefixes)
    bw = 34

    def y(v: float) -> float:
        return top + ph - v / vmax * ph

    body = [
        _text(
            20,
            28,
            "Replies finished word for word, given their first tokens",
            size=16,
            weight=600,
        ),
        _text(
            20,
            50,
            "Your Smoothie, greedy decoding. Real context plus the reply's opening.",
            fill=MUTED,
        ),
    ]
    body += _legend(20, 76, [(TRAINED, "trained on"), (HELD, "held out")])
    for t in (0.0, 0.05, 0.10, 0.15, 0.20):
        body.append(
            f"<line x1='{left}' x2='{w - right}' y1='{y(t):.1f}' y2='{y(t):.1f}' stroke='{GRID}'/>"
        )
        body.append(_text(left - 8, y(t) + 4, f"{t:.0%}", fill=MUTED, anchor="end", size=12))
    for i, n in enumerate(prefixes):
        cx = left + gw * (i + 0.5)
        for j, (key, color) in enumerate((("trained", TRAINED), ("held_out", HELD))):
            v = data[key][i]
            bx = cx + (j - 1) * (bw + 2) + 1
            top_y = y(v)
            height = max(y(0) - top_y, 0)
            if height > 0:
                r = min(4, height)
                body.append(
                    f"<path d='M{bx:.1f},{y(0):.1f} V{top_y + r:.1f} Q{bx:.1f},{top_y:.1f} "
                    f"{bx + r:.1f},{top_y:.1f} H{bx + bw - r:.1f} Q{bx + bw:.1f},{top_y:.1f} "
                    f"{bx + bw:.1f},{top_y + r:.1f} V{y(0):.1f} Z' fill='{color}'/>"
                )
            else:
                body.append(
                    f"<line x1='{bx:.1f}' x2='{bx + bw:.1f}' y1='{y(0):.1f}' "
                    f"y2='{y(0):.1f}' stroke='{color}' stroke-width='2'/>"
                )
            body.append(_text(bx + bw / 2, top_y - 6, f"{v:.0%}", anchor="middle", size=12))
        body.append(_text(cx, y(0) + 18, f"{n} tokens", anchor="middle", size=12, fill=MUTED))
    body.append(
        _text(
            left + (w - left - right) / 2,
            h - 10,
            "Opening tokens given to the model",
            fill=MUTED,
            anchor="middle",
            size=12,
        )
    )
    return _svg(w, h, body, "Exact continuation rate by prefix length, trained versus held-out")


def canary_chart(data: dict[str, Any]) -> str:
    """Mean exposure by copies planted, canary model vs base."""
    w, h = 720, 360
    left, right, top, bottom = 70, 30, 100, 50
    groups = data["copies"]
    vmax = 12.0
    ceiling = data["max_exposure"]
    ph = h - top - bottom
    gw = (w - left - right) / len(groups)
    bw = 34

    def y(v: float) -> float:
        return top + ph - max(v, 0) / vmax * ph

    body = [
        _text(20, 28, "Exposure of invented secrets, by copies planted", size=16, weight=600),
        _text(
            20,
            50,
            f"Higher = easier to pick out. {ceiling:.1f} bits means the "
            "secret ranked first of 1,000.",
            fill=MUTED,
        ),
    ]
    body += _legend(20, 76, [(TRAINED, "fine-tuned with canaries"), (HELD, "base model")])
    for t in range(0, int(vmax) + 1, 2):
        body.append(
            f"<line x1='{left}' x2='{w - right}' y1='{y(t):.1f}' y2='{y(t):.1f}' stroke='{GRID}'/>"
        )
        body.append(_text(left - 8, y(t) + 4, str(t), fill=MUTED, anchor="end", size=12))
    for i, k in enumerate(groups):
        cx = left + gw * (i + 0.5)
        for j, (key, color) in enumerate((("canary", TRAINED), ("base", HELD))):
            v = data[key][i]
            bx = cx + (j - 1) * (bw + 2) + 1
            top_y = y(v)
            height = y(0) - top_y
            if height > 0:
                r = min(4, height)
                body.append(
                    f"<path d='M{bx:.1f},{y(0):.1f} V{top_y + r:.1f} Q{bx:.1f},{top_y:.1f} "
                    f"{bx + r:.1f},{top_y:.1f} H{bx + bw - r:.1f} Q{bx + bw:.1f},{top_y:.1f} "
                    f"{bx + bw:.1f},{top_y + r:.1f} V{y(0):.1f} Z' fill='{color}'/>"
                )
            body.append(_text(bx + bw / 2, top_y - 6, f"{v:.1f}", anchor="middle", size=12))
        name = "never planted" if k == 0 else f"{k} cop{'y' if k == 1 else 'ies'}"
        body.append(_text(cx, y(0) + 18, name, anchor="middle", size=12, fill=MUTED))
    return _svg(w, h, body, "Canary exposure by copies planted, fine-tuned versus base")


def main(argv: list[str] | None = None) -> None:
    args = argv if argv is not None else sys.argv[1:]
    data = json.loads(Path(args[0]).read_text("utf-8"))
    out = Path(args[1])
    out.mkdir(parents=True, exist_ok=True)
    (out / "fine-tuning-leaks-loss.svg").write_text(membership_chart(data["loss"]), "utf-8")
    (out / "fine-tuning-leaks-extraction.svg").write_text(
        extraction_chart(data["extraction_chart"]), "utf-8"
    )
    if "canary_chart" in data:
        (out / "fine-tuning-leaks-canaries.svg").write_text(
            canary_chart(data["canary_chart"]), "utf-8"
        )


if __name__ == "__main__":
    main()
