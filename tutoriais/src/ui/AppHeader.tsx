import React from "react";
import { Bell, FolderOpen, Home, Layers, Library, Menu, Moon, Search, Sparkles, Stethoscope } from "lucide-react";
import { C, sans } from "../theme";
import { glass, LogoMark } from "./kit";

const AREAS = [
  { label: "Início", icon: Home },
  { label: "Assistentes", icon: Stethoscope },
  { label: "Modos", icon: Layers },
  { label: "Prompteca", icon: Library },
  { label: "Studio", icon: Sparkles },
];

const Circle: React.FC<{ g: boolean; children: React.ReactNode }> = ({ g, children }) => (
  <div style={{ width: 44, height: 44, borderRadius: 999, display: "grid", placeItems: "center", color: g ? C.glassInk : C.mutedFg, ...(g ? glass : { border: `1px solid ${C.border}` }) }}>{children}</div>
);

/**
 * Cabeçalho do app (DashboardLayout + TopNav).
 * hub: telas de entrada sobre o fundo de luz (menu de vidro com rótulos).
 * work: telas de trabalho, fundo liso, menu só com ícones e o nome da tela.
 */
export const AppHeader: React.FC<{ variant: "hub" | "work"; active: number; crumb?: string; highlight?: number; highlightIndex?: number }> = ({ variant, active, crumb, highlight = 0, highlightIndex = 2 }) => {
  const g = variant === "hub";
  const ic = { width: 18, height: 18 };
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: g ? 12 : 0, height: 56, display: "flex", alignItems: "center", padding: g ? "0 32px" : "0 20px", gap: 10, fontFamily: sans,
      borderBottom: g ? "none" : `1px solid ${C.border}`, background: g ? "transparent" : "hsl(0 0% 5% / 0.85)", zIndex: 5 }}>
      <Circle g={g}><Menu {...ic} /></Circle>
      {g ? (
        <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 19, fontWeight: 700, color: C.glassInk, letterSpacing: "-0.02em" }}>
          <LogoMark size={36} /> MedStation
        </div>
      ) : (
        <>
          <div style={{ display: "flex", gap: 2, padding: 4, borderRadius: 999, border: `1px solid ${C.border}`, background: C.card }}>
            {AREAS.map((a, i) => (
              <div key={a.label} style={{ width: 36, height: 36, borderRadius: 999, display: "grid", placeItems: "center", background: i === active ? C.ctaBg : "transparent", color: i === active ? C.ctaInk : C.mutedFg }}>
                <a.icon width={17} height={17} />
              </div>
            ))}
          </div>
          <span style={{ fontSize: 16, fontWeight: 600, color: C.fg, letterSpacing: "-0.01em", marginLeft: 4 }}>{crumb}</span>
        </>
      )}
      {g && (
        <div style={{ position: "absolute", left: 497, top: 6, display: "flex", gap: 2, padding: 4, borderRadius: 999, ...glass }}>
          {AREAS.map((a, i) => {
            const on = i === active;
            const hi = i === highlightIndex ? highlight : 0;
            return (
              <div key={a.label} style={{ width: 118, height: 36, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, fontSize: 14, fontWeight: 600,
                background: on ? C.ctaBg : hi ? `rgb(255 255 255 / ${0.12 * hi})` : "transparent", color: on ? C.ctaInk : C.glassInk }}>
                <a.icon width={17} height={17} /> {a.label}
              </div>
            );
          })}
        </div>
      )}
      <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
        {g && <Circle g={g}><FolderOpen {...ic} /></Circle>}
        <Circle g={g}><Search {...ic} /></Circle>
        <Circle g={g}><Sparkles {...ic} /></Circle>
        <Circle g={g}><Moon {...ic} /></Circle>
        <Circle g={g}><Bell {...ic} /></Circle>
        <div style={{ width: 44, height: 44, borderRadius: 999, display: "grid", placeItems: "center", fontSize: 14, fontWeight: 600, color: C.ctaInk, background: "hsl(152 38% 70%)" }}>AB</div>
      </div>
    </div>
  );
};
