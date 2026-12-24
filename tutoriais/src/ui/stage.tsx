import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

/** true no formato Stories (1080×1920). */
export const useVertical = () => { const { width, height } = useVideoConfig(); return height > width; };
import { C, mono, sans } from "../theme";
import { ease, prog } from "./kit";

export type Shot = { at: number; x: number; y: number; s: number; dur?: number };

/** Câmera: em cada "at" vai para o ponto (x, y) da janela com zoom s, suave. */
export const cameraAt = (frame: number, shots: Shot[]) => {
  let cur = { x: shots[0].x, y: shots[0].y, s: shots[0].s };
  for (let i = 1; i < shots.length; i++) {
    const sh = shots[i];
    const p = interpolate(frame, [sh.at, sh.at + (sh.dur ?? 22)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
    cur = { x: cur.x + (sh.x - cur.x) * p, y: cur.y + (sh.y - cur.y) * p, s: cur.s + (sh.s - cur.s) * p };
  }
  return cur;
};

/** Janela do app (1600×900) flutuando no vídeo, enquadrada pela câmera. */
export const Stage: React.FC<{ shots: Shot[]; children: React.ReactNode; cursor?: (zoom: number) => React.ReactNode; enter?: number; size?: [number, number] }> = ({ shots, children, cursor, enter = 0, size = [1600, 900] }) => {
  const f = useCurrentFrame();
  const { width: VW, height: VH } = useVideoConfig();
  const cam = cameraAt(f, shots);
  const [WW, WH] = size;
  const pe = prog(f, enter, 18);
  const base = 0.94 + 0.06 * pe;
  const s = cam.s * base;
  const tx = VW / 2 - cam.x * s;
  const ty = VH / 2 - cam.y * s;
  return (
    <AbsoluteFill style={{ opacity: pe }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: WW, height: WH, transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${s})` }}>
        <div style={{ position: "absolute", inset: 0, borderRadius: 22, overflow: "hidden", background: C.bg, boxShadow: "0 0 0 1px rgb(255 255 255 / 0.1), 0 50px 120px -30px rgb(0 0 0 / 0.85)" }}>
          {children}
        </div>
        {cursor && <div style={{ position: "absolute", inset: 0 }}>{cursor(s)}</div>}
      </div>
    </AbsoluteFill>
  );
};

export type CursorKey = { at: number; x: number; y: number; click?: boolean };

/** Cursor com clique (anel que se expande). Tamanho fixo na tela, mesmo com zoom. */
export const Cursor: React.FC<{ keys: CursorKey[]; zoom: number; show?: [number, number] }> = ({ keys, zoom, show = [0, 99999] }) => {
  const f = useCurrentFrame();
  let x = keys[0].x, y = keys[0].y;
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    const p = interpolate(f, [k.at - 16, k.at], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
    x = x + (k.x - x) * p; y = y + (k.y - y) * p;
  }
  const click = keys.filter((k) => k.click).map((k) => f - k.at).find((d) => d >= 0 && d < 16);
  const press = click !== undefined ? 1 - Math.sin((click / 16) * Math.PI) * 0.18 : 1;
  const vis = interpolate(f, [show[0], show[0] + 8, show[1] - 8, show[1]], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const k = 1 / zoom;
  return (
    <div style={{ position: "absolute", left: x, top: y, opacity: vis, transform: `scale(${k})`, transformOrigin: "0 0", pointerEvents: "none" }}>
      {click !== undefined && (
        <div style={{ position: "absolute", left: -26, top: -26, width: 52, height: 52, borderRadius: 999, border: `2px solid ${C.primary}`,
          opacity: 1 - click / 16, transform: `scale(${0.4 + click / 10})` }} />
      )}
      <svg width="30" height="34" viewBox="0 0 24 28" style={{ transform: `scale(${press})`, transformOrigin: "2px 2px", filter: "drop-shadow(0 4px 8px rgb(0 0 0 / 0.55))" }}>
        <path d="M2 2 L2 22 L7.5 17 L11 25.5 L14.5 24 L11 15.8 L18.5 15.8 Z" fill="#fff" stroke="#0d0d0d" strokeWidth="1.4" strokeLinejoin="round" />
      </svg>
    </div>
  );
};

/** Etiqueta do passo, no canto superior esquerdo do vídeo. */
export const StepTag: React.FC<{ n: string; title: string; at: number; until: number }> = ({ n, title, at, until }) => {
  const f = useCurrentFrame();
  const v = useVertical();
  const p = prog(f, at, 14) * (1 - prog(f, until - 10, 10));
  if (p <= 0) return null;
  return (
    <div style={{ position: "absolute", left: v ? 60 : 56, top: v ? 250 : 44, display: "flex", alignItems: "center", gap: 14, opacity: p, transform: `translateX(${(1 - p) * -20}px)`,
      padding: "8px 22px 8px 8px", borderRadius: 999, background: "rgb(6 10 9 / 0.78)", boxShadow: "inset 0 0 0 1px rgb(255 255 255 / 0.12), 0 12px 30px -12px rgb(0 0 0 / 0.7)", zIndex: 20 }}>
      <div style={{ fontFamily: mono, fontSize: 18, letterSpacing: "0.12em", color: C.ctaInk, background: "#fff", borderRadius: 999, padding: "8px 14px" }}>{n}</div>
      <div style={{ fontFamily: sans, fontSize: 28, fontWeight: 650, color: C.glassInk, letterSpacing: "-0.02em" }}>{title}</div>
    </div>
  );
};

export type Word = { text: string; start: number; end: number };

/** Legenda da narração: frase atual, palavra falada em destaque. */
export const Subtitles: React.FC<{ words: Word[]; offset: number; fps: number }> = ({ words, offset, fps }) => {
  const f = useCurrentFrame();
  const v = useVertical();
  const t = f / fps - offset;
  // frases separadas por pontuação final
  const sentences: Word[][] = [];
  let cur: Word[] = [];
  for (const w of words) {
    cur.push(w);
    if (/[.?!]$/.test(w.text) || /\.\.\.$/.test(w.text) && cur.length > 6) { sentences.push(cur); cur = []; }
  }
  if (cur.length) sentences.push(cur);
  const s = sentences.find((ss, i) => t >= ss[0].start - 0.15 && t <= (sentences[i + 1]?.[0].start ?? ss[ss.length - 1].end + 0.6) - 0.15);
  if (!s) return null;
  const startF = (s[0].start - 0.15 + offset) * fps;
  const p = prog(f, startF, 6);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: v ? 400 : 44, display: "flex", justifyContent: "center", opacity: p }}>
      <div style={{ maxWidth: v ? 940 : 1400, padding: v ? "16px 28px" : "12px 24px", borderRadius: 16, background: "rgb(6 10 9 / 0.72)", boxShadow: "inset 0 0 0 1px rgb(255 255 255 / 0.1)",
        fontFamily: sans, fontSize: v ? 46 : 34, fontWeight: 500, letterSpacing: "-0.01em", lineHeight: 1.3, textAlign: "center" }}>
        {s.map((w, i) => {
          const said = t >= w.start;
          return <span key={i} style={{ color: said ? "#fff" : "rgb(255 255 255 / 0.45)" }}>{w.text.replace(/\.\.\.$/, "…")}{i < s.length - 1 ? " " : ""}</span>;
        })}
      </div>
    </div>
  );
};
