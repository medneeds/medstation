import React from "react";
import { MessageCircle } from "lucide-react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { C, sans } from "../theme";
import { glass } from "../ui/kit";
import { AppHeader } from "../ui/AppHeader";
import { ASSISTANTS, GROUPS, INFO, type Slug } from "./data";

/* Geometria (janela 1600×900), igual a src/pages/Assistentes.tsx: grade à esquerda e painel lateral fixo. */
const LEFT = 128;
const COL = 222;
const GRID_TOP = 262;
const ROW = 196;
export const ASIDE = { x: 1056, y: 96, w: 416 };
export const NAV_ASSISTENTES = { x: 674, y: 40 };
export const groupPos = (i: number) => ({ x: LEFT + 6 + [0, 98, 236, 362][i] + [44, 62, 46, 48][i], y: 204 });
export const cellPos = (slug: Slug, group = 0) => {
  const i = GROUPS[group].slugs.indexOf(slug);
  return { x: LEFT + (i % 4) * COL + COL / 2, y: GRID_TOP + Math.floor(i / 4) * ROW + 43 };
};
export const CTA_POS = { x: ASIDE.x + ASIDE.w / 2, y: 720 };

export type CatalogState = {
  navHi: number; // destaque do item Assistentes no menu
  active: number; // item ativo do menu
  reveal: number; // 0..1 conteúdo da página
  group: number;
  focus: Slug;
  asideGlow: number;
  ctaPress: number;
  groupPulse: number;
};

export const CatalogScreen: React.FC<{ s: CatalogState }> = ({ s }) => {
  const list = GROUPS[s.group].slugs;
  const cur = ASSISTANTS[s.focus];
  const info = INFO[s.focus];
  return (
    <AbsoluteFill style={{ fontFamily: sans, color: C.glassInk }}>
      <Img src={staticFile("verde-dark.webp")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
      <AppHeader variant="hub" active={s.active} highlight={s.navHi} highlightIndex={1} />
      <div style={{ opacity: s.reveal, transform: `translateY(${(1 - s.reveal) * 16}px)` }}>
        <div style={{ position: "absolute", left: LEFT, top: 98, fontSize: 48, fontWeight: 650, letterSpacing: "-0.022em" }}>Assistentes</div>
        {/* Filtro por tarefa */}
        <div style={{ position: "absolute", left: LEFT, top: 178, display: "flex", gap: 2, padding: 4, borderRadius: 999, ...glass }}>
          {GROUPS.map((g, i) => (
            <div key={g.label} style={{ height: 44, padding: "0 20px", borderRadius: 999, display: "flex", alignItems: "center", fontSize: 15.2, fontWeight: 600,
              background: i === s.group ? C.ctaBg : "transparent", color: i === s.group ? C.ctaInk : C.glassInk,
              transform: i === s.group ? `scale(${1 + 0.04 * s.groupPulse})` : undefined }}>{g.label}</div>
          ))}
        </div>
        {/* Grade de assistentes */}
        {list.map((slug, i) => {
          const a = ASSISTANTS[slug];
          const on = slug === s.focus;
          const Icon = a.icon;
          return (
            <div key={`${s.group}-${slug}`} style={{ position: "absolute", left: LEFT + (i % 4) * COL, top: GRID_TOP + Math.floor(i / 4) * ROW, width: COL - 8, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
              <div style={{ width: 86, height: 86, borderRadius: 26, display: "grid", placeItems: "center",
                ...(on ? { background: C.ctaBg, color: C.ctaInk, boxShadow: "0 10px 24px -12px rgb(4 40 28 / 0.7)" } : {
                  color: "#fff", background: "linear-gradient(150deg, rgb(255 255 255 / 0.52), rgb(255 255 255 / 0.15) 48%, rgb(255 255 255 / 0.24))",
                  boxShadow: "inset 0 1.5px 0 rgb(255 255 255 / 0.75), inset 0 0 0 1px rgb(255 255 255 / 0.2), 0 8px 18px -8px rgb(6 46 33 / 0.5)" }),
                transform: on ? "translateY(-3px)" : undefined }}>
                <Icon width={40} height={40} strokeWidth={1.7} />
              </div>
              <div style={{ marginTop: 10, fontSize: 18, fontWeight: 700, lineHeight: 1.2 }}>{a.title}</div>
              <div style={{ marginTop: 2, fontSize: 14, lineHeight: 1.35, color: C.glassMuted, maxWidth: 200 }}>{a.description}</div>
            </div>
          );
        })}
        {/* Painel lateral: o que faz e como usar */}
        <div style={{ position: "absolute", left: ASIDE.x, top: ASIDE.y, width: ASIDE.w, padding: 28, borderRadius: 34, ...glass,
          boxShadow: s.asideGlow ? `${C.glassEdge}, 0 0 0 ${2 * s.asideGlow}px ${C.primaryA(0.7)}` : C.glassEdge }}>
          <Img src={staticFile("medstation-robot-thinking.webp")} style={{ display: "block", margin: "-8px auto 0", width: 196, height: 196, objectFit: "contain" }} />
          <div style={{ marginTop: 8, fontSize: 30, fontWeight: 650, letterSpacing: "-0.022em" }}>{cur.title}</div>
          <div style={{ marginTop: 8, fontSize: 15.5, lineHeight: 1.55 }}>{info?.what ?? cur.description}</div>
          {info && (
            <div style={{ marginTop: 18, padding: 16, borderRadius: 24, background: C.glassFillIn, boxShadow: C.glassEdgeIn, display: "flex", flexDirection: "column", gap: 10, fontSize: 15 }}>
              {info.how.slice(0, 4).map((step, i) => (
                <div key={step} style={{ display: "flex", gap: 12, lineHeight: 1.35 }}><span style={{ fontWeight: 700 }}>{i + 1}</span>{step}</div>
              ))}
            </div>
          )}
          <div style={{ marginTop: 18, height: 52, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, fontSize: 16.8, fontWeight: 600,
            background: C.ctaBg, color: C.ctaInk, boxShadow: "0 10px 24px -12px rgb(4 40 28 / 0.7)", transform: `scale(${1 - 0.04 * s.ctaPress})` }}>
            <MessageCircle width={20} height={20} /> Abrir {cur.title}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
