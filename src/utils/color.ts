export type AccentScale = Record<
  "50" | "100" | "200" | "600" | "700" | "800" | "900",
  string
>;

function clamp(n: number, min = 0, max = 255) {
  return Math.min(max, Math.max(min, Math.round(n)));
}

function toHex(r: number, g: number, b: number) {
  return `#${[r, g, b].map((v) => clamp(v).toString(16).padStart(2, "0")).join("")}`;
}

function mix(hex: string, target: number, weight: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const mix1 = (c: number) => c + (target - c) * weight;
  return toHex(mix1(r), mix1(g), mix1(b));
}

/** Derives a blue-scale palette (matching --c-blue-*) from an accent hex. */
export function accentScale(hex: string): AccentScale {
  return {
    "50": mix(hex, 255, 0.93),
    "100": mix(hex, 255, 0.82),
    "200": mix(hex, 255, 0.62),
    "600": hex,
    "700": mix(hex, 0, 0.14),
    "800": mix(hex, 0, 0.26),
    "900": mix(hex, 0, 0.4),
  };
}
