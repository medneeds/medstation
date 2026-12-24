import React from "react";
import {
  ArrowLeft, Building2, CheckCircle2, ChevronDown, ChevronRight, ClipboardList, Clock, Columns2, Copy, FileAudio, FileText,
  Maximize2, MessageSquare, Mic, Pause, Pill, Save, Send, Siren, Sparkles, Stethoscope, User, Users, Check,
} from "lucide-react";
import { AbsoluteFill } from "remotion";
import { C, mono, sans } from "../theme";
import { AppHeader } from "../ui/AppHeader";
import { Btn, FlowChip, Segmented, Spinner } from "../ui/kit";
import { CONTEXT_DESC, DOCUMENT, FILL_ORDER, LINES, PARTIALS, RX, SECTIONS } from "./data";

export type EscutaState = {
  frame: number;
  rec: boolean;
  seconds: number;
  ctx: "consultorio" | "psf" | "soap" | "emergencia";
  ctxGlow: number; // destaque do seletor de contexto
  specGlow: number;
  detected: string | null;
  specHint: number;
  liveH: number; // 0..1 faixa ao vivo
  speaker: "doctor" | "patient";
  lines: number; // linhas da transcrição (fração = entrando)
  partial: number; // índice da fala parcial, -1 nenhuma
  fields: number; // seções preenchidas (fração = digitando)
  structuring: boolean;
  finalizing: number; // 0..1 faixa de revisão
  doc: number; // 0..1 documento final digitando
  tab: 0 | 1;
  rx: number; // 0..1
  copied: boolean;
  sentFlash: number;
  saved: boolean;
  savePress: number;
  startGlow: number;
  upload: number; // -1 sem envio
  recBtnPress: number;
  finPress: number;
  sendAudioGlow: number;
};

const sz = { width: 15, height: 15 };

/** Barras do estado do áudio (chip "Pronto/Ao vivo"). */
const Bars: React.FC<{ live: boolean; frame: number; n?: number; h?: number }> = ({ live, frame, n = 7, h = 16 }) => (
  <span style={{ display: "flex", alignItems: "center", gap: 3, height: h }}>
    {Array.from({ length: n }).map((_, i) => {
      const v = live ? 0.25 + 0.75 * Math.abs(Math.sin(frame / (3.2 + (i % 3)) + i * 1.7)) : [0.3, 0.5, 0.3, 0.62, 0.38, 0.56, 0.3][i % 7];
      return <span key={i} style={{ width: 2.5, height: Math.max(3, v * h), borderRadius: 2, background: live ? C.primary : C.primaryA(0.35) }} />;
    })}
  </span>
);

const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export const EscutaScreen: React.FC<{ s: EscutaState }> = ({ s }) => {
  const live = s.rec;
  const liveH = 44 * s.liveH;
  const ctxTop = 112 + liveH;
  const mainTop = ctxTop + 48;
  const footTop = 844;
  const filledKeys = FILL_ORDER.slice(0, Math.floor(s.fields));
  const typingKey = s.fields % 1 > 0 ? FILL_ORDER[Math.floor(s.fields)] : null;
  const filledCount = filledKeys.length;
  const docText = DOCUMENT.slice(0, Math.floor(DOCUMENT.length * s.doc));

  return (
    <AbsoluteFill style={{ background: C.bg, fontFamily: sans, color: C.fg }}>
      <AppHeader variant="work" active={2} crumb="Modo Escuta" />

      {/* Barra de comando do Modo Escuta */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 56, height: 56, background: "hsl(0 0% 7% / 0.8)", borderBottom: `1px solid hsl(0 0% 14% / 0.6)` }}>
        {live && <div style={{ position: "absolute", left: 0, right: 0, bottom: -1, height: 1, background: `linear-gradient(90deg, transparent, ${C.primaryA(0.3 + 0.5 * Math.abs(Math.sin(s.frame / 22)))}, transparent)` }} />}
        <div style={{ position: "absolute", left: 18, top: 10, width: 36, height: 36, borderRadius: 12, display: "grid", placeItems: "center", color: C.fg }}><ArrowLeft {...sz} /></div>

        <div style={{ position: "absolute", left: 250, top: 12, height: 32, padding: "0 11px", display: "flex", alignItems: "center", gap: 8, borderRadius: 12,
          background: live ? C.primaryA(0.1) : "hsl(0 0% 9% / 0.4)", border: `1px solid ${live ? C.primaryA(0.25) : "hsl(0 0% 14% / 0.6)"}` }}>
          <Bars live={live} frame={s.frame} />
          <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: live ? C.primary : C.mutedFg }}>{live ? "Ao vivo" : "Pronto"}</span>
        </div>

        <Segmented style={{ position: "absolute", left: 380, top: 8 }} active={0} size="sm"
          items={[{ label: "Identificar falantes", icon: <Users {...sz} /> }, { label: "Transcrição contínua", icon: <MessageSquare {...sz} /> }]} />

        {/* Especialidade */}
        <div style={{ position: "absolute", left: 735, top: 12, display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ height: 32, width: 196, borderRadius: 12, display: "flex", alignItems: "center", gap: 8, padding: "0 10px", fontSize: 13,
            background: "hsl(0 0% 9% / 0.6)", border: `1px solid ${s.specGlow ? C.primaryA(0.4 + 0.5 * s.specGlow) : "hsl(0 0% 14% / 0.6)"}`,
            boxShadow: s.specGlow ? `0 0 ${24 * s.specGlow}px ${C.primaryA(0.35 * s.specGlow)}` : "none" }}>
            <Stethoscope width={14} height={14} color={C.mutedFg} />
            <span>Automático</span>
            <ChevronDown width={14} height={14} color={C.mutedFg} style={{ marginLeft: "auto" }} />
          </div>
          {s.detected ? (
            <span style={{ fontSize: 12, color: C.primaryA(0.85), whiteSpace: "nowrap" }}>{s.detected}</span>
          ) : (
            <span style={{ fontSize: 12, color: C.primaryA(0.85), opacity: s.specHint, whiteSpace: "nowrap" }}>detecta pela conversa</span>
          )}
        </div>


        {/* Tempo + controles */}
        <div style={{ position: "absolute", right: 24, top: 9, display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ height: 32, padding: "0 10px", display: "flex", alignItems: "center", gap: 8, borderRadius: 12, fontSize: 13,
            background: live ? C.redA(0.1) : "hsl(0 0% 9% / 0.4)", border: `1px solid ${live ? C.redA(0.3) : "hsl(0 0% 14% / 0.6)"}`, color: live ? "hsl(0 90% 70%)" : C.mutedFg }}>
            {live ? (
              <span style={{ position: "relative", width: 8, height: 8 }}>
                <span style={{ position: "absolute", inset: 0, borderRadius: 99, background: C.red, opacity: 0.75 * (1 - ((s.frame % 30) / 30)), transform: `scale(${1 + ((s.frame % 30) / 30) * 1.4})` }} />
                <span style={{ position: "absolute", inset: 0, borderRadius: 99, background: C.red }} />
              </span>
            ) : <Clock width={13} height={13} />}
            <span style={{ fontFamily: mono, fontVariantNumeric: "tabular-nums" }}>{fmt(s.seconds)}</span>
          </div>
          {!live ? (
            <>
              <Btn kind="outline" style={{ boxShadow: s.sendAudioGlow ? `0 0 0 ${2 * s.sendAudioGlow}px ${C.primaryA(0.7)}, 0 0 30px ${C.primaryA(0.4 * s.sendAudioGlow)}` : undefined }}>
                <FileAudio {...sz} /> Enviar áudio
              </Btn>
              <Btn kind="primary" glow={s.startGlow} style={{ transform: `scale(${1 - s.recBtnPress * 0.05})`, padding: "0 20px" }}>
                <Mic {...sz} /> {s.seconds > 0 ? "Retomar gravação" : "Iniciar gravação"}
              </Btn>
            </>
          ) : (
            <>
              <Btn kind="outline"><Pause {...sz} /> Pausar</Btn>
              <Btn kind="primary" style={{ transform: `scale(${1 - s.finPress * 0.05})`, padding: "0 20px" }}><CheckCircle2 {...sz} /> Finalizar</Btn>
            </>
          )}
        </div>
      </div>

      {/* Faixa ao vivo: falante + fala parcial */}
      {liveH > 0 && (
        <div style={{ position: "absolute", left: 0, right: 0, top: 112, height: liveH, overflow: "hidden", background: "hsl(0 0% 9% / 0.2)", borderBottom: `1px solid hsl(0 0% 14% / 0.4)` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "7px 14px" }}>
            <div style={{ display: "inline-flex", gap: 4, padding: 3, borderRadius: 999, background: "hsl(0 0% 7% / 0.7)", boxShadow: `inset 0 0 0 1px hsl(0 0% 14% / 0.6)` }}>
              {([
                { k: "doctor", label: "Médico", Icon: Stethoscope, n: "1", on: { bg: C.primaryA(0.15), c: C.primary } },
                { k: "patient", label: "Paciente", Icon: User, n: "2", on: { bg: "hsl(217 91% 60% / 0.15)", c: C.blue } },
                { k: "companion", label: "Acompanhante", Icon: Users, n: "3", on: { bg: "hsl(38 92% 50% / 0.15)", c: C.amber } },
              ] as const).map((b) => {
                const on = s.speaker === b.k;
                return (
                  <span key={b.k} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 10px", borderRadius: 999, fontSize: 12, fontWeight: 500,
                    background: on ? b.on.bg : "transparent", color: on ? b.on.c : C.mutedFg }}>
                    <b.Icon width={13} height={13} /> {b.label}
                    <span style={{ fontFamily: mono, fontSize: 9.5, padding: "0 4px", borderRadius: 4, background: "hsl(0 0% 5% / 0.8)", color: C.mutedFg, boxShadow: `inset 0 0 0 1px ${C.border}` }}>{b.n}</span>
                  </span>
                );
              })}
            </div>
            <span style={{ fontSize: 13, fontStyle: "italic", color: "hsl(60 5% 96% / 0.8)" }}>{s.partial >= 0 ? PARTIALS[s.partial] : "• • •  Ouvindo"}</span>
          </div>
        </div>
      )}

      {/* Contexto do atendimento */}
      <div style={{ position: "absolute", left: 0, right: 0, top: ctxTop, height: 48, display: "flex", alignItems: "center", gap: 12, padding: "0 18px", borderBottom: `1px solid hsl(0 0% 14% / 0.4)` }}>
        <div style={{ borderRadius: 14, boxShadow: s.ctxGlow ? `0 0 0 ${2 * s.ctxGlow}px ${C.primaryA(0.6)}, 0 0 28px ${C.primaryA(0.3 * s.ctxGlow)}` : "none" }}>
          <Segmented size="sm" active={["consultorio", "psf", "soap", "emergencia"].indexOf(s.ctx)} items={[
            { label: "Consultório", icon: <Building2 width={14} height={14} /> },
            { label: "PSF", icon: <Users width={14} height={14} /> },
            { label: "SOAP", icon: <ClipboardList width={14} height={14} /> },
            { label: "Emergência", icon: <Siren width={14} height={14} /> },
          ]} />
        </div>
        {s.ctx === "emergencia" && <Segmented size="sm" active={0} items={[{ label: "Rápida" }, { label: "Admissão" }]} />}
        <span style={{ fontSize: 13, color: C.mutedFg }}>{CONTEXT_DESC[s.ctx]}</span>
      </div>

      {/* Painel esquerdo: transcrição */}
      <div style={{ position: "absolute", left: 0, top: mainTop, width: 716, bottom: 900 - footTop, background: C.card, borderRight: `1px solid ${C.border}` }}>
        <div style={{ height: 42, display: "flex", alignItems: "center", gap: 8, padding: "0 16px", borderBottom: `1px solid ${C.border}`, background: "linear-gradient(90deg, hsl(0 0% 9% / 0.5), transparent)" }}>
          <span style={{ fontSize: 14, fontWeight: 600 }}>Transcrição ao Vivo</span>
          {live && <span style={{ width: 8, height: 8, borderRadius: 99, background: C.red, opacity: 0.5 + 0.5 * Math.abs(Math.sin(s.frame / 10)) }} />}
          <span style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, color: C.mutedFg }}><Copy width={14} height={14} /> Copiar</span>
        </div>
        {s.lines <= 0 ? (
          <div style={{ position: "absolute", inset: "42px 0 0 0", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: C.mutedFg, gap: 6 }}>
            <div style={{ width: 64, height: 64, borderRadius: 999, display: "grid", placeItems: "center", background: live ? C.primaryA(0.12) : C.muted }}>
              <Mic width={30} height={30} color={live ? C.primary : C.mutedFg} />
            </div>
            <div style={{ fontSize: 14, marginTop: 6 }}>{live ? "Ouvindo..." : "A transcrição aparecerá aqui..."}</div>
            <div style={{ fontSize: 12 }}>{live ? "Fale próximo ao microfone" : "Inicie a gravação para começar"}</div>
          </div>
        ) : (
          <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
            {LINES.slice(0, Math.ceil(s.lines)).map((l, i) => {
              const p = Math.min(1, s.lines - i);
              const doc = l.who === "doctor";
              return (
                <div key={i} style={{ opacity: p, transform: `translateY(${(1 - p) * 10}px)`, padding: "10px 12px", borderRadius: 10,
                  background: doc ? C.primaryA(0.06) : "hsl(217 91% 60% / 0.06)", borderLeft: `3px solid ${doc ? C.primaryA(0.6) : "hsl(217 91% 60% / 0.6)"}` }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "2px 8px", borderRadius: 999, fontSize: 11.5, fontWeight: 600,
                      background: doc ? C.primaryA(0.15) : "hsl(217 91% 60% / 0.15)", color: doc ? C.primary : C.blue }}>
                      {doc ? <Stethoscope width={12} height={12} /> : <User width={12} height={12} />} {doc ? "Médico" : "Paciente"}
                    </span>
                    <span style={{ fontFamily: mono, fontSize: 11.5, color: C.mutedFg }}>{l.t}</span>
                  </div>
                  <div style={{ marginTop: 7, fontSize: 15, lineHeight: 1.5, color: "hsl(60 5% 96% / 0.9)" }}>{l.text}</div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Painel direito: Anamnese · Clínicus / Prescrição · Prescriptus */}
      <div style={{ position: "absolute", left: 720, right: 0, top: mainTop, bottom: 900 - footTop, background: C.card }}>
        <div style={{ height: 38, display: "grid", gridTemplateColumns: "1fr 1fr", borderBottom: `1px solid ${C.border}`, background: "hsl(0 0% 7% / 0.6)" }}>
          {[{ l: "Anamnese · Clínicus", I: FileText }, { l: "Prescrição · Prescriptus", I: Pill }].map((t, i) => (
            <div key={t.l} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 7, fontSize: 13, fontWeight: 500,
              background: s.tab === i ? C.muted : "transparent", color: s.tab === i ? C.primary : C.mutedFg }}>
              <t.I width={14} height={14} /> {t.l}
              {i === 1 && s.rx > 0 && s.tab === 0 && <span style={{ width: 6, height: 6, borderRadius: 99, background: C.primary }} />}
            </div>
          ))}
        </div>

        {s.tab === 0 ? (
          <>
            <div style={{ height: 42, display: "flex", alignItems: "center", gap: 8, padding: "0 16px", borderBottom: `1px solid ${C.border}`, background: "linear-gradient(90deg, hsl(0 0% 9% / 0.5), transparent)" }}>
              <span style={{ fontSize: 14, fontWeight: 600 }}>Anamnese estruturada</span>
              {s.structuring && (
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "2px 9px", borderRadius: 999, background: C.primaryA(0.1), boxShadow: `inset 0 0 0 1px ${C.primaryA(0.2)}`, color: C.primary, fontSize: 12 }}>
                  <Spinner size={12} /> Estruturando
                </span>
              )}
              <span style={{ marginLeft: "auto", display: "flex", gap: 14, fontSize: 12.5, color: C.mutedFg }}>
                <span style={{ display: "flex", alignItems: "center", gap: 5 }}><Sparkles width={14} height={14} /> Resumo</span>
                <span style={{ display: "flex", alignItems: "center", gap: 5 }}><Send width={14} height={14} /> Enviar</span>
                <span style={{ display: "flex", alignItems: "center", gap: 5 }}><Copy width={14} height={14} /> Copiar</span>
              </span>
            </div>
            <div style={{ height: 4, background: "hsl(0 0% 9% / 0.6)", position: "relative" }}>
              <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${(filledCount / 11) * 100}%`, background: `linear-gradient(90deg, ${C.primaryA(0.7)}, ${C.primary})` }} />
            </div>

            {s.doc > 0 ? (
              <div style={{ margin: 10, borderRadius: 10, border: `1px solid hsl(0 0% 14% / 0.7)`, background: C.card, overflow: "hidden" }}>
                <div style={{ display: "flex", alignItems: "center", padding: "9px 14px", borderBottom: `1px solid hsl(0 0% 14% / 0.6)`, background: "hsl(0 0% 9% / 0.3)" }}>
                  <span style={{ fontSize: 12.5, fontWeight: 600, letterSpacing: "0.06em", color: C.primary, textTransform: "uppercase" }}>Anamnese · Consultório</span>
                  <span style={{ marginLeft: "auto", fontSize: 12, color: C.mutedFg }}>Editar</span>
                </div>
                <div style={{ padding: "12px 16px", fontSize: 13.5, lineHeight: 1.55, whiteSpace: "pre-wrap", color: "hsl(60 5% 96% / 0.9)", height: 470, overflow: "hidden" }}>
                  {docText.split("\n").map((ln, i) => (
                    <div key={i} style={/^[A-ZÁÉÍÓÚÂÊÔÃÕÇ ]{6,}$/.test(ln) ? { fontWeight: 600, color: C.fg, fontSize: 12.5, letterSpacing: "0.04em", marginTop: i ? 2 : 0 } : undefined}>{ln || "\u00a0"}</div>
                  ))}
                </div>
              </div>
            ) : filledCount === 0 && !typingKey ? (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, padding: "90px 40px", color: C.mutedFg }}>
                <div style={{ padding: 14, borderRadius: 999, background: C.muted }}><FileText width={26} height={26} /></div>
                <div style={{ fontSize: 14 }}>A anamnese vai se montando sozinha</div>
                <div style={{ fontSize: 12 }}>Conforme a conversa avança, cada seção aparece aqui</div>
              </div>
            ) : (
              <div style={{ padding: "8px 10px", display: "flex", flexDirection: "column", gap: 2 }}>
                {SECTIONS.map((sec) => {
                  const done = filledKeys.includes(sec.key);
                  const typing = typingKey === sec.key;
                  if (!done && !typing) return null;
                  const val = typing ? sec.value.slice(0, Math.floor(sec.value.length * (s.fields % 1))) : sec.value;
                  return (
                    <div key={sec.key} style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 10px", borderRadius: 8, background: typing ? C.primaryA(0.06) : "transparent" }}>
                      <ChevronRight width={15} height={15} color={C.mutedFg} />
                      <FileText width={15} height={15} color={C.primary} />
                      <span style={{ fontSize: 14, fontWeight: 500, whiteSpace: "nowrap" }}>{sec.label}</span>
                      <span style={{ width: 6, height: 6, borderRadius: 99, background: C.primary, flex: "none" }} />
                      <span style={{ fontSize: 13, color: C.mutedFg, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{val}{typing ? "▍" : ""}</span>
                    </div>
                  );
                })}
                <div style={{ marginTop: 8, paddingTop: 8, borderTop: `1px solid ${C.border}` }}>
                  <div style={{ fontSize: 12, color: C.mutedFg, padding: "2px 10px" }}>Ainda sem informação</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 4, padding: "6px 10px" }}>
                    {SECTIONS.filter((x) => !filledKeys.includes(x.key) && x.key !== typingKey).map((x) => (
                      <span key={x.key} style={{ fontSize: 12, padding: "3px 8px", borderRadius: 5, color: C.mutedFg, background: "hsl(0 0% 9% / 0.3)" }}>{x.label}</span>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          <div style={{ padding: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: C.amber, padding: "8px 12px", borderRadius: 8, background: "hsl(38 92% 50% / 0.08)", boxShadow: "inset 0 0 0 1px hsl(38 92% 50% / 0.25)" }}>
              <Sparkles width={14} height={14} /> Sugestão do Prescriptus · revise antes de prescrever
            </div>
            <div style={{ marginTop: 12, borderRadius: 10, border: `1px solid ${C.border}`, padding: "14px 18px" }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, letterSpacing: "0.06em", color: C.primary }}>RECEITA SIMPLES · USO ORAL</div>
              {RX.map((r, i) => {
                const p = Math.max(0, Math.min(1, s.rx * RX.length - i));
                return (
                  <div key={r.n} style={{ marginTop: 14, opacity: p, transform: `translateY(${(1 - p) * 8}px)` }}>
                    <div style={{ fontSize: 15, fontWeight: 600 }}>{r.n}. {r.drug}</div>
                    <div style={{ fontSize: 13.5, color: C.mutedFg, marginTop: 3 }}>{r.how}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Faixa de revisão final */}
      {s.finalizing > 0 && (
        <div style={{ position: "absolute", left: 0, right: 0, top: ctxTop, height: 40 * s.finalizing, overflow: "hidden", display: "flex", alignItems: "center", gap: 10, padding: "0 18px",
          background: "hsl(0 0% 9%)", borderBottom: `1px solid ${C.border}`, fontSize: 13, color: C.mutedFg, zIndex: 3 }}>
          <Spinner size={14} /> Revisão final do áudio em andamento…
        </div>
      )}

      {/* Rodapé de fluxo */}
      <div style={{ position: "absolute", left: 0, right: 0, top: footTop, height: 56, display: "flex", alignItems: "center", gap: 8, padding: "0 16px", background: "hsl(0 0% 7% / 0.8)", borderTop: `1px solid hsl(0 0% 14% / 0.6)` }}>
        <FlowChip label={live ? "Gravando" : LINES.length && s.lines > 0 ? `Transcrição · ${Math.ceil(s.lines)}` : "Gravação"} state={live ? "active" : s.lines > 0 ? "done" : "idle"}
          icon={live ? <Spinner size={12} color={C.fg} /> : s.lines > 0 ? <CheckCircle2 width={12} height={12} /> : undefined} />
        <span style={{ color: "hsl(60 3% 58% / 0.4)" }}>›</span>
        <FlowChip label={`Anamnese · ${s.doc > 0 ? 7 : filledCount}/11`} state={s.structuring ? "active" : filledCount > 0 ? "done" : "idle"}
          icon={s.structuring ? <Spinner size={12} color={C.fg} /> : filledCount > 0 ? <CheckCircle2 width={12} height={12} /> : undefined} />
        <span style={{ color: "hsl(60 3% 58% / 0.4)" }}>›</span>
        <FlowChip label={s.saved ? "Caso salvo" : "Salvar caso"} state={s.saved ? "done" : "idle"} icon={s.saved ? <CheckCircle2 width={12} height={12} /> : undefined} />

        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 6 }}>
          {live ? (
            <span style={{ fontSize: 13, color: C.mutedFg }}>Fale normalmente — toque em Finalizar quando a consulta terminar.</span>
          ) : s.lines <= 0 ? (
            <span style={{ fontSize: 13, color: C.mutedFg }}>Inicie a gravação ou envie um áudio já gravado da consulta.</span>
          ) : (
            <>
              <Btn kind="ghost" style={{ height: 34, borderRadius: 999, fontSize: 13 }}><FileText width={14} height={14} /> Atualizar anamnese</Btn>
              <Btn kind="ghost" style={{ height: 34, borderRadius: 999, fontSize: 13, background: s.copied ? C.primaryA(0.12) : "transparent", color: s.copied ? C.primary : C.fg }}>
                {s.copied ? <Check width={14} height={14} /> : <Copy width={14} height={14} />} {s.copied ? "Copiado" : "Copiar anamnese"}
              </Btn>
              <Btn kind="ghost" style={{ height: 34, borderRadius: 999, fontSize: 13, background: C.primaryA(0.12 * s.sentFlash), color: s.sentFlash > 0.3 ? C.primary : C.fg }}>
                <Send width={14} height={14} /> Enviar ao Clínicus
              </Btn>
              <Btn kind="primary" style={{ height: 34, borderRadius: 999, fontSize: 13, padding: "0 18px", transform: `scale(${1 - s.savePress * 0.05})` }}>
                <Save width={14} height={14} /> {s.saved ? "Caso salvo" : "Concluir e salvar"}
              </Btn>
            </>
          )}
        </div>
      </div>

      {/* Envio de áudio gravado */}
      {s.upload >= 0 && (
        <div style={{ position: "absolute", right: 24, top: 120, width: 380, padding: 16, borderRadius: 14, background: C.popover, border: `1px solid ${C.border}`, boxShadow: "0 24px 48px -16px rgb(0 0 0 / 0.7)", zIndex: 6,
          opacity: Math.min(1, s.upload * 6), transform: `translateY(${(1 - Math.min(1, s.upload * 6)) * -10}px)` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 38, height: 38, borderRadius: 10, display: "grid", placeItems: "center", background: C.primaryA(0.12), color: C.primary }}><FileAudio width={18} height={18} /></div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>consulta-gravada.m4a</div>
              <div style={{ fontSize: 12, color: C.mutedFg }}>{s.upload < 1 ? "Enviando e transcrevendo…" : "Pronto: transcrição carregada"}</div>
            </div>
            {s.upload >= 1 && <CheckCircle2 width={18} height={18} color={C.primary} style={{ marginLeft: "auto" }} />}
          </div>
          <div style={{ marginTop: 12, height: 5, borderRadius: 99, background: C.muted, overflow: "hidden" }}>
            <div style={{ width: `${Math.min(1, s.upload) * 100}%`, height: "100%", background: C.primary }} />
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};

// Coordenadas (janela 1600×900) dos alvos do cursor
export const T = {
  iniciar: { x: 1488, y: 84 },
  enviarAudio: { x: 1322, y: 84 },
  finalizar: { x: 1518, y: 84 },
  especialidade: { x: 833, y: 84 },
  copiar: { x: 1194, y: 872 },
  clinicus: { x: 1352, y: 872 },
  salvar: { x: 1508, y: 872 },
  abaPrescricao: { x: 1380, y: 0 },
};
