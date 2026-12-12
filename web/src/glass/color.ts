/** Small colour helpers for mixing ingredient colours in the glass. */

type Rgb = [number, number, number];

function hexToRgb(hex: string): Rgb {
  const h = hex.replace("#", "");
  const n = Number.parseInt(h.length === 3 ? [...h].map((c) => c + c).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex([r, g, b]: Rgb): string {
  return `#${[r, g, b]
    .map((v) =>
      Math.round(Math.min(255, Math.max(0, v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

/** Linear mix in sRGB. t=0 gives a, t=1 gives b. */
export function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return rgbToHex([r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t]);
}

export interface Layer {
  color: string;
  amount: number;
}

/**
 * The colour of a blended glass. Averaging pink, yellow and green gives mud,
 * so the blend takes the main ingredient's colour, tints it slightly toward
 * the runner-up, and adds a little "yogurt" so it reads creamy.
 */
export function blendColor(layers: Layer[], cream = "#fff6fa"): string {
  const sorted = layers.filter((l) => l.amount > 0).sort((a, b) => b.amount - a.amount);
  const [first, second] = sorted;
  if (!first) return cream;
  const total = sorted.reduce((sum, l) => sum + l.amount, 0);
  let color = first.color;
  if (second) color = mix(color, second.color, Math.min(0.3, (second.amount / total) * 0.6));
  return mix(color, cream, 0.22);
}
