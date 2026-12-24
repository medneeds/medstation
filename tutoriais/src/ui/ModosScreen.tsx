import React from "react";
import { Archive, BedDouble, FileCog, FolderOpen, ListChecks, Play, Sparkles } from "lucide-react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { C, sans } from "../theme";
import { glass } from "./kit";
import { AppHeader } from "./AppHeader";

// Mesmo conteúdo de src/pages/Modos.tsx.
const MODES = [
  { title: "Modo Escuta", text: "Você conversa com o paciente. A consulta vira anamnese estruturada para você revisar.", tone: "azul", img: "medstation-robot-thinking.webp",
    links: [{ label: "Novo atendimento", icon: Play }, { label: "Histórico", icon: FolderOpen }] },
  { title: "Modo Rotineiro", text: "A visita diária da enfermaria ou da UTI, leito por leito, sem refazer tudo todo dia.", tone: "verde", img: "medstation-robot-walking.webp",
    links: [{ label: "Mapa de leitos", icon: BedDouble }, { label: "Arquivo de altas", icon: Archive }] },
  { title: "Modo Operador", text: "Entregue a papelada. Ele converte documentos e organiza exames para você conferir.", tone: "ambar", img: "medstation-robot-tablet.webp",
    links: [{ label: "Central livre", icon: Sparkles }, { label: "Converter documento", icon: FileCog }, { label: "Organizar exames", icon: ListChecks }] },
];

const TONE_BG: Record<string, string> = {
  azul: "azul-dark.webp",
  verde: "verde-dark.webp",
  ambar: "verde-dark.webp",
};

/** Tela "Modos de trabalho". focus 0..1 destaca o cartão do Modo Escuta; press 0..1 o botão Novo atendimento. */
export const ModosScreen: React.FC<{ navHighlight: number; focus: number; press: number; card?: number }> = ({ navHighlight, focus, press, card = 0 }) => (
  <AbsoluteFill style={{ fontFamily: sans, color: C.glassInk }}>
    <Img src={staticFile("verde-dark.webp")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
    <AppHeader variant="hub" active={2} highlight={navHighlight} />
    <div style={{ position: "absolute", left: 72, top: 98, fontSize: 48, fontWeight: 650, letterSpacing: "-0.022em" }}>Modos de trabalho</div>
    {MODES.map((m, i) => {
      const x = 72 + i * 492;
      const dim = i === card ? 1 : 1 - focus * 0.45;
      const n = m.links.length;
      return (
        <div key={m.title} style={{ position: "absolute", left: x, top: 184, width: 472, height: 676, borderRadius: 32, overflow: "hidden", opacity: dim,
          boxShadow: i === card && focus ? `${C.glassEdge}, 0 0 0 ${2 * focus}px ${C.primaryA(0.8)}` : C.glassEdge,
          transform: i === card ? `scale(${1 + focus * 0.012})` : undefined }}>
          <Img src={staticFile(m.tone === "ambar" ? "verde-dark.webp" : TONE_BG[m.tone])}
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", filter: m.tone === "ambar" ? "hue-rotate(-115deg) saturate(1.2)" : undefined }} />
          <Img src={staticFile(m.img)} style={{ position: "absolute", left: 126, top: 24, width: 220, height: 220, objectFit: "contain" }} />
          <div style={{ position: "absolute", left: 28, right: 28, top: 268 }}>
            <div style={{ fontSize: 32, fontWeight: 650, letterSpacing: "-0.022em", lineHeight: 1.05 }}>{m.title}</div>
            <div style={{ marginTop: 12, fontSize: 17.5, lineHeight: 1.55, color: C.glassMuted }}>{m.text}</div>
          </div>
          <div style={{ position: "absolute", left: 28, right: 28, bottom: 28, display: "flex", flexDirection: "column", gap: 8 }}>
            {m.links.map((l, j) => {
              const isCta = j === 0;
              const pr = i === card && j === 0 ? press : 0;
              return (
                <div key={l.label} style={{ height: 48, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, fontSize: 16, fontWeight: 600,
                  transform: `scale(${1 - pr * 0.04})`,
                  ...(isCta ? { background: C.ctaBg, color: C.ctaInk, boxShadow: "0 10px 24px -12px rgb(4 40 28 / 0.7)" } : { ...glass, color: C.glassInk }) }}>
                  <l.icon width={18} height={18} /> {l.label}
                </div>
              );
            })}
            {n === 2 && <div style={{ height: 0 }} />}
          </div>
        </div>
      );
    })}
  </AbsoluteFill>
);

/** Centro do botão "Novo atendimento" do Modo Escuta, em coordenadas da janela. */
export const NOVO_ATENDIMENTO = { x: 308, y: 860 - 28 - 48 - 8 - 24 };
export const NAV_MODOS = { x: 800, y: 12 + 6 + 22 };
