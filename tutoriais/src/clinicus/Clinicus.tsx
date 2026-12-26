import React from "react";
import { ClipboardList, FileDown, GraduationCap, Stethoscope } from "lucide-react";
import { ProVideo, between, press, ramp, sec, sweep, typed, totalOf, type ProSpec } from "../pro/ProVideo";
import { composerIcons, layoutControls, menuItemPos, msgLayout, type Block, type Ctl, type ProState } from "../pro/ProChat";
import type { CursorKey } from "../ui/stage";
import { WORDS } from "./words";

// Contextos, tipos, finalidades, destinos e estilos reais do Clínicus (src/components/AgentChat.tsx,
// src/lib/clinicusProfessor.ts, agent-chat). Caso fictício.
const CONTEXTS = [
  "Consultório", "PSF · Medicina de Família", "Modelo SOAP", "Enfermaria / Clínica Médica", "Emergência · Avaliação Inicial", "Emergência · Admissão Completa",
  "UTI · Admissão (Paciente Crítico)", "UTI · Evolução / Plantão", "UTI · Evolução (Modelo Institucional)", "Desfecho · Sumário de Alta", "Desfecho · Óbito",
];
const TYPES = ["Relatório médico", "Passagem de caso", "Relatório de internação"];
const PURPOSES = ["Finalidade geral", "Justificar exame", "Justificar internação", "Justificar medicação / alto custo", "Convênio / perícia", "Encaminhamento"];
const DESTS = [
  "Sem especialidade definida", "Clínica Médica", "Cardiologia", "Neurologia", "Neurocirurgia", "Cirurgia Geral", "Infectologia", "Nefrologia", "Hematologia", "Ortopedia",
  "Terapia Intensiva (UTI)", "Plantão seguinte (mesmo setor)",
];
const STYLES = ["Formal", "Descontraído", "Metafórico", "Uma linha", "Contador de histórias"];

const CTX_T = [7.32, 8.33, 8.74, 9.79, 10.72, 11.66, 12.1, 12.56, 13.53, 14.17, 15.56];
const TYPE_T = [25.7, 26.7, 27.86];
const PURP_T = [32.2, 33.33, 34.08, 35.69, 36.47]; // itens 1..5
const DEST_T = [40.25, 41.1, 41.77]; // itens 2, 10, 11
const DEST_I = [2, 10, 11];
const STYLE_T = [46.6, 46.95, 47.25, 47.5, 47.8];

const T = {
  anam: 5.3, ctxOpen: 6.3, ctxClose: 16.05, mic: 16.37, micOff: 18.0, send: 18.3,
  rel: 23.95, typeOpen: 25.0, typeClose: 28.9, purpOpen: 30.4, purpClose: 37.3, type2Open: 38.0, type2Close: 38.6, destOpen: 39.4, destClose: 42.8,
  prof: 43.93, styleOpen: 45.3, styleClose: 48.8, back: 49.3, bulb: 50.96, sheetClose: 56.8, comp: 58.03, compPick: 61.6,
};

const DICT = "masc 58a, dor no peito há 2h, em aperto, irradia p/ braço esq, sudorese. HAS, tabagista, pai com IAM. PA 160x100, FC 98, SpO2 96%";
const ANAM: Block[] = [
  { h: "Identificação", lines: [{ t: "Masculino, 58 anos." }] },
  { h: "Queixa principal", lines: [{ t: "Dor torácica há 2 horas." }] },
  { h: "História da doença atual", lines: [{ t: "Dor torácica em aperto, iniciada há 2 horas, com irradiação para o membro superior esquerdo, associada a sudorese." }] },
  { h: "Antecedentes", k: "ant", lines: [{ t: "- Hipertensão arterial sistêmica" }, { t: "- Tabagismo" }, { t: "- Antecedente familiar: pai com IAM" }] },
  { h: "Exame físico", lines: [{ t: "PA 160x100 mmHg · FC 98 bpm · SpO2 96% em ar ambiente." }] },
  { h: "Hipóteses diagnósticas", k: "hd", lines: [{ t: "1. Síndrome coronariana aguda" }, { t: "2. Crise hipertensiva" }] },
];
const SHORT: Block[] = [
  { h: "Emergência · resumo (25%)", lines: [{ t: "Masc, 58a, HAS e tabagista, dor torácica em aperto há 2h com irradiação para MSE e sudorese. PA 160x100, FC 98, SpO2 96%. HD: SCA; crise hipertensiva." }] },
];
const SUGGEST: Block[] = [
  { h: "LACUNAS DA HISTÓRIA", k: "lac", lines: [{ t: "Fatores de melhora/piora, dispneia, uso de medicações e alergias não foram descritos." }] },
  { h: "DADOS OBJETIVOS AUSENTES", lines: [{ t: "ECG, troponina e ausculta cardíaca e pulmonar." }] },
  { h: "HIPÓTESES DIAGNÓSTICAS (SUSTENTA / FALTA)", lines: [{ t: "SCA — sustenta: dor típica e fatores de risco; falta: ECG e troponina." }] },
  { h: "RED FLAGS A AFASTAR", k: "red", lines: [{ t: "Dissecção de aorta (comparar PA nos dois braços) e TEP." }] },
  { h: "SUGESTÕES DE CONDUTA E INVESTIGAÇÃO", k: "sug", lines: [{ t: "ECG em até 10 minutos, troponina seriada e radiografia de tórax." }] },
  { h: "COMO MELHORAR O REGISTRO", lines: [{ t: "Registrar horário exato do início da dor e escala de intensidade." }] },
];

type Mode = "anam" | "rel" | "prof" | "none";
const modeAt = (t: number): Mode => (t >= T.back ? "anam" : t >= T.prof ? "prof" : t >= T.rel ? "rel" : t >= T.anam ? "anam" : "none");
const typeAt = (t: number) => (t >= T.type2Close ? 1 : 0);

const state = (t: number, v: boolean, frame: number): ProState => {
  const mode = modeAt(t);
  const ty = typeAt(t);
  const controls: Ctl[] = [
    { id: "anam", kind: "toggle", label: "Anamnese", icon: FileDown, on: mode === "anam" },
    ...(mode === "anam" ? [{ id: "ctx", kind: "select", label: "Contexto", value: CONTEXTS[t >= T.ctxClose ? 4 : 0] } as Ctl] : []),
    { id: "rel", kind: "toggle", label: "Relatório", icon: ClipboardList, on: mode === "rel" },
    ...(mode === "rel" ? [
      { id: "type", kind: "select", label: "Tipo", value: TYPES[ty] } as Ctl,
      ty === 0 ? { id: "purp", kind: "select", label: "Finalidade", value: PURPOSES[t >= T.purpClose ? 1 : 0] } as Ctl : { id: "dest", kind: "select", label: "Destino", value: DESTS[t >= T.destClose ? 11 : 0] } as Ctl,
    ] : []),
    { id: "prof", kind: "toggle", label: "Professor", icon: GraduationCap, on: mode === "prof" },
    ...(mode === "prof" ? [{ id: "style", kind: "select", label: "Estilo", value: STYLES[t >= T.styleClose ? 4 : 0] } as Ctl] : []),
  ];
  const win = (a: number, b: number) => between(t, a, b, 0.15);
  const menu = t >= T.ctxOpen && t < T.ctxClose + 0.15 ? { anchor: "ctx", items: CONTEXTS, hi: t >= T.ctxClose - 0.35 ? 4 : sweep(t, CTX_T, 99), selected: 0, p: win(T.ctxOpen, T.ctxClose + 0.15) }
    : t >= T.typeOpen && t < T.typeClose + 0.15 ? { anchor: "type", items: TYPES, hi: t >= T.typeClose - 0.35 ? 0 : sweep(t, TYPE_T, 99), selected: 0, p: win(T.typeOpen, T.typeClose + 0.15) }
      : t >= T.purpOpen && t < T.purpClose + 0.15 ? { anchor: "purp", items: PURPOSES, hi: t >= T.purpClose - 0.35 ? 1 : sweep(t, PURP_T, 99) + 1 || -1, selected: 0, p: win(T.purpOpen, T.purpClose + 0.15) }
        : t >= T.type2Open && t < T.type2Close + 0.15 ? { anchor: "type", items: TYPES, hi: 1, selected: 0, p: win(T.type2Open, T.type2Close + 0.15) }
          : t >= T.destOpen && t < T.destClose + 0.15 ? { anchor: "dest", items: DESTS, hi: t >= T.destClose - 0.35 ? 11 : (DEST_I[sweep(t, DEST_T, 99)] ?? -1), selected: 0, p: win(T.destOpen, T.destClose + 0.15) }
            : t >= T.styleOpen && t < T.styleClose + 0.15 ? { anchor: "style", items: STYLES, hi: t >= T.styleClose - 0.35 ? 4 : sweep(t, STYLE_T, 99), selected: 0, p: win(T.styleOpen, T.styleClose + 0.15) }
              : undefined;
  const glow: Record<string, number> = {
    anam: between(t, 3.5, 4.0) + between(t, 5.1, 5.6), rel: between(t, 3.8, 4.3) + between(t, 23.7, 24.3), prof: between(t, 4.1, 4.65) + between(t, 43.7, 44.3),
  };
  const prs: Record<string, number> = {
    anam: press(t, T.anam) + press(t, T.back), rel: press(t, T.rel), prof: press(t, T.prof),
    ctx: press(t, T.ctxOpen), type: press(t, T.typeOpen) + press(t, T.type2Open), purp: press(t, T.purpOpen), dest: press(t, T.destOpen), style: press(t, T.styleOpen),
  };
  const base = {
    frame, title: "Clínicus", description: "Sua anamnese pronta", icon: Stethoscope, controls, menu, glow, press: prs,
    bulb: { press: press(t, T.bulb), glow: between(t, 50.4, 51.4) }, compress: { press: press(t, T.comp), glow: between(t, 57.6, 58.4), open: between(t, T.comp + 0.05, T.compPick + 0.3, 0.12), hi: sweep(t, [59.24, 60.17, 60.87], 99) },
  };
  const placeholder = mode === "prof" ? "Qual doença, sintoma ou síndrome está em discussão?" : "Estruture anamneses e histórias clínicas de forma clara e organizada...";

  // Conversa de anamnese (no começo e de novo para as sugestões e o comprimir)
  const firstConv = t < T.rel - 0.3;
  if (firstConv || t >= T.back) {
    const sent = t >= T.send;
    const short = t >= T.compPick + 0.35;
    const back = t >= T.back;
    return {
      ...base,
      empty: firstConv ? { title: "Às ordens, doutor(a). O caso é seu, a digitação é minha.", subtitle: "Pode falar livre — sintomas soltos, exame físico, áudio do plantão.", p: 1 - ramp(t, T.send, 0.2) } : undefined,
      user: sent ? { text: DICT, p: back ? ramp(t, T.back, 0.2) : ramp(t, T.send, 0.25) } : undefined,
      thinking: firstConv ? between(t, T.send + 0.05, T.send + 0.45, 0.1) : between(t, T.compPick + 0.3, T.compPick + 0.45, 0.05),
      resp: sent && t >= T.send + 0.45 ? {
        blocks: short ? SHORT : ANAM,
        reveal: short ? ramp(t, T.compPick + 0.4, 0.2) : back ? 1 : ramp(t, T.send + 0.45, 1.3),
        p: back && !short ? ramp(t, T.back, 0.2) : 1,
        hi: { hd: between(t, 20.1, 21.5), ant: between(t, 21.5, 23.2) },
      } : undefined,
      composer: { text: sent ? "" : typed(DICT, t, 16.5, 17.9), caret: !sent && t > 16.4, mic: between(t, T.mic, T.micOff, 0.1), sendPress: press(t, T.send), placeholder },
      sheet: back ? { title: "Sugestões para o caso", blocks: SUGGEST, p: between(t, T.bulb + 0.15, T.sheetClose + 0.3, 0.3), hi: { lac: between(t, 51.9, 54.7), red: between(t, 54.8, 55.6), sug: between(t, 55.65, 56.8) }, footer: "SUGESTÕES DE APOIO — A DECISÃO FINAL É DO MÉDICO ASSISTENTE." } : undefined,
    };
  }
  // Relatório e Professor: tela inicial do modo
  const prof = mode === "prof";
  return {
    ...base,
    empty: prof
      ? { title: "Qual diagnóstico vamos entender hoje?", subtitle: "Qual doença, sintoma ou síndrome está em discussão?", p: ramp(t, T.prof, 0.25) }
      : { title: "Às ordens, doutor(a). O caso é seu, a digitação é minha.", subtitle: "Relatório médico, passagem de caso ou relatório de internação.", p: ramp(t, T.rel - 0.3, 0.3) * (1 - ramp(t, T.prof - 0.2, 0.2)) },
    composer: { text: "", placeholder },
  };
};

const cursor = (v: boolean): CursorKey[] => {
  const I = composerIcons(v, { bulb: {}, compress: {} });
  const ctl = (at: number, id: string, click = true) => { const p = layoutControls(state(at, v, 0).controls, v).pos[id]; return { at: sec(at), x: p.cx, y: p.cy, click }; };
  const item = (at: number, anchor: string, n: number, i: number, click = false) => { const p = menuItemPos(state(at, v, 0), anchor, n, i, v); return { at: sec(at), x: p.x, y: p.y, click }; };
  const copy = msgLayout(state(62.4, v, 0), v).copy;
  void copy;
  const compY = I.compress.y - 18 - 8 - 150 + 10 + 18 + 16;
  return [
    { at: sec(3.4), x: v ? 500 : 900, y: v ? 500 : 520 },
    ctl(4.0, "anam", false), ctl(4.3, "rel", false), ctl(4.6, "prof", false),
    ctl(T.anam, "anam"), ctl(T.ctxOpen, "ctx"),
    ...CTX_T.map((at, i) => item(at, "ctx", CONTEXTS.length, i)),
    item(T.ctxClose - 0.1, "ctx", CONTEXTS.length, 4, true),
    { at: sec(T.mic), x: I.mic.x, y: I.mic.y, click: true },
    { at: sec(T.send), x: I.send.x, y: I.send.y, click: true },
    { at: sec(21.0), x: v ? 600 : 1200, y: v ? 450 : 520 },
    ctl(T.rel, "rel"), ctl(T.typeOpen, "type"),
    ...TYPE_T.map((at, i) => item(at, "type", TYPES.length, i)),
    item(T.typeClose - 0.1, "type", TYPES.length, 0, true),
    ctl(T.purpOpen, "purp"),
    ...PURP_T.map((at, i) => item(at, "purp", PURPOSES.length, i + 1)),
    item(T.purpClose - 0.1, "purp", PURPOSES.length, 1, true),
    ctl(T.type2Open, "type"), item(T.type2Close - 0.05, "type", TYPES.length, 1, true),
    ctl(T.destOpen, "dest"),
    ...DEST_T.map((at, i) => item(at, "dest", DESTS.length, DEST_I[i])),
    item(T.destClose - 0.1, "dest", DESTS.length, 11, true),
    ctl(T.prof, "prof"), ctl(T.styleOpen, "style"),
    ...STYLE_T.map((at, i) => item(at, "style", STYLES.length, i)),
    item(T.styleClose - 0.1, "style", STYLES.length, 4, true),
    ctl(T.back, "anam"),
    { at: sec(T.bulb), x: I.bulb.x, y: I.bulb.y, click: true },
    { at: sec(54.0), x: v ? 600 : 1200, y: v ? 600 : 500 },
    { at: sec(T.comp), x: I.compress.x, y: I.compress.y, click: true },
    { at: sec(59.24), x: I.compress.x + 60, y: compY },
    { at: sec(60.17), x: I.compress.x + 60, y: compY + 32 },
    { at: sec(60.87), x: I.compress.x + 60, y: compY + 64 },
    { at: sec(T.compPick), x: I.compress.x + 60, y: compY + 64, click: true },
  ];
};

const shots = (v: boolean) => v ? [
  { at: sec(3.4), x: 410, y: 600, s: 1.2 },
] : [
  { at: sec(3.4), x: 800, y: 450, s: 1.0 },
  { at: sec(5.0), x: 560, y: 600, s: 1.3, dur: 22 },
  { at: sec(18.6), x: 800, y: 420, s: 1.15, dur: 24 },
  { at: sec(23.6), x: 640, y: 600, s: 1.3, dur: 22 },
  { at: sec(T.back), x: 800, y: 450, s: 1.0, dur: 18 },
  { at: sec(57.4), x: 560, y: 600, s: 1.3, dur: 20 },
  { at: sec(61.9), x: 800, y: 380, s: 1.2, dur: 18 },
];

export const CLINICUS: ProSpec = {
  n: "04", title: "Clínicus", tagline: "O assistente que escreve por você.", tagline2: "Anamnese, Relatório e Professor.", icon: Stethoscope,
  audio: "audio/clinicus-narracao.mp3", words: WORDS, voiceEnd: 66.3, chatFrom: 3.35, outroAt: 62.55,
  outro: { kicker: "CLÍNICUS", l1: "O caso é seu.", l2: "A digitação é dele." },
  state, shots, cursor,
  steps: [
    { n: "01", title: "Anamnese · 11 contextos", at: 4.9, until: 23.4 },
    { n: "02", title: "Relatório · tipo e finalidade", at: 23.5, until: 37.7 },
    { n: "03", title: "Passagem de caso · destino", at: 37.8, until: 43.2 },
    { n: "04", title: "Professor · 5 estilos", at: 43.3, until: 49.3 },
    { n: "05", title: "Sugestões para o caso", at: 49.4, until: 57.1 },
    { n: "06", title: "Comprimir o texto", at: 57.2, until: 62.5 },
  ],
  sfx: [
    [4.0, "pop", 0.35], [4.3, "pop", 0.35], [4.6, "pop", 0.35],
    [T.anam, "click"], [T.ctxOpen, "click"], [T.ctxOpen + 0.05, "pop", 0.45], ...CTX_T.map((at) => [at, "key1", 0.3] as [number, string, number]), [T.ctxClose - 0.1, "click"],
    [T.mic, "rec", 0.7], ...Array.from({ length: 12 }, (_, i) => [16.5 + i * 0.11, `key${i % 3}`, 0.3] as [number, string, number]), [T.send, "click"], [T.send + 0.45, "whoosh", 0.45], [20.1, "success", 0.5],
    [T.rel, "click"], [T.typeOpen, "click"], [T.typeOpen + 0.05, "pop", 0.45], ...TYPE_T.map((at) => [at, "key1", 0.3] as [number, string, number]), [T.typeClose - 0.1, "click"],
    [T.purpOpen, "click"], [T.purpOpen + 0.05, "pop", 0.45], ...PURP_T.map((at) => [at, "key1", 0.3] as [number, string, number]), [T.purpClose - 0.1, "click"],
    [T.type2Open, "click"], [T.type2Close - 0.05, "click"], [T.destOpen, "click"], [T.destOpen + 0.05, "pop", 0.45], ...DEST_T.map((at) => [at, "key1", 0.3] as [number, string, number]), [T.destClose - 0.1, "click"],
    [T.prof, "click"], [T.styleOpen, "click"], [T.styleOpen + 0.05, "pop", 0.45], ...STYLE_T.map((at) => [at, "key1", 0.3] as [number, string, number]), [T.styleClose - 0.1, "click"],
    [T.back, "click"], [T.bulb, "click"], [T.bulb + 0.15, "whoosh", 0.5], [T.sheetClose, "whoosh", 0.35],
    [T.comp, "click"], [T.comp + 0.05, "pop", 0.45], [59.24, "key1", 0.3], [60.17, "key1", 0.3], [60.87, "key1", 0.3], [T.compPick, "click"], [T.compPick + 0.45, "success", 0.5],
  ],
};

export const TOTAL_CLINICUS = totalOf(CLINICUS);
export const Clinicus: React.FC = () => <ProVideo spec={CLINICUS} />;
