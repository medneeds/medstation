import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";

// Mesmas fontes do app (tailwind.config.ts): Inter Tight, Fraunces e JetBrains Mono, servidas localmente.
const FACES: [string, string, string][] = [
  ["Inter Tight", "fonts/InterTight.woff2", "100 900"],
  ["Fraunces", "fonts/Fraunces.woff2", "100 900"],
  ["JetBrains Mono", "fonts/JetBrainsMono.woff2", "100 800"],
];
for (const [family, file, weight] of FACES) {
  loadFont({ family, url: staticFile(file), weight, format: "woff2" }).catch(() => undefined);
}

export const sans = '"Inter Tight", system-ui, sans-serif';
export const display = '"Fraunces", Georgia, serif';
export const mono = '"JetBrains Mono", monospace';

export const FPS = 30;
export const W = 1920;
export const H = 1080;

// Tokens do tema escuro de src/index.css (Design System v3 "Clinic OS" + vidro).
export const C = {
  bg: "hsl(0 0% 5%)",
  card: "hsl(0 0% 7%)",
  popover: "hsl(0 0% 8%)",
  fg: "hsl(60 5% 96%)",
  muted: "hsl(0 0% 9%)",
  mutedFg: "hsl(60 3% 58%)",
  secondary: "hsl(0 0% 11%)",
  border: "hsl(0 0% 14%)",
  primary: "hsl(152 38% 62%)",
  primaryFg: "hsl(0 0% 6%)",
  primaryA: (a: number) => `hsl(152 38% 62% / ${a})`,
  red: "hsl(0 84% 60%)",
  redA: (a: number) => `hsl(0 84% 60% / ${a})`,
  blue: "hsl(217 91% 65%)",
  amber: "hsl(38 92% 55%)",
  glassInk: "hsl(150 30% 98%)",
  glassMuted: "hsl(152 26% 92%)",
  glassFill: "linear-gradient(155deg, rgb(255 255 255 / 0.2), rgb(255 255 255 / 0.07) 45%, rgb(255 255 255 / 0.12))",
  glassFillSolid: "linear-gradient(155deg, rgb(16 44 36 / 0.9), rgb(9 30 24 / 0.86))",
  glassFillIn: "rgb(255 255 255 / 0.09)",
  glassEdge: "inset 0 1px 0 rgb(255 255 255 / 0.48), inset 0 0 0 1px rgb(255 255 255 / 0.13), 0 20px 44px -18px rgb(0 0 0 / 0.6)",
  glassEdgeIn: "inset 0 1px 0 rgb(255 255 255 / 0.2), inset 0 0 0 1px rgb(255 255 255 / 0.07)",
  ctaBg: "hsl(0 0% 100%)",
  ctaInk: "hsl(161 62% 13%)",
};

export const EASE = [0.32, 0.72, 0, 1] as const;
