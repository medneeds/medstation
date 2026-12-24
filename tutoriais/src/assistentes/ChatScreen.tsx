import React from "react";
import {
  BookOpen, Check, ChevronDown, ClipboardList, Copy, Expand, FileDown, FileText, FileUp, FolderOpen, History, LayoutPanelLeft,
  Maximize2, Mic, Paperclip, Plus, Send,
} from "lucide-react";
import { AbsoluteFill } from "remotion";
import { useVertical } from "../ui/stage";
import { C, mono, sans } from "../theme";
import { AppHeader } from "../ui/AppHeader";
import { ASSISTANTS, GREETING, type Block, type Slug } from "./data";

/* Geometria (janela 1600×900), seguindo AgentChat.tsx: barra do assistente, mensagens e campo de envio no rodapé. */
/** Janela da conversa: deitada no vídeo horizontal; em pé (layout de celular) no Stories. */
export const geom = (v: boolean) => {
  const w = v ? 820 : 1600, h = v ? 1420 : 900;
  const composerTop = h - 138;
  return { w, h, composerTop, respW: v ? w - 48 : 1180, userMax: v ? 600 : 760,
    send: { x: w - 74, y: h - 48 }, mic: { x: 86, y: h - 48 }, clip: { x: 46, y: h - 48 } };
};

export type ChatState = {
  slug: Slug;
  frame: number;
  empty: number; // 0..1 tela inicial (saudação + sugestões)
  chipPress: number; // índice + pressão da sugestão tocada
  chipIndex: number;
  composer: string; // texto no campo
  caret: boolean;
  attach?: string; // anexo pendente
  micPulse: number;
  sendPress: number;
  sendReady: boolean;
  user?: string; // mensagem enviada
  userIn: number;
  thinking: number;
  blocks?: Block[];
  reveal: number; // 0..1 quanto da resposta já apareceu
  hiKey?: string; // linha em destaque
  hi: number;
  copied: number;
  copyHover: number;
  toolbar?: "clinicus";
};

const sz = { width: 16, height: 16 };

const Glyph: React.FC<{ slug: Slug; size: number; r: number; icon: number }> = ({ slug, size, r, icon }) => {
  const Icon = ASSISTANTS[slug].icon;
  return (
    <div style={{ width: size, height: size, borderRadius: r, display: "grid", placeItems: "center", color: C.primary,
      background: `linear-gradient(160deg, ${C.primaryA(0.28)}, ${C.primaryA(0.08)})`, boxShadow: `inset 0 1px 0 rgb(255 255 255 / 0.25), inset 0 0 0 1px ${C.primaryA(0.3)}, 0 8px 20px -10px ${C.primaryA(0.6)}` }}>
      <Icon width={icon} height={icon} />
    </div>
  );
};

/** Altura aproximada da resposta, para posicionar o botão Copiar. */
const wraps = (t: string, w: number) => Math.max(1, Math.ceil((t.length * 7.3) / (w - 54)));
export const bubbleHeight = (blocks: Block[], w: number) => 40 + 44 + blocks.reduce((h, b) => h + (b.h ? 26 : 0) + b.lines.reduce((n, l) => n + wraps(l.t, w) * 25, 0) + 12, 0);
export const RESP_TOP = 236;
/** Rolagem da conversa: a resposta nunca passa por baixo do campo de envio. */
export const scrollOf = (s: Pick<ChatState, "blocks" | "reveal">, v: boolean) => {
  const G = geom(v);
  return s.blocks ? Math.max(0, RESP_TOP + bubbleHeight(s.blocks, G.respW) * Math.min(1, s.reveal * 1.05) - (G.composerTop - 52 - 16)) : 0;
};
/** Posição do botão Copiar da resposta (já descontada a rolagem). */
export const copyPos = (blocks: Block[], v: boolean) => {
  const G = geom(v);
  const bottom = RESP_TOP + bubbleHeight(blocks, G.respW) - scrollOf({ blocks, reveal: 1 }, v);
  return { x: 24 + G.respW - 8 - 42, y: bottom - 8 - 14 };
};

export const ChatScreen: React.FC<{ s: ChatState }> = ({ s }) => {
  const v = useVertical();
  const G = geom(v);
  const CHAT = G;
  const a = ASSISTANTS[s.slug];
  const g = GREETING[s.slug]!;
  const totalLines = (s.blocks ?? []).reduce((n, b) => n + 1 + b.lines.length, 0);
  let shown = Math.floor(s.reveal * totalLines + 0.0001);
  const pulse = (Math.sin(s.frame / 3) + 1) / 2;
  const respH = s.blocks ? bubbleHeight(s.blocks, G.respW) : 0;
  return (
    <AbsoluteFill style={{ fontFamily: sans, color: C.fg, background: C.bg, width: G.w, height: G.h }}>
      <AppHeader variant="work" active={1} />
      {/* Barra do assistente */}
      <div style={{ position: "absolute", left: 16, right: 16, top: 64, height: 40, display: "flex", alignItems: "center", gap: 10 }}>
        <Glyph slug={s.slug} size={28} r={7} icon={16} />
        <div>
          <div style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.2 }}>{a.title}</div>
          <div style={{ fontSize: 10, color: C.mutedFg, lineHeight: 1.2 }}>{a.description}</div>
        </div>
        <div style={{ marginLeft: 12, height: 32, width: 192, borderRadius: 8, border: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 10px", fontSize: 12, color: C.mutedFg }}>
          Selecionar caso <ChevronDown width={14} height={14} />
        </div>
        <div style={{ marginLeft: "auto", display: "flex", gap: 4, color: C.mutedFg }}>
          {[LayoutPanelLeft, Expand, Plus, History].map((I, i) => <div key={i} style={{ width: 32, height: 32, display: "grid", placeItems: "center" }}><I {...sz} /></div>)}
        </div>
      </div>

      {/* Tela inicial: orbe, saudação e sugestões */}
      {s.empty > 0 && (
        <div style={{ position: "absolute", left: 0, right: 0, top: v ? 330 : 210, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", opacity: s.empty, padding: "0 24px" }}>
          <div style={{ position: "relative", width: 48, height: 48, transform: `translateY(${Math.sin(s.frame / 22) * 3}px)` }}>
            <div style={{ position: "absolute", inset: -8, borderRadius: 999, background: C.primaryA(0.08), filter: "blur(10px)" }} />
            <div style={{ position: "absolute", inset: 0, borderRadius: 999, border: `2px solid ${C.primaryA(0.25 * (1 - ((s.frame % 60) / 60)))}`, transform: `scale(${1 + ((s.frame % 60) / 60) * 0.7})` }} />
            <Glyph slug={s.slug} size={48} r={999} icon={24} />
          </div>
          <div style={{ marginTop: 18, fontSize: 18, fontWeight: 500, letterSpacing: "-0.01em", maxWidth: 576 }}>{g.title}</div>
          <div style={{ marginTop: 6, fontSize: 14, lineHeight: 1.6, color: C.mutedFg, maxWidth: 576 }}>{g.subtitle}</div>
          <div style={{ marginTop: 16, display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center", maxWidth: 640 }}>
            {g.suggestions.map((t, i) => {
              const p = i === s.chipIndex ? s.chipPress : 0;
              return (
                <div key={t} style={{ fontSize: 12, padding: "6px 12px", borderRadius: 999, border: `1px solid ${p ? C.primaryA(0.5 + 0.4 * p) : "hsl(0 0% 14% / 0.6)"}`,
                  background: p ? C.primaryA(0.06 + 0.06 * p) : "hsl(0 0% 5% / 0.6)", color: p ? C.fg : C.mutedFg, transform: `scale(${1 - 0.03 * p})` }}>{t}</div>
              );
            })}
          </div>
        </div>
      )}

      {/* Mensagens (rolam para cima quando a resposta cresce) */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 108, height: CHAT.composerTop - 52 - 108, overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: -108, height: 1400, transform: `translateY(${-scrollOf(s, v)}px)` }}>
      {/* Mensagem enviada */}
      {s.user && (
        <div style={{ position: "absolute", right: 24, top: 128, maxWidth: G.userMax, opacity: s.userIn, transform: `translateY(${(1 - s.userIn) * 10}px)`,
          borderRadius: 16, padding: "12px 16px", background: C.primaryA(0.07), border: `1px solid ${C.primaryA(0.25)}` }}>
          <div style={{ fontSize: 10, letterSpacing: "0.16em", textTransform: "uppercase", color: C.primaryA(0.8), fontWeight: 500, marginBottom: 4 }}>Sua solicitação</div>
          {s.attach && (
            <div style={{ display: "inline-flex", alignItems: "center", gap: 4, borderRadius: 999, padding: "2px 8px", background: C.primaryA(0.1), color: C.primary, fontSize: 11, fontWeight: 500, marginBottom: 6 }}>
              <FileText width={12} height={12} /> {s.attach}
            </div>
          )}
          <div style={{ fontSize: 14, lineHeight: 1.6 }}>{s.user}</div>
        </div>
      )}

      {/* Pensando */}
      {s.thinking > 0 && (
        <div style={{ position: "absolute", left: 24, top: RESP_TOP, opacity: s.thinking, borderRadius: 16, padding: "10px 16px", background: "hsl(0 0% 12% / 0.6)", fontSize: 14, color: C.mutedFg, display: "flex", gap: 2 }}>
          Analisando{[0, 1, 2].map((i) => <span key={i} style={{ opacity: 0.3 + 0.7 * ((Math.sin(s.frame / 3 - i * 0.9) + 1) / 2) }}>.</span>)}
        </div>
      )}

      {/* Resposta estruturada */}
      {s.blocks && s.reveal > 0 && (
        <div style={{ position: "absolute", left: 24, top: RESP_TOP, width: G.respW, height: respH, borderRadius: 16, background: "hsl(0 0% 12% / 0.25)", border: `1px solid hsl(0 0% 14% / 0.5)`, padding: "20px 24px 44px" }}>
          {s.blocks.map((b, bi) => {
            const hShow = shown-- > 0;
            return (
              <div key={bi} style={{ marginBottom: 12 }}>
                {b.h && <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: C.primary, opacity: hShow ? 1 : 0, height: 26, lineHeight: "22px" }}>{b.h}</div>}
                {b.lines.map((l, li) => {
                  const show = shown-- > 0;
                  const isHi = s.hiKey && l.k === s.hiKey ? s.hi : 0;
                  const color = l.tone === "up" ? "hsl(0 72% 72%)" : l.tone === "down" ? "hsl(38 92% 65%)" : l.tone === "warn" ? "hsl(38 92% 65%)" : C.fg;
                  return (
                    <div key={li} style={{ fontSize: 15, lineHeight: "25px", whiteSpace: "pre-wrap", color, opacity: show ? 1 : 0, transform: show ? undefined : "translateY(4px)",
                      marginLeft: -6, paddingLeft: 6, borderRadius: 6, background: isHi ? C.primaryA(0.16 * isHi) : "transparent", boxShadow: isHi ? `inset 3px 0 0 ${C.primaryA(isHi)}` : "none" }}>
                      {l.tone === "warn" ? <span style={{ fontSize: 12.5, padding: "3px 10px", borderRadius: 8, background: "hsl(38 92% 50% / 0.1)", border: "1px solid hsl(38 92% 50% / 0.3)" }}>⚠ {l.t}</span> : l.t}
                    </div>
                  );
                })}
              </div>
            );
          })}
          {s.reveal >= 1 && (
            <div style={{ position: "absolute", right: 8, bottom: 8, display: "flex", gap: 4, fontSize: 12, color: C.mutedFg }}>
              {[{ I: BookOpen, t: "Ler" }, { I: FileUp, t: "Maiúscula" }].map(({ I, t }) => (
                <div key={t} style={{ height: 28, padding: "0 8px", display: "flex", alignItems: "center", gap: 6 }}><I width={12} height={12} />{t}</div>
              ))}
              <div style={{ height: 28, padding: "0 8px", display: "flex", alignItems: "center", gap: 6, borderRadius: 6, background: s.copyHover ? `hsl(0 0% 16% / ${s.copyHover})` : "transparent", color: s.copied ? C.primary : C.mutedFg }}>
                {s.copied ? <><Check width={12} height={12} /> Copiado</> : <><Copy width={12} height={12} /> Copiar</>}
              </div>
            </div>
          )}
        </div>
      )}

      </div>
      </div>

      {/* Rodapé: atalhos do assistente e campo de envio */}
      <div style={{ position: "absolute", left: 0, right: 0, top: CHAT.composerTop - 52, borderTop: `1px solid ${C.border}` }} />
      {s.toolbar === "clinicus" && (
        <div style={{ position: "absolute", left: 18, top: CHAT.composerTop - 42, display: "flex", gap: 6 }}>
          <div style={{ height: 32, padding: "0 12px", borderRadius: 999, display: "flex", alignItems: "center", gap: 4, fontSize: 12, background: C.primaryA(0.2) }}><FileDown {...sz} /> Anamnese</div>
          <div style={{ height: 32, padding: "0 12px", borderRadius: 999, display: "flex", alignItems: "center", gap: 6, fontSize: 12, border: `1px solid ${C.border}` }}>
            <span style={{ color: C.mutedFg }}>Contexto:</span> Emergência <ChevronDown width={14} height={14} color={C.mutedFg} />
          </div>
          <div style={{ height: 32, padding: "0 12px", borderRadius: 999, display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: C.mutedFg }}><ClipboardList {...sz} /> Relatório</div>
        </div>
      )}
      {s.attach && !s.user && (
        <div style={{ position: "absolute", left: 24, top: CHAT.composerTop - 48 - 92, display: "flex", gap: 10, alignItems: "flex-start" }}>
          <div style={{ width: 80 }}>
            <div style={{ width: 80, height: 80, borderRadius: 12, border: `1px solid ${C.border}`, background: "hsl(0 0% 12%)", display: "grid", placeItems: "center", color: C.primary }}>
              <FileText width={30} height={30} />
            </div>
            <div style={{ marginTop: 4, fontSize: 10, color: C.mutedFg, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.attach}</div>
          </div>
        </div>
      )}
      <div style={{ position: "absolute", left: 16, right: 16, top: CHAT.composerTop, height: 116, borderRadius: 16, border: `2px solid ${s.composer ? C.primaryA(0.6) : "hsl(0 0% 14% / 0.4)"}`,
        background: s.composer ? C.bg : "hsl(0 0% 12% / 0.25)" }}>
        <div style={{ position: "absolute", left: 16, right: 48, top: 12, fontSize: 16, lineHeight: 1.6, color: s.composer ? C.fg : C.mutedFg, maxHeight: 52, overflow: "hidden" }}>
          {s.composer || g.placeholder}
          {s.caret && <span style={{ display: "inline-block", width: 2, height: 20, marginLeft: 1, verticalAlign: "-4px", background: C.primary, opacity: s.frame % 30 < 16 ? 1 : 0 }} />}
        </div>
        <div style={{ position: "absolute", right: 10, top: 10, width: 28, height: 28, display: "grid", placeItems: "center", color: C.mutedFg }}><Maximize2 {...sz} /></div>
        <div style={{ position: "absolute", left: 8, right: 8, bottom: 8, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: 4 }}>
            <div style={{ width: 36, height: 36, borderRadius: 999, display: "grid", placeItems: "center", color: C.primary }}><Paperclip width={18} height={18} /></div>
            <div style={{ width: 36, height: 36, borderRadius: 999, display: "grid", placeItems: "center", color: s.micPulse ? "#fff" : C.primary,
              background: s.micPulse ? `hsl(0 72% 55% / ${0.6 + 0.4 * pulse * s.micPulse})` : "transparent", boxShadow: s.micPulse ? `0 0 0 ${6 * pulse * s.micPulse}px hsl(0 72% 55% / 0.2)` : "none" }}>
              <Mic width={18} height={18} />
            </div>
            {s.micPulse > 0 && <div style={{ alignSelf: "center", fontFamily: mono, fontSize: 12, color: "hsl(0 72% 70%)", opacity: s.micPulse }}>Ouvindo…</div>}
          </div>
          <div style={{ height: 36, padding: "0 20px", borderRadius: 12, display: "flex", alignItems: "center", gap: 6, fontSize: 14, fontWeight: 600,
            background: C.primary, color: C.primaryFg, opacity: s.sendReady ? 1 : 0.5, transform: `scale(${1 - 0.05 * s.sendPress})` }}>
            <Send width={14} height={14} /> Enviar
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
