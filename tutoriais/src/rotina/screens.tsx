import React from "react";
import {
  Archive, ArrowLeft, BedDouble, Check, CheckCircle2, ChevronDown, ChevronRight, CircleDashed, Clock, Copy, History, Mic, Paperclip,
  Pencil, Plus, RotateCcw, Save, Search, Settings2, Sparkles, Square, Pause, Sun, Users,
} from "lucide-react";
import { AbsoluteFill } from "remotion";
import { C, mono, sans } from "../theme";
import { Spinner } from "../ui/kit";
import { AppHeader } from "../ui/AppHeader";
import { ARCHIVE, BEDS, EVOLUTION, ROUND_ITEMS, UNIT, type Bed, type RoundStatus } from "./data";

/* Geometria da tela, em coordenadas da janela: horizontal 1600×900, Stories 820×1420. */
export const geo = (v: boolean) => {
  const w = v ? 820 : 1600, h = v ? 1420 : 900, pad = v ? 24 : 32;
  const cols = v ? 2 : 4, gap = 12;
  const colW = (w - pad * 2 - gap * (cols - 1)) / cols;
  const statsTop = v ? 262 : 160, statsH = v ? 64 : 96;
  const unitTop = v ? 352 : 288;
  const gridTop = v ? 412 : 344, cardH = v ? 150 : 156;
  const bed = (i: number) => ({ x: pad + (i % cols) * (colW + gap), y: gridTop + Math.floor(i / cols) * (cardH + gap), w: colW, h: cardH });
  const gravar = { x: w - pad - 64, y: unitTop + 18 };
  const arquivo = v ? { x: pad + (w - pad * 2 - 8) / 4, y: 224 } : { x: w - pad - 200 - 8 - 90, y: 108 };
  const sheetW = v ? w : 672, sheetX = w - sheetW;
  return { w, h, pad, cols, colW, statsTop, statsH, unitTop, gridTop, cardH, bed, gravar, arquivo, sheetW, sheetX };
};

const Glyph: React.FC<{ size: number; children: React.ReactNode }> = ({ size, children }) => (
  <div style={{ width: size, height: size, borderRadius: size * 0.28, display: "grid", placeItems: "center", color: C.primary, flex: "none",
    background: `linear-gradient(160deg, ${C.primaryA(0.28)}, ${C.primaryA(0.08)})`, boxShadow: `inset 0 1px 0 rgb(255 255 255 / 0.25), inset 0 0 0 1px ${C.primaryA(0.3)}, 0 8px 20px -10px ${C.primaryA(0.6)}` }}>
    {children}
  </div>
);

const Button: React.FC<{ kind?: "default" | "outline" | "ghost"; size?: "sm" | "md"; children: React.ReactNode; style?: React.CSSProperties; press?: number; glow?: number }> = ({ kind = "outline", size = "md", children, style, press = 0, glow = 0 }) => (
  <div style={{
    display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 7, height: size === "sm" ? 32 : 40, padding: size === "sm" ? "0 11px" : "0 16px",
    borderRadius: 8, fontSize: size === "sm" ? 13 : 14, fontWeight: 500, whiteSpace: "nowrap", fontFamily: sans, transform: `scale(${1 - press * 0.05})`,
    ...(kind === "default" ? { background: C.primary, color: C.primaryFg, boxShadow: `0 0 ${glow * 30}px ${C.primaryA(glow * 0.7)}` }
      : kind === "outline" ? { background: C.bg, color: C.fg, border: `1px solid ${C.border}`, boxShadow: glow ? `0 0 0 ${2 * glow}px ${C.primaryA(0.7)}` : undefined }
        : { color: C.fg }),
    ...style,
  }}>{children}</div>
);

const StatusPill: React.FC<{ status: RoundStatus }> = ({ status }) => {
  const m = { evoluido: ["Evoluído", C.primaryA(0.15), C.primary], rascunho: ["Rascunho", "hsl(38 92% 50% / 0.15)", "hsl(38 92% 60%)"], pendente: ["Pendente", C.muted, C.mutedFg] }[status];
  return <span style={{ padding: "2px 8px", borderRadius: 999, fontSize: 12, fontWeight: 500, background: m[1], color: m[2] }}>{m[0]}</span>;
};

export type MapState = {
  statuses: Record<string, RoundStatus>;
  freed: string[]; // leitos que ficaram livres (alta)
  hoverBed?: string; press?: number; // leito sob o cursor
  pendingGlow?: number; // destaque nos pendentes
  gravarPress?: number; gravarGlow?: number;
  arquivoPress?: number; arquivoGlow?: number;
  roundTags?: string[];
};

/** Mapa de leitos (src/pages/Rotina.tsx). */
export const MapScreen: React.FC<{ v: boolean; s: MapState }> = ({ v, s }) => {
  const g = geo(v);
  const beds: Bed[] = BEDS.map((b) => (s.freed.includes(b.label) ? { label: b.label } : b));
  const occupied = beds.filter((b) => b.name).length;
  const pending = beds.filter((b) => b.name && (s.statuses[b.label] ?? b.status) !== "evoluido").length;
  const stats = [
    { label: "Leitos", value: beds.length, icon: BedDouble },
    { label: v ? "Ocupados" : "Ocupados", value: occupied, icon: CheckCircle2 },
    { label: "Livres", value: beds.length - occupied, icon: CircleDashed },
    { label: v ? "Pendentes" : "Evoluções pendentes", value: pending, icon: Clock },
  ];
  return (
    <AbsoluteFill style={{ background: C.bg, fontFamily: sans, color: C.fg }}>
      <AppHeader variant="work" active={2} crumb="Modo Rotineiro" />
      {/* Cabeçalho da página */}
      <div style={{ position: "absolute", left: g.pad, top: 80, display: "flex", gap: 12, alignItems: "flex-start" }}>
        <Glyph size={40}><Sun width={20} height={20} /></Glyph>
        <div>
          <div style={{ fontSize: v ? 21 : 24, fontWeight: 600, letterSpacing: "-0.02em" }}>Modo Rotineiro</div>
          <div style={{ fontSize: v ? 13 : 14, color: C.mutedFg, marginTop: 2 }}>Seus leitos, sua visita e a evolução do dia com o Carpe Diem.</div>
        </div>
      </div>
      {v ? (
        <div style={{ position: "absolute", left: g.pad, right: g.pad, top: 156, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <Button kind="default" style={{ gridColumn: "span 2" }}><Sparkles width={16} height={16} /> Evolução avulsa</Button>
          <Button press={s.arquivoPress} glow={s.arquivoGlow}><Archive width={16} height={16} /> Altas</Button>
          <Button><Settings2 width={16} height={16} /> Unidades</Button>
        </div>
      ) : (
        <div style={{ position: "absolute", right: g.pad, top: 88, display: "flex", gap: 8 }}>
          <Button kind="default"><Sparkles width={16} height={16} /> Evolução avulsa</Button>
          <Button press={s.arquivoPress} glow={s.arquivoGlow} style={{ width: 180 }}><Archive width={16} height={16} /> Arquivo de altas</Button>
          <Button style={{ width: 200 }}><Settings2 width={16} height={16} /> Gerenciar unidades</Button>
        </div>
      )}
      {/* Números */}
      <div style={{ position: "absolute", left: g.pad, right: g.pad, top: g.statsTop, height: g.statsH, display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: v ? 6 : 12 }}>
        {stats.map((st, i) => (
          <div key={st.label} style={{ borderRadius: 8, border: `1px solid ${i === 3 && s.pendingGlow ? C.primaryA(0.3 + 0.5 * s.pendingGlow) : C.border}`, background: C.card, padding: v ? "8px 10px" : 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontFamily: mono, fontSize: v ? 10 : 11, letterSpacing: v ? "0.02em" : "0.12em", textTransform: "uppercase", color: C.mutedFg }}>{st.label}</span>
              {!v && <st.icon width={16} height={16} color={C.primaryA(0.7)} />}
            </div>
            <div style={{ marginTop: v ? 2 : 8, fontSize: v ? 22 : 26, fontWeight: 600 }}>{st.value}</div>
          </div>
        ))}
      </div>
      {/* Unidade */}
      <div style={{ position: "absolute", left: g.pad, right: g.pad, top: g.unitTop, height: 40, display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: `1px solid ${C.border}` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, paddingBottom: 6 }}>
          <span style={{ fontSize: 18, fontWeight: 600, letterSpacing: "-0.01em" }}>{UNIT.name}</span>
          <span style={{ fontFamily: mono, fontSize: 11, textTransform: "uppercase", padding: "2px 8px", borderRadius: 6, background: C.secondary, color: C.fg }}>{UNIT.kind}</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, paddingBottom: 6 }}>
          <span style={{ fontFamily: mono, fontSize: 11, color: C.mutedFg }}>{occupied}/{beds.length} ocupados</span>
          <Button size="sm" press={s.gravarPress} glow={s.gravarGlow}><Mic width={14} height={14} /> Gravar round</Button>
        </div>
      </div>
      {/* Leitos */}
      {beds.map((b, i) => {
        const r = g.bed(i);
        const hov = s.hoverBed === b.label;
        const st = s.statuses[b.label] ?? b.status ?? "pendente";
        const glow = s.pendingGlow && b.name && st !== "evoluido" ? s.pendingGlow : 0;
        return (
          <div key={b.label} style={{
            position: "absolute", left: r.x, top: r.y, width: r.w, height: r.h, boxSizing: "border-box", borderRadius: 8, padding: 16,
            border: `1px ${b.name ? "solid" : "dashed"} ${hov ? C.primaryA(0.6) : glow ? `hsl(0 0% ${14 + 20 * glow}%)` : C.border}`,
            background: b.name ? C.card : "hsl(0 0% 9% / 0.2)", transform: `translateY(${hov ? -2 : 0}px) scale(${1 - (hov ? (s.press ?? 0) * 0.03 : 0)})`,
            boxShadow: hov ? "0 10px 24px -12px rgb(0 0 0 / 0.8)" : "none",
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontFamily: mono, fontSize: 11, letterSpacing: "0.12em", textTransform: "uppercase", color: C.mutedFg }}>Leito {b.label}</span>
              {b.name ? (
                <span style={{ display: "flex", gap: 4 }}>
                  {s.roundTags?.includes(b.label) && <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 8px", borderRadius: 999, fontSize: 12, background: C.primaryA(0.1), color: C.primary }}><Users width={12} height={12} /> Round</span>}
                  <span style={{ boxShadow: glow ? `0 0 0 ${1.5 * glow}px hsl(0 0% 60% / ${glow})` : undefined, borderRadius: 999 }}><StatusPill status={st} /></span>
                </span>
              ) : <Plus width={16} height={16} color={C.mutedFg} />}
            </div>
            {b.name ? (
              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 15, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{b.name}</div>
                <div style={{ fontSize: 13.5, color: C.mutedFg, marginTop: 3, lineHeight: 1.4, height: 38, overflow: "hidden" }}>{b.dx}</div>
                <div style={{ fontFamily: mono, fontSize: 11, color: "hsl(60 3% 58% / 0.8)", marginTop: 4 }}>D{b.day} de internação</div>
              </div>
            ) : <div style={{ marginTop: 12, fontSize: 13.5, color: C.mutedFg }}>Leito livre — internar paciente</div>}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/* ---------------- Painel lateral (Sheet) ---------------- */
const Sheet: React.FC<{ v: boolean; open: number; children: React.ReactNode }> = ({ v, open, children }) => {
  const g = geo(v);
  if (open <= 0) return null;
  return (
    <>
      <div style={{ position: "absolute", inset: 0, background: `rgb(0 0 0 / ${0.8 * open})`, zIndex: 10 }} />
      <div style={{ position: "absolute", top: 0, bottom: 0, left: g.sheetX, width: g.sheetW, background: C.bg, borderLeft: `1px solid ${C.border}`, boxShadow: "0 0 60px rgb(0 0 0 / 0.6)", zIndex: 11,
        transform: `translateX(${(1 - open) * g.sheetW}px)`, padding: 24, boxSizing: "border-box", fontFamily: sans, color: C.fg, overflow: "hidden" }}>
        {children}
      </div>
    </>
  );
};

export type RoundState = {
  open: number;
  changes: string; listening: boolean; caret: boolean;
  micPress: number; genPress: number; generating: boolean;
  reveal: number; // 0..1: quantas linhas já foram atualizadas
  flash: number; // brilho nas linhas novas
  status: "draft" | "final"; finalPress: number; finalGlow: number;
};

/** Sheet do paciente com o Carpe Diem (src/components/rotina/RoundSheet.tsx). */
export const RoundSheetView: React.FC<{ v: boolean; s: RoundState }> = ({ v, s }) => {
  const changed = EVOLUTION.map((l) => l.old !== undefined);
  const nChanged = changed.filter(Boolean).length;
  let k = 0;
  return (
    <Sheet v={v} open={s.open}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
        <Glyph size={32}><Sun width={16} height={16} /></Glyph>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 18, fontWeight: 600 }}>Maria Aparecida S.</div>
          <div style={{ fontSize: 14, color: C.mutedFg, marginTop: 2 }}>Leito 1 · UTI 2 · D6</div>
        </div>
        <Button size="sm" kind="ghost" style={{ marginLeft: "auto" }}><Pencil width={14} height={14} /> Editar dados</Button>
      </div>
      <div style={{ fontSize: 14, color: C.mutedFg, marginTop: 8 }}>Choque séptico de foco pulmonar</div>

      {/* Carpe Diem */}
      <div style={{ marginTop: 14, borderRadius: 8, border: `1px solid ${C.border}`, background: C.primaryA(0.05), padding: 16 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 500 }}><Sparkles width={16} height={16} color={C.primary} /> Carpe Diem — o que mudou hoje?</div>
          <div style={{ display: "flex", gap: 6 }}>
            <Button size="sm" style={{ width: 32, padding: 0 }}><Paperclip width={14} height={14} /></Button>
            <Button size="sm" press={s.micPress} style={{ width: s.listening ? 104 : 32, padding: 0, ...(s.listening ? { background: C.redA(0.12), color: C.red, border: `1px solid ${C.redA(0.4)}` } : {}) }}>
              <Mic width={14} height={14} />{s.listening && <span style={{ fontSize: 12 }}>Ouvindo…</span>}
            </Button>
          </div>
        </div>
        <div style={{ marginTop: 10, height: 66, borderRadius: 8, border: `1px solid ${s.listening ? C.primaryA(0.5) : C.border}`, background: C.bg, padding: "8px 12px", fontSize: 14, lineHeight: 1.5, boxSizing: "border-box",
          color: s.changes ? C.fg : C.mutedFg }}>
          {s.changes || "Febre 38,5 durante a noite, retirado cateter central, D5 de meropenem, desmame de noradrenalina... Você também pode ditar ou anexar foto e PDF de exames."}
          {s.caret && <span style={{ display: "inline-block", width: 2, height: 17, background: C.primary, verticalAlign: "-3px", marginLeft: 1 }} />}
        </div>
        <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 14 }}>
          <Button kind="default" press={s.genPress} glow={s.genPress}>{s.generating ? <Spinner size={16} color={C.primaryFg} /> : <Sparkles width={16} height={16} />} Atualizar evolução de hoje</Button>
          <span style={{ fontFamily: mono, fontSize: 11, letterSpacing: "0.12em", textTransform: "uppercase", color: C.mutedFg }}>Base: evolução de 23/12</span>
        </div>
      </div>

      {/* Evolução de hoje */}
      <div style={{ marginTop: 14, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ fontSize: 14, fontWeight: 500 }}>Evolução de hoje</span>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ padding: "2px 10px", borderRadius: 999, fontSize: 12, fontWeight: 600, ...(s.status === "final" ? { background: C.primary, color: C.primaryFg } : { background: C.secondary, color: C.fg }) }}>{s.status === "final" ? "Concluída" : "Rascunho"}</span>
          <Button size="sm"><Copy width={14} height={14} /> Copiar</Button>
        </div>
      </div>
      <div style={{ marginTop: 8, borderRadius: 8, border: `1px solid ${C.border}`, padding: "10px 12px", fontFamily: mono, fontSize: 12, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>
        {EVOLUTION.map((l, i) => {
          const isCh = changed[i];
          const idx = isCh ? k++ : -1;
          const done = isCh && s.reveal * nChanged > idx;
          const text = isCh && !done ? l.old! : l.now;
          if (isCh && !done && l.old === "") return null;
          const hl = done ? s.flash : 0;
          return (
            <div key={i} style={{ minHeight: 18, color: l.head ? C.fg : isCh && done ? C.fg : C.mutedFg, fontWeight: l.head ? 600 : 400,
              background: hl ? C.primaryA(0.16 * hl) : "transparent", boxShadow: hl ? `inset 2px 0 0 ${C.primaryA(hl)}` : "none", margin: "0 -6px", padding: "0 6px", borderRadius: 3 }}>{text || " "}</div>
          );
        })}
      </div>
      <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
        <Button><Save width={16} height={16} /> Salvar rascunho</Button>
        <Button kind="default" press={s.finalPress} glow={s.finalGlow}><Check width={16} height={16} /> Concluir evolução</Button>
      </div>
    </Sheet>
  );
};

export type RecState = {
  open: number;
  phase: "intro" | "recording" | "structuring" | "review";
  consent: boolean; startPress: number;
  elapsed: number; level: number; tipGlow: number; heard: { text: string; p: number }[];
  finishPress: number;
  cards: number[]; // 0..1 por cartão
  noteGlow: number;
};

const fmt = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

/** Gravação do round (src/components/rotina/RoundRecorderSheet.tsx). */
export const RecorderSheetView: React.FC<{ v: boolean; s: RecState; frame: number }> = ({ v, s, frame }) => (
  <Sheet v={v} open={s.open}>
    <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
      <Glyph size={32}><Users width={16} height={16} /></Glyph>
      <div>
        <div style={{ fontSize: 18, fontWeight: 600 }}>Round multiprofissional</div>
        <div style={{ fontSize: 14, color: C.mutedFg, marginTop: 2 }}>UTI 2 · grava o round inteiro e organiza o que foi discutido de cada paciente.</div>
      </div>
    </div>
    <div style={{ marginTop: 20, display: "grid", gridTemplateColumns: "1fr 1fr", padding: 4, borderRadius: 8, background: C.muted }}>
      <div style={{ height: 32, borderRadius: 6, background: C.bg, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontSize: 14, fontWeight: 500 }}><Mic width={14} height={14} /> Gravar</div>
      <div style={{ height: 32, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontSize: 14, color: C.mutedFg, opacity: s.phase === "recording" ? 0.5 : 1 }}><History width={14} height={14} /> Rounds anteriores</div>
    </div>

    <div style={{ marginTop: 20 }}>
      {s.phase === "intro" && (
        <div>
          <div style={{ borderRadius: 8, border: `1px solid ${C.border}`, background: C.primaryA(0.05), padding: 16, fontSize: 14 }}>
            <div style={{ fontWeight: 500 }}>Como funciona</div>
            <ul style={{ margin: "8px 0 0", paddingLeft: 18, color: C.mutedFg, lineHeight: 1.5, display: "flex", flexDirection: "column", gap: 6 }}>
              <li>Grave o round inteiro do setor, até 90 minutos, com pausa quando precisar.</li>
              <li>Ao mudar de paciente, diga o leito ou o nome. Isso ajuda a separar cada caso.</li>
              <li>No final você recebe a transcrição integral e, para cada paciente, os tópicos discutidos.</li>
              <li>Nada é completado ou inventado: só entra o que foi dito.</li>
            </ul>
            <div style={{ marginTop: 8, fontSize: 12, color: C.mutedFg }}>6 pacientes internados neste setor.</div>
          </div>
          <div style={{ marginTop: 16, display: "flex", gap: 12, alignItems: "flex-start", borderRadius: 8, border: `1px solid ${C.border}`, padding: 12, fontSize: 14 }}>
            <div style={{ width: 16, height: 16, borderRadius: 4, marginTop: 2, border: `1px solid ${C.primary}`, background: s.consent ? C.primary : "transparent", display: "grid", placeItems: "center" }}>
              {s.consent && <Check width={12} height={12} color={C.primaryFg} strokeWidth={3} />}
            </div>
            <div>Avisei a equipe que o round será gravado.<div style={{ fontSize: 12, color: C.mutedFg, marginTop: 2 }}>O áudio e o texto ficam guardados só na sua conta.</div></div>
          </div>
          <Button kind="default" press={s.startPress} style={{ marginTop: 16, opacity: s.consent ? 1 : 0.5 }}><Mic width={16} height={16} /> Começar gravação</Button>
        </div>
      )}

      {s.phase === "recording" && (
        <div>
          <div style={{ borderRadius: 8, border: `1px solid ${C.border}`, background: C.card, padding: 20, textAlign: "center" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, fontFamily: mono, fontSize: 12, letterSpacing: "0.12em", color: C.mutedFg }}>
              <span style={{ width: 8, height: 8, borderRadius: 99, background: C.red, opacity: 0.55 + 0.45 * Math.abs(Math.sin(frame / 9)) }} /> GRAVANDO
            </div>
            <div style={{ marginTop: 14, fontSize: 40, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{fmt(s.elapsed)}</div>
            <div style={{ marginTop: 14, height: 32, display: "flex", alignItems: "flex-end", justifyContent: "center", gap: 4 }}>
              {Array.from({ length: 24 }).map((_, i) => {
                const shape = 0.35 + 0.65 * Math.abs(Math.sin((i + 1) * 1.7 + frame / 5));
                return <span key={i} style={{ width: 4, borderRadius: 99, background: C.primaryA(0.7), height: `${Math.round(Math.max(0.08, s.level * shape) * 100)}%` }} />;
              })}
            </div>
            <div style={{ marginTop: 14, fontSize: 12, color: C.mutedFg }}>Limite: 90 minutos</div>
          </div>
          <div style={{ marginTop: 16, textAlign: "center", fontSize: 14, color: s.tipGlow ? `hsl(152 38% ${58 + 20 * s.tipGlow}%)` : C.mutedFg }}>
            <span style={{ padding: "4px 8px", borderRadius: 6, background: C.primaryA(0.12 * s.tipGlow) }}>Dica: diga o leito ou o nome do paciente ao passar para o próximo.</span>
          </div>
          <div style={{ marginTop: 14, display: "flex", flexDirection: "column", alignItems: "center", gap: 8, minHeight: 112 }}>
            {s.heard.map((h) => (
              <div key={h.text} style={{ opacity: h.p, transform: `translateY(${(1 - h.p) * 8}px)`, fontFamily: mono, fontSize: 13, color: C.fg, padding: "6px 12px", borderRadius: 999, border: `1px solid ${C.border}`, background: C.card }}>{h.text}</div>
            ))}
          </div>
          <div style={{ marginTop: 8, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <Button><Pause width={16} height={16} /> Pausar</Button>
            <Button kind="default" press={s.finishPress}><Square width={16} height={16} /> Finalizar round</Button>
          </div>
        </div>
      )}

      {s.phase === "structuring" && (
        <div style={{ borderRadius: 8, border: `1px solid ${C.border}`, padding: 16, display: "flex", gap: 12, alignItems: "flex-start", fontSize: 14 }}>
          <Spinner size={18} />
          <div><div style={{ fontWeight: 500 }}>Organizando o round por paciente...</div><div style={{ fontSize: 12, color: C.mutedFg, marginTop: 2 }}>Gravação de {fmt(s.elapsed)}. Pode levar até um minuto.</div></div>
        </div>
      )}

      {s.phase === "review" && (
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <span style={{ fontSize: 14, color: C.mutedFg }}>3 pacientes organizados</span>
            <div style={{ display: "flex", gap: 8 }}>
              <Button size="sm"><RotateCcw width={14} height={14} /> Reorganizar</Button>
              <Button size="sm"><Copy width={14} height={14} /> Copiar tudo</Button>
            </div>
          </div>
          <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 12 }}>
            {ROUND_ITEMS.map((it, i) => {
              const p = s.cards[i] ?? 0;
              return (
                <div key={it.bed} style={{ opacity: p, transform: `translateY(${(1 - p) * 14}px)`, borderRadius: 8, border: `1px solid ${C.border}`, padding: 14 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <div>
                      <div style={{ fontFamily: mono, fontSize: 11, letterSpacing: "0.12em", color: C.mutedFg }}>LEITO {it.bed}</div>
                      <div style={{ fontSize: 15, fontWeight: 500 }}>{it.name}</div>
                    </div>
                    <Button size="sm" kind="ghost">Abrir paciente <ChevronRight width={14} height={14} /></Button>
                  </div>
                  <div style={{ marginTop: 8, borderRadius: 8, border: `1px solid ${C.border}`, padding: "8px 12px", fontFamily: mono, fontSize: 12.5, lineHeight: 1.55 }}>
                    {it.lines.map((l) => <div key={l} style={{ color: l.startsWith("-") ? C.mutedFg : C.fg, fontWeight: l.startsWith("-") ? 400 : 600 }}>{l}</div>)}
                  </div>
                </div>
              );
            })}
          </div>
          <div style={{ marginTop: 12, fontSize: 12.5, lineHeight: 1.5, color: s.noteGlow ? C.fg : C.mutedFg, padding: "6px 10px", margin: "12px -10px 0", borderRadius: 8, background: C.primaryA(0.1 * s.noteGlow), boxShadow: s.noteGlow ? `inset 0 0 0 1px ${C.primaryA(0.4 * s.noteGlow)}` : "none" }}>
            Cada bloco já ficou salvo no paciente. Ao abrir o paciente, use “Usar na evolução de hoje” para levar os tópicos ao Carpe Diem.
          </div>
        </div>
      )}
    </div>
  </Sheet>
);

/** Arquivo de altas (src/pages/RotinaArquivo.tsx). */
export const ArchiveScreen: React.FC<{ v: boolean; open: number; copyGlow: number }> = ({ v, open, copyGlow }) => {
  const g = geo(v);
  return (
    <AbsoluteFill style={{ background: C.bg, fontFamily: sans, color: C.fg }}>
      <AppHeader variant="work" active={2} crumb="Arquivo de altas" />
      <div style={{ position: "absolute", left: g.pad, right: g.pad, top: 80 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexDirection: v ? "column" : "row", gap: 12 }}>
          <div style={{ display: "flex", gap: 12 }}>
            <Glyph size={40}><Archive width={20} height={20} /></Glyph>
            <div>
              <div style={{ fontSize: 24, fontWeight: 600, letterSpacing: "-0.02em" }}>Arquivo de altas</div>
              <div style={{ fontSize: 14, color: C.mutedFg, marginTop: 2 }}>Pacientes que já saíram dos seus leitos, com todas as evoluções.</div>
            </div>
          </div>
          <Button><ArrowLeft width={16} height={16} /> Mapa de leitos</Button>
        </div>
        <div style={{ marginTop: 24, maxWidth: 448, height: 40, borderRadius: 8, border: `1px solid ${C.border}`, display: "flex", alignItems: "center", gap: 10, padding: "0 12px", fontSize: 14, color: C.mutedFg }}>
          <Search width={16} height={16} /> Buscar por nome, diagnóstico, unidade ou data
        </div>
        <div style={{ marginTop: 20, display: "flex", flexDirection: "column", gap: 12 }}>
          {ARCHIVE.map((a, i) => (
            <div key={a.name} style={{ borderRadius: 8, border: `1px solid ${C.border}`, background: C.card }}>
              <div style={{ padding: 16, display: "flex", justifyContent: "space-between", alignItems: v ? "flex-start" : "center", flexDirection: v ? "column" : "row", gap: 10 }}>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 500 }}>{a.name}</div>
                  <div style={{ fontSize: 14, color: C.mutedFg, marginTop: 2 }}>{a.dx}</div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontFamily: mono, fontSize: 11, padding: "2px 8px", borderRadius: 6, background: C.secondary }}>{a.unit}</span>
                  <span style={{ fontFamily: mono, fontSize: 11, color: C.mutedFg }}>{a.from} → {a.to} · {a.days} dias</span>
                  <ChevronDown width={16} height={16} color={C.mutedFg} style={{ transform: i === 0 && open ? "rotate(180deg)" : undefined }} />
                </div>
              </div>
              {i === 0 && open > 0 && (
                <div style={{ borderTop: `1px solid ${C.border}`, padding: 16, opacity: open, display: "flex", flexDirection: "column", gap: 10, overflow: "hidden", maxHeight: 210 * open }}>
                  <Button size="sm" glow={copyGlow} style={{ alignSelf: "flex-start" }}><Copy width={14} height={14} /> Copiar internação completa</Button>
                  {a.evolutions.map((e) => (
                    <div key={e} style={{ borderRadius: 6, border: `1px solid ${C.border}`, padding: 10, fontSize: 14, fontWeight: 500, display: "flex", gap: 8, alignItems: "center" }}>
                      <ChevronRight width={14} height={14} color={C.mutedFg} /> {e}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Toast do app (canto inferior direito). */
export const Toast: React.FC<{ v: boolean; title: string; p: number }> = ({ v, title, p }) => {
  const g = geo(v);
  if (p <= 0) return null;
  return (
    <div style={{ position: "absolute", right: 24, bottom: v ? 40 : 24, width: v ? g.w - 48 : 360, boxSizing: "border-box", opacity: p, transform: `translateY(${(1 - p) * 20}px)`,
      borderRadius: 10, border: `1px solid ${C.border}`, background: C.popover, padding: "14px 18px", fontFamily: sans, fontSize: 14, fontWeight: 600, color: C.fg, boxShadow: "0 20px 40px -12px rgb(0 0 0 / 0.8)",
      display: "flex", alignItems: "center", gap: 10 }}>
      <CheckCircle2 width={18} height={18} color={C.primary} /> {title}
    </div>
  );
};
