import React from "react";
import {
  BookOpen, Check, ChevronDown, Copy, Expand, FileText, FileUp, History, LayoutPanelLeft, Lightbulb, Maximize2, Mic, Minimize2, Paperclip, Plus, Send,
  X, type LucideIcon,
} from "lucide-react";
import { AbsoluteFill } from "remotion";
import { C, mono, sans } from "../theme";
import { AppHeader } from "../ui/AppHeader";

/* Tela completa do chat de um assistente (src/components/AgentChat.tsx) com a barra "Ajustes de saída",
   menus de seleção abertos, painel de sugestões, comprimir e o Interpretador do Examinus. */

export type Line = { t: string; k?: string; tone?: "up" | "down" | "warn" | "muted" };
export type Block = { h?: string; k?: string; lines: Line[] };
export type Tone = "primary" | "violet" | "cyan" | "amber" | "blue" | "green";
export type Ctl = { id: string; kind: "toggle" | "select" | "output"; label: string; value?: string; icon?: LucideIcon; on?: boolean; tone?: Tone; divider?: boolean };

export type ProState = {
  frame: number;
  title: string; description: string; icon: LucideIcon;
  controls: Ctl[];
  glow?: Record<string, number>; press?: Record<string, number>;
  menu?: { anchor: string; items: string[]; hi: number; selected: number; p: number };
  empty?: { title: string; subtitle: string; p: number };
  user?: { text: string; attach?: string; p: number };
  thinking?: number;
  resp?: { blocks: Block[]; reveal: number; hi?: Record<string, number>; copied?: number; copyHover?: number; p?: number };
  composer: { text: string; caret?: boolean; mic?: number; sendPress?: number; placeholder: string; attach?: string };
  bulb?: { press?: number; glow?: number };
  compress?: { press?: number; glow?: number; open?: number; hi?: number };
  modality?: { active: 0 | 1; hint: string; glow?: number };
  thumbs?: { kind: "rx" | "ecg"; name: string; p: number }[];
  sheet?: { title: string; blocks: Block[]; p: number; hi?: Record<string, number>; footer?: string };
};

export const TONES: Record<Tone, string> = {
  primary: "152 38% 62%", violet: "262 83% 72%", cyan: "189 85% 60%", amber: "38 92% 60%", blue: "217 91% 68%", green: "142 70% 58%",
};

export const pgeom = (v: boolean) => {
  const w = v ? 820 : 1600, h = 900;
  const composerTop = h - 138;
  return { w, h, composerTop, respW: v ? w - 48 : 1180, userMax: v ? 640 : 760 };
};

const CH = 6.7; // largura média de caractere a 12 px
const ctlWidth = (c: Ctl) => {
  if (c.kind === "select") return 24 + ((c.label + ": " + (c.value ?? "")).length * CH) + 22;
  return 24 + (c.icon ? 20 : 0) + c.label.length * CH;
};

/** Posições dos controles da barra (com quebra de linha no Stories). */
export const layoutControls = (controls: Ctl[], v: boolean) => {
  const G = pgeom(v);
  const maxX = G.w - 18;
  const rows: { c: Ctl; x: number; w: number; row: number }[] = [];
  let x = 18, row = 0;
  for (const c of controls) {
    const w = ctlWidth(c);
    if (c.divider) x += 12;
    if (x + w > maxX && x > 18) { row++; x = 18; }
    rows.push({ c, x, w, row });
    x += w + 6;
  }
  const nRows = rows.length ? rows[rows.length - 1].row + 1 : 1;
  const top0 = G.composerTop - 44 - (nRows - 1) * 40;
  const pos: Record<string, { x: number; y: number; w: number; cx: number; cy: number }> = {};
  rows.forEach((r) => { const y = top0 + r.row * 40; pos[r.c.id] = { x: r.x, y, w: r.w, cx: r.x + r.w / 2, cy: y + 16 }; });
  return { rows, pos, top: top0 - 8 };
};

/** Item i de um menu aberto sobre o controle "anchor". */
export const menuItemPos = (s: Pick<ProState, "controls">, anchor: string, n: number, i: number, v: boolean) => {
  const L = layoutControls(s.controls, v);
  const a = L.pos[anchor];
  const G = pgeom(v);
  const h = n * 30 + 8, w = 340;
  const left = Math.min(a.x, G.w - w - 12);
  const top = a.y - 8 - h;
  return { x: left + 16 + 90, y: top + 4 + i * 30 + 15, box: { left, top, w, h } };
};

export const composerIcons = (v: boolean, s?: Pick<ProState, "bulb" | "compress">) => {
  const G = pgeom(v);
  const y = G.composerTop + 116 - 8 - 18;
  const xs = [16 + 8 + 18, 16 + 8 + 18 + 40];
  let n = 2;
  const bulb = s?.bulb ? 16 + 8 + 18 + 40 * n++ : -1;
  const comp = s?.compress ? 16 + 8 + 18 + 40 * n++ : -1;
  return { clip: { x: xs[0], y }, mic: { x: xs[1], y }, bulb: { x: bulb, y }, compress: { x: comp, y }, send: { x: G.w - 16 - 8 - 46, y } };
};

const wraps = (t: string, w: number, ch = 7.3) => Math.max(1, Math.ceil((t.length * ch) / (w - 54)));
export const blocksHeight = (blocks: Block[], w: number) => 40 + 44 + blocks.reduce((h, b) => h + (b.h ? 26 : 0) + b.lines.reduce((n, l) => n + wraps(l.t, w) * 25, 0) + 12, 0);
const userHeight = (t: string, w: number) => 30 + 24 + wraps(t, w, 7.1) * 22;

/** Topo/rolagem das mensagens e posição do botão Copiar. */
export const msgLayout = (s: Pick<ProState, "user" | "resp" | "controls" | "modality" | "thumbs">, v: boolean) => {
  const G = pgeom(v);
  const L = layoutControls(s.controls, v);
  let bottom = L.top - (s.modality ? 36 : 0) - (s.thumbs?.length ? 104 : 0);
  const userTop = 128;
  const uh = s.user ? userHeight(s.user.text, G.userMax) + (s.user.attach ? 26 : 0) : 0;
  const respTop = s.user ? userTop + uh + 20 : 128;
  const rh = s.resp ? blocksHeight(s.resp.blocks, G.respW) : 0;
  const visible = s.resp ? Math.min(1, s.resp.reveal * 1.05) : 0;
  const scroll = Math.max(0, respTop + rh * visible - (bottom - 12));
  const copy = { x: 24 + G.respW - 8 - 42, y: respTop + rh - 22 - scroll };
  return { bottom, userTop, respTop, rh, scroll, copy };
};

const Glyph: React.FC<{ icon: LucideIcon; size: number; r: number; is: number }> = ({ icon: Icon, size, r, is }) => (
  <div style={{ width: size, height: size, borderRadius: r, display: "grid", placeItems: "center", color: C.primary, flex: "none",
    background: `linear-gradient(160deg, ${C.primaryA(0.28)}, ${C.primaryA(0.08)})`, boxShadow: `inset 0 1px 0 rgb(255 255 255 / 0.25), inset 0 0 0 1px ${C.primaryA(0.3)}, 0 8px 20px -10px ${C.primaryA(0.6)}` }}>
    <Icon width={is} height={is} />
  </div>
);

/** Radiografia de tórax desenhada (ilustrativa) e traçado de ECG, para as miniaturas. */
export const RxThumb: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 80 80" style={{ display: "block", borderRadius: 12 }}>
    <rect width="80" height="80" fill="#050505" />
    <ellipse cx="27" cy="42" rx="15" ry="26" fill="#2a2a2a" />
    <ellipse cx="53" cy="42" rx="15" ry="26" fill="#2a2a2a" />
    <ellipse cx="55" cy="56" rx="10" ry="10" fill="#5a5a5a" opacity="0.7" />
    <path d="M40 10 L40 74" stroke="#9a9a9a" strokeWidth="5" />
    <ellipse cx="44" cy="56" rx="12" ry="11" fill="#8a8a8a" opacity="0.75" />
    {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M14 ${22 + i * 8} Q27 ${16 + i * 8} 39 ${24 + i * 8} M41 ${24 + i * 8} Q53 ${16 + i * 8} 66 ${22 + i * 8}`} stroke="#bbb" strokeWidth="1.2" fill="none" opacity="0.55" />)}
  </svg>
);

export const ProChat: React.FC<{ s: ProState; v: boolean }> = ({ s, v }) => {
  const G = pgeom(v);
  const L = layoutControls(s.controls, v);
  const M = msgLayout(s, v);
  const I = composerIcons(v, s);
  const totalLines = (s.resp?.blocks ?? []).reduce((n, b) => n + 1 + b.lines.length, 0);
  let shown = Math.floor((s.resp?.reveal ?? 0) * totalLines + 0.0001);
  const pulse = (Math.sin(s.frame / 3) + 1) / 2;
  const sz = { width: 16, height: 16 };
  return (
    <AbsoluteFill style={{ fontFamily: sans, color: C.fg, background: C.bg }}>
      <AppHeader variant="work" active={1} />
      <div style={{ position: "absolute", left: 16, right: 16, top: 64, height: 40, display: "flex", alignItems: "center", gap: 10 }}>
        <Glyph icon={s.icon} size={28} r={7} is={16} />
        <div>
          <div style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.2 }}>{s.title}</div>
          <div style={{ fontSize: 10, color: C.mutedFg, lineHeight: 1.2 }}>{s.description}</div>
        </div>
        <div style={{ marginLeft: 12, height: 32, width: 192, borderRadius: 8, border: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 10px", fontSize: 12, color: C.mutedFg }}>
          Selecionar caso <ChevronDown width={14} height={14} />
        </div>
        <div style={{ marginLeft: "auto", display: "flex", gap: 4, color: C.mutedFg }}>
          {[LayoutPanelLeft, Expand, Plus, History].map((Ic, i) => <div key={i} style={{ width: 32, height: 32, display: "grid", placeItems: "center" }}><Ic {...sz} /></div>)}
        </div>
      </div>

      {s.empty && s.empty.p > 0 && (
        <div style={{ position: "absolute", left: 0, right: 0, top: v ? 170 : 200, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", opacity: s.empty.p, padding: "0 24px" }}>
          <div style={{ position: "relative", width: 48, height: 48, transform: `translateY(${Math.sin(s.frame / 22) * 3}px)` }}>
            <div style={{ position: "absolute", inset: -8, borderRadius: 999, background: C.primaryA(0.08), filter: "blur(10px)" }} />
            <div style={{ position: "absolute", inset: 0, borderRadius: 999, border: `2px solid ${C.primaryA(0.25 * (1 - ((s.frame % 60) / 60)))}`, transform: `scale(${1 + ((s.frame % 60) / 60) * 0.7})` }} />
            <Glyph icon={s.icon} size={48} r={999} is={24} />
          </div>
          <div style={{ marginTop: 18, fontSize: 18, fontWeight: 500, letterSpacing: "-0.01em", maxWidth: 576 }}>{s.empty.title}</div>
          <div style={{ marginTop: 6, fontSize: 14, lineHeight: 1.6, color: C.mutedFg, maxWidth: 576 }}>{s.empty.subtitle}</div>
        </div>
      )}

      {/* Mensagens */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 108, height: Math.max(0, M.bottom - 108), overflow: "hidden" }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: -108, height: 3000, transform: `translateY(${-M.scroll}px)` }}>
          {s.user && s.user.p > 0 && (
            <div style={{ position: "absolute", right: 24, top: M.userTop, maxWidth: G.userMax, opacity: s.user.p, transform: `translateY(${(1 - s.user.p) * 10}px)`,
              borderRadius: 16, padding: "12px 16px", background: C.primaryA(0.07), border: `1px solid ${C.primaryA(0.25)}` }}>
              <div style={{ fontSize: 10, letterSpacing: "0.16em", textTransform: "uppercase", color: C.primaryA(0.8), fontWeight: 500, marginBottom: 4 }}>Sua solicitação</div>
              {s.user.attach && (
                <div style={{ display: "inline-flex", alignItems: "center", gap: 4, borderRadius: 999, padding: "2px 8px", background: C.primaryA(0.1), color: C.primary, fontSize: 11, fontWeight: 500, marginBottom: 6 }}>
                  <FileText width={12} height={12} /> {s.user.attach}
                </div>
              )}
              <div style={{ fontSize: 14, lineHeight: 1.6 }}>{s.user.text}</div>
            </div>
          )}
          {!!s.thinking && (
            <div style={{ position: "absolute", left: 24, top: M.respTop, opacity: s.thinking, borderRadius: 16, padding: "10px 16px", background: "hsl(0 0% 12% / 0.6)", fontSize: 14, color: C.mutedFg, display: "flex", gap: 2 }}>
              Analisando{[0, 1, 2].map((i) => <span key={i} style={{ opacity: 0.3 + 0.7 * ((Math.sin(s.frame / 3 - i * 0.9) + 1) / 2) }}>.</span>)}
            </div>
          )}
          {s.resp && s.resp.reveal > 0 && (
            <div style={{ position: "absolute", left: 24, top: M.respTop, width: G.respW, height: M.rh, boxSizing: "border-box", borderRadius: 16, background: "hsl(0 0% 12% / 0.25)", border: `1px solid hsl(0 0% 14% / 0.5)`, padding: "20px 24px 44px", opacity: s.resp.p ?? 1 }}>
              {s.resp.blocks.map((b, bi) => {
                const hShow = shown-- > 0;
                const hh = (b.k && s.resp!.hi?.[b.k]) || 0;
                return (
                  <div key={bi} style={{ marginBottom: 12, borderRadius: 8, margin: "0 -8px 12px", padding: "0 8px", background: hh ? C.primaryA(0.1 * hh) : "transparent", boxShadow: hh ? `inset 3px 0 0 ${C.primaryA(hh)}` : "none" }}>
                    {b.h && <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: C.primary, opacity: hShow ? 1 : 0, height: 26, lineHeight: "26px" }}>{b.h}</div>}
                    {b.lines.map((l, li) => {
                      const show = shown-- > 0;
                      const isHi = (l.k && s.resp!.hi?.[l.k]) || 0;
                      const color = l.tone === "up" ? "hsl(0 72% 72%)" : l.tone === "down" ? "hsl(38 92% 65%)" : l.tone === "muted" ? C.mutedFg : C.fg;
                      return (
                        <div key={li} style={{ fontSize: 15, lineHeight: "25px", whiteSpace: "pre-wrap", color, opacity: show ? 1 : 0, transform: show ? undefined : "translateY(4px)",
                          marginLeft: -6, paddingLeft: 6, borderRadius: 6, background: isHi ? C.primaryA(0.16 * isHi) : "transparent", boxShadow: isHi ? `inset 3px 0 0 ${C.primaryA(isHi)}` : "none" }}>
                          {l.tone === "warn" ? <span style={{ fontSize: 12.5, padding: "3px 10px", borderRadius: 8, background: "hsl(38 92% 50% / 0.1)", border: "1px solid hsl(38 92% 50% / 0.3)", color: "hsl(38 92% 65%)" }}>{l.t}</span> : l.t}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
              {s.resp.reveal >= 1 && (
                <div style={{ position: "absolute", right: 8, bottom: 8, display: "flex", gap: 4, fontSize: 12, color: C.mutedFg }}>
                  {[{ Ic: BookOpen, t: "Ler" }, { Ic: FileUp, t: "Maiúscula" }].map(({ Ic, t }) => (
                    <div key={t} style={{ height: 28, padding: "0 8px", display: "flex", alignItems: "center", gap: 6 }}><Ic width={12} height={12} />{t}</div>
                  ))}
                  <div style={{ height: 28, padding: "0 8px", display: "flex", alignItems: "center", gap: 6, borderRadius: 6, background: `hsl(0 0% 16% / ${0.6 + 0.4 * (s.resp.copyHover ?? 0)})`, color: s.resp.copied ? C.primary : C.fg }}>
                    {s.resp.copied ? <><Check width={12} height={12} /> Copiado</> : <><Copy width={12} height={12} /> Copiar</>}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Interpretador: miniaturas pendentes e modalidade */}
      {s.thumbs && s.thumbs.length > 0 && (
        <div style={{ position: "absolute", left: 18, top: L.top - (s.modality ? 36 : 0) - 100, display: "flex", gap: 10, alignItems: "flex-start" }}>
          {s.thumbs.map((t) => (
            <div key={t.name} style={{ width: 80, opacity: t.p, transform: `scale(${0.85 + 0.15 * t.p})`, position: "relative" }}>
              <div style={{ width: 80, height: 80, borderRadius: 12, overflow: "hidden", border: `1px solid ${C.border}` }}><RxThumb size={80} /></div>
              <div style={{ position: "absolute", right: -6, top: -6, width: 20, height: 20, borderRadius: 99, background: C.bg, border: `1px solid ${C.border}`, display: "grid", placeItems: "center", color: C.mutedFg }}><X width={12} height={12} /></div>
              <div style={{ marginTop: 4, fontSize: 10, color: C.mutedFg, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t.name}</div>
            </div>
          ))}
          <div style={{ alignSelf: "center", fontSize: 11, color: C.mutedFg, marginLeft: 4 }}>{s.thumbs.filter((t) => t.p > 0.5).length}/4 · {(0.9 * s.thumbs.filter((t) => t.p > 0.5).length).toFixed(1).replace(".", ",")} MB</div>
        </div>
      )}
      {s.modality && (
        <div style={{ position: "absolute", left: 18, right: 18, top: L.top - 32, display: "flex", alignItems: "center", gap: 8, flexWrap: "nowrap" }}>
          <span style={{ fontSize: 11, fontWeight: 500, color: C.mutedFg }}>Modalidade:</span>
          <div style={{ display: "inline-flex", padding: 2, borderRadius: 999, border: "1px solid hsl(0 0% 14% / 0.7)", background: "hsl(0 0% 9% / 0.4)", boxShadow: s.modality.glow ? `0 0 0 ${2 * s.modality.glow}px hsl(${TONES.cyan} / 0.6)` : undefined }}>
            {["Radiografia", "ECG"].map((m, i) => (
              <span key={m} style={{ padding: "4px 10px", borderRadius: 999, fontSize: 11, fontWeight: 500, background: s.modality!.active === i ? `hsl(${TONES.cyan} / 0.2)` : "transparent", color: s.modality!.active === i ? `hsl(${TONES.cyan})` : C.mutedFg }}>{m}</span>
            ))}
          </div>
          <span style={{ fontSize: 11, color: C.mutedFg, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.modality.hint}</span>
        </div>
      )}

      {/* Barra de ajustes de saída */}
      <div style={{ position: "absolute", left: 0, right: 0, top: L.top - (s.modality ? 36 : 0) - (s.thumbs?.length ? 104 : 0) - 4, borderTop: `1px solid ${C.border}` }} />
      {L.rows.map(({ c, x, w }) => {
        const p = L.pos[c.id];
        const gl = s.glow?.[c.id] ?? 0, pr = s.press?.[c.id] ?? 0;
        const tone = TONES[c.tone ?? "primary"];
        const Ic = c.icon;
        return (
          <React.Fragment key={c.id}>
            {c.divider && <div style={{ position: "absolute", left: x - 9, top: p.y + 4, width: 1, height: 24, background: "hsl(0 0% 14% / 0.7)" }} />}
            <div style={{
              position: "absolute", left: x, top: p.y, width: w, height: 32, boxSizing: "border-box", borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", gap: 5,
              fontSize: 12, whiteSpace: "nowrap", transform: `scale(${1 - pr * 0.06})`,
              ...(c.kind === "select" ? { border: `1px solid ${C.border}`, background: C.bg }
                : c.on ? { background: `hsl(${tone} / 0.2)`, color: c.kind === "output" ? `hsl(${tone})` : C.fg, border: c.kind === "output" ? `1px solid hsl(${tone} / 0.4)` : "1px solid transparent" }
                  : { color: C.mutedFg, border: c.kind === "output" ? "1px solid hsl(0 0% 14% / 0.7)" : "1px solid transparent" }),
              boxShadow: gl ? `0 0 0 ${2 * gl}px hsl(${tone} / ${0.75 * gl}), 0 0 ${18 * gl}px hsl(${tone} / ${0.35 * gl})` : undefined,
            }}>
              {c.kind === "select" ? (<><span style={{ color: C.mutedFg }}>{c.label}:</span><span>{c.value}</span><ChevronDown width={14} height={14} color={C.mutedFg} /></>)
                : (<>{Ic && <Ic width={c.kind === "output" ? 14 : 16} height={c.kind === "output" ? 14 : 16} />}<span>{c.label}</span></>)}
            </div>
          </React.Fragment>
        );
      })}

      {/* Composer */}
      {s.composer.attach && (
        <div style={{ position: "absolute", left: 24, top: L.top - 100, width: 80 }}>
          <div style={{ width: 80, height: 80, borderRadius: 12, border: `1px solid ${C.border}`, background: "hsl(0 0% 12%)", display: "grid", placeItems: "center", color: C.primary }}><FileText width={30} height={30} /></div>
          <div style={{ marginTop: 4, fontSize: 10, color: C.mutedFg, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.composer.attach}</div>
        </div>
      )}
      <div style={{ position: "absolute", left: 16, right: 16, top: G.composerTop, height: 116, borderRadius: 16, border: `2px solid ${s.composer.text ? C.primaryA(0.6) : "hsl(0 0% 14% / 0.4)"}`, background: s.composer.text ? C.bg : "hsl(0 0% 12% / 0.25)" }}>
        <div style={{ position: "absolute", left: 16, right: 48, top: 12, fontSize: 16, lineHeight: 1.6, color: s.composer.text ? C.fg : C.mutedFg, maxHeight: 52, overflow: "hidden" }}>
          {s.composer.text || s.composer.placeholder}
          {s.composer.caret && <span style={{ display: "inline-block", width: 2, height: 20, marginLeft: 1, verticalAlign: "-4px", background: C.primary, opacity: s.frame % 30 < 16 ? 1 : 0 }} />}
        </div>
        <div style={{ position: "absolute", right: 10, top: 10, width: 28, height: 28, display: "grid", placeItems: "center", color: C.mutedFg }}><Maximize2 {...sz} /></div>
      </div>
      {[{ p: I.clip, Ic: Paperclip }, { p: I.mic, Ic: Mic, mic: true }, ...(s.bulb ? [{ p: I.bulb, Ic: Lightbulb, b: s.bulb }] : []), ...(s.compress ? [{ p: I.compress, Ic: Minimize2, b: s.compress }] : [])].map(({ p, Ic, mic, b }, i) => {
        const m = mic ? s.composer.mic ?? 0 : 0;
        const gl = b?.glow ?? 0, pr = b?.press ?? 0;
        return (
          <div key={i} style={{ position: "absolute", left: p.x - 18, top: p.y - 18, width: 36, height: 36, borderRadius: 999, display: "grid", placeItems: "center", color: m ? "#fff" : C.primary, transform: `scale(${1 - pr * 0.1})`,
            background: m ? `hsl(0 72% 55% / ${0.6 + 0.4 * pulse * m})` : gl ? C.primaryA(0.15 * gl) : "transparent", boxShadow: m ? `0 0 0 ${6 * pulse * m}px hsl(0 72% 55% / 0.2)` : gl ? `0 0 0 ${2 * gl}px ${C.primaryA(0.7 * gl)}` : "none" }}>
            <Ic width={18} height={18} />
          </div>
        );
      })}
      {(s.composer.mic ?? 0) > 0 && <div style={{ position: "absolute", left: I.mic.x + 26, top: I.mic.y - 9, fontFamily: mono, fontSize: 12, color: "hsl(0 72% 70%)", opacity: s.composer.mic }}>Ouvindo…</div>}
      <div style={{ position: "absolute", left: I.send.x - 46, top: I.send.y - 18, width: 92, height: 36, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontSize: 14, fontWeight: 600,
        background: C.primary, color: C.primaryFg, opacity: s.composer.text ? 1 : 0.5, transform: `scale(${1 - 0.05 * (s.composer.sendPress ?? 0)})` }}>
        <Send width={14} height={14} /> Enviar
      </div>

      {/* Menu de seleção aberto */}
      {s.menu && s.menu.p > 0 && (() => {
        const { box } = menuItemPos(s, s.menu.anchor, s.menu.items.length, 0, v);
        return (
          <div style={{ position: "absolute", left: box.left, top: box.top, width: box.w, height: box.h, boxSizing: "border-box", padding: 4, borderRadius: 10, background: C.popover, border: `1px solid ${C.border}`,
            boxShadow: "0 24px 50px -12px rgb(0 0 0 / 0.85)", opacity: s.menu.p, transform: `translateY(${(1 - s.menu.p) * 8}px) scale(${0.97 + 0.03 * s.menu.p})`, transformOrigin: "bottom left", zIndex: 30 }}>
            {s.menu.items.map((it, i) => (
              <div key={it} style={{ height: 30, borderRadius: 6, display: "flex", alignItems: "center", padding: "0 8px 0 30px", position: "relative", fontSize: 13.5,
                background: i === s.menu!.hi ? "hsl(0 0% 16%)" : "transparent", color: i === s.menu!.hi ? C.fg : "hsl(60 5% 86%)" }}>
                {i === s.menu!.selected && <Check width={14} height={14} style={{ position: "absolute", left: 9 }} />}
                {it}
              </div>
            ))}
          </div>
        );
      })()}

      {/* Popover Comprimir */}
      {s.compress && (s.compress.open ?? 0) > 0 && (
        <div style={{ position: "absolute", left: I.compress.x - 18, top: I.compress.y - 18 - 8 - 150, width: 240, boxSizing: "border-box", padding: 10, borderRadius: 10, background: C.popover, border: `1px solid ${C.border}`,
          boxShadow: "0 24px 50px -12px rgb(0 0 0 / 0.85)", opacity: s.compress.open, zIndex: 30 }}>
          <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Comprimir a última resposta</div>
          {[75, 50, 25].map((l, i) => (
            <div key={l} style={{ height: 32, borderRadius: 6, display: "flex", alignItems: "center", padding: "0 10px", fontSize: 13, background: s.compress!.hi === i ? "hsl(0 0% 16%)" : "transparent", color: s.compress!.hi === i ? C.fg : C.mutedFg }}>
              <span style={{ fontFamily: mono, width: 42, color: C.primary }}>{l}%</span> do tamanho original
            </div>
          ))}
        </div>
      )}

      {/* Painel lateral: sugestões para o caso */}
      {s.sheet && s.sheet.p > 0 && (
        <>
          <div style={{ position: "absolute", inset: 0, background: `rgb(0 0 0 / ${0.6 * s.sheet.p})`, zIndex: 40 }} />
          <div style={{ position: "absolute", top: v ? 180 : 0, bottom: 0, right: 0, width: v ? G.w : 600, background: C.bg, borderLeft: `1px solid ${C.border}`, borderTop: v ? `1px solid ${C.border}` : undefined, borderRadius: v ? "20px 20px 0 0" : 0,
            transform: v ? `translateY(${(1 - s.sheet.p) * 760}px)` : `translateX(${(1 - s.sheet.p) * 600}px)`, padding: 24, boxSizing: "border-box", zIndex: 41 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Glyph icon={Lightbulb} size={32} r={9} is={16} />
              <div style={{ fontSize: 18, fontWeight: 600 }}>{s.sheet.title}</div>
              <X width={18} height={18} color={C.mutedFg} style={{ marginLeft: "auto" }} />
            </div>
            <div style={{ marginTop: 18, fontSize: 14 }}>
              {s.sheet.blocks.map((b, i) => {
                const hh = (b.k && s.sheet!.hi?.[b.k]) || 0;
                return (
                  <div key={i} style={{ marginBottom: 14, borderRadius: 8, padding: "6px 10px", margin: "0 -10px 10px", background: hh ? C.primaryA(0.1 * hh) : "transparent", boxShadow: hh ? `inset 3px 0 0 ${C.primaryA(hh)}` : "none" }}>
                    <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: "0.1em", color: C.primary, marginBottom: 4 }}>{b.h}</div>
                    {b.lines.map((l) => <div key={l.t} style={{ lineHeight: 1.55, color: C.fg }}>{l.t}</div>)}
                  </div>
                );
              })}
              {s.sheet.footer && <div style={{ marginTop: 6, fontFamily: mono, fontSize: 11, letterSpacing: "0.06em", color: C.mutedFg }}>{s.sheet.footer}</div>}
            </div>
          </div>
        </>
      )}
    </AbsoluteFill>
  );
};
