import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { C, EASE, sans } from "../theme";

export const ease = Easing.bezier(...EASE);

/** 0→1 entre dois quadros, com a curva "precise" do app. */
export const prog = (frame: number, start: number, dur = 12) =>
  interpolate(frame, [start, start + dur], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });

export const mix = (a: number, b: number, p: number) => a + (b - a) * p;

/** Aparece subindo levemente. */
export const Appear: React.FC<{ at: number; dur?: number; dy?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ at, dur = 14, dy = 14, children, style }) => {
  const f = useCurrentFrame();
  const p = prog(f, at, dur);
  return <div style={{ opacity: p, transform: `translateY(${(1 - p) * dy}px)`, ...style }}>{children}</div>;
};

/** Monograma MedStation (src/components/LogoMark.tsx), cores do tema escuro. */
export const LogoMark: React.FC<{ size: number; draw?: number }> = ({ size, draw = 1 }) => (
  <svg viewBox="0 0 32 32" width={size} height={size} style={{ display: "block" }}>
    <rect x="0.5" y="0.5" width="31" height="31" rx="3.5" fill={C.card} stroke={C.border} strokeWidth="1" />
    <g stroke={C.mutedFg} strokeWidth="1" fill="none" opacity="0.45" strokeLinecap="square">
      <path d="M3.5 6.5 L3.5 3.5 L6.5 3.5" />
      <path d="M28.5 25.5 L28.5 28.5 L25.5 28.5" />
    </g>
    <path d="M14 22 L20 11 L26 22 Z" fill={C.primaryA(0.22 * draw)} stroke={C.primary} strokeWidth="1.25" strokeDasharray="40" strokeDashoffset={40 * (1 - draw)} />
    <path d="M6 22 L13 8 L20 22 Z" fill={C.card} stroke={C.fg} strokeWidth="1.75" strokeDasharray="44" strokeDashoffset={44 * (1 - draw)} />
  </svg>
);

/** Fundo de luz do app (public/glass/*-dark.webp), com leve deriva. */
export const GlassWall: React.FC<{ tone: "azul" | "verde"; dim?: number }> = ({ tone, dim = 0 }) => {
  const f = useCurrentFrame();
  const s = 1.08 + Math.sin(f / 140) * 0.02;
  return (
    <AbsoluteFill style={{ background: C.bg, overflow: "hidden" }}>
      <Img src={staticFile(`${tone}-dark.webp`)} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${s}) translate(${Math.sin(f / 90) * 12}px, ${Math.cos(f / 110) * 8}px)` }} />
      <AbsoluteFill style={{ background: `rgba(5,8,8,${dim})` }} />
    </AbsoluteFill>
  );
};

export const glass: React.CSSProperties = { background: C.glassFill, boxShadow: C.glassEdge, backdropFilter: "blur(22px) saturate(165%) brightness(0.66)" };

/** Segmentado do app: trilho bg-muted/60 + item ativo bg-card text-primary. */
export const Segmented: React.FC<{ items: { label: string; icon?: React.ReactNode }[]; active: number; size?: "sm" | "md"; style?: React.CSSProperties }> = ({ items, active, size = "md", style }) => (
  <div style={{ display: "inline-flex", gap: 2, padding: 4, borderRadius: 12, background: "hsl(0 0% 9% / 0.6)", border: `1px solid hsl(0 0% 14% / 0.6)`, ...style }}>
    {items.map((it, i) => {
      const on = i === active;
      return (
        <div key={it.label} style={{
          display: "inline-flex", alignItems: "center", gap: 7, height: size === "sm" ? 28 : 32, padding: "0 12px", borderRadius: 9,
          fontSize: 13, fontWeight: 500, whiteSpace: "nowrap", fontFamily: sans,
          color: on ? C.primary : C.mutedFg, background: on ? C.card : "transparent",
          border: on ? `1px solid hsl(0 0% 14% / 0.5)` : "1px solid transparent", boxShadow: on ? "0 1px 2px rgb(0 0 0 / 0.4)" : "none",
        }}>
          {it.icon}{it.label}
        </div>
      );
    })}
  </div>
);

export const Btn: React.FC<{ kind?: "primary" | "outline" | "ghost" | "cta"; children: React.ReactNode; style?: React.CSSProperties; glow?: number }> = ({ kind = "outline", children, style, glow = 0 }) => {
  const base: React.CSSProperties = { display: "inline-flex", alignItems: "center", gap: 8, height: 38, padding: "0 16px", borderRadius: 12, fontSize: 13.5, fontWeight: 500, fontFamily: sans, whiteSpace: "nowrap" };
  const k: Record<string, React.CSSProperties> = {
    primary: { background: `linear-gradient(180deg, ${C.primary}, hsl(152 38% 62% / 0.9))`, color: C.primaryFg, boxShadow: `0 6px 20px -8px ${C.primaryA(0.6)}, 0 0 ${glow * 40}px ${C.primaryA(glow * 0.6)}` },
    outline: { background: "hsl(0 0% 5% / 0.6)", color: C.fg, border: `1px solid ${C.border}` },
    ghost: { background: "transparent", color: C.fg },
    cta: { background: C.ctaBg, color: C.ctaInk, borderRadius: 999, fontWeight: 600 },
  };
  return <div style={{ ...base, ...k[kind], ...style }}>{children}</div>;
};

/** Pílula de estado do fluxo (rodapé do Modo Escuta). */
export const FlowChip: React.FC<{ label: string; state: "done" | "active" | "idle"; icon?: React.ReactNode }> = ({ label, state, icon }) => (
  <span style={{
    display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 10px", borderRadius: 999, fontSize: 12.5, fontFamily: sans, whiteSpace: "nowrap",
    background: state === "done" ? C.primaryA(0.1) : state === "active" ? C.muted : "transparent",
    color: state === "done" ? C.primary : state === "active" ? C.fg : C.mutedFg,
    boxShadow: `inset 0 0 0 1px ${state === "done" ? C.primaryA(0.25) : state === "active" ? C.border : "hsl(0 0% 14% / 0.5)"}`,
  }}>{icon}{label}</span>
);

export const Spinner: React.FC<{ size?: number; color?: string }> = ({ size = 14, color = C.primary }) => {
  const f = useCurrentFrame();
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ transform: `rotate(${f * 14}deg)`, flex: "none" }}>
      <path d="M21 12a9 9 0 1 1-6.219-8.56" fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
};
