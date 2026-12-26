import React from "react";
import { AlertTriangle, Clock, FlaskConical, Lightbulb, Minimize2, ScanLine, SeparatorVertical, Stethoscope } from "lucide-react";
import { ProVideo, between, press, ramp, sec, typed, totalOf, type ProSpec } from "../pro/ProVideo";
import { composerIcons, layoutControls, msgLayout, type Block, type Ctl, type ProState } from "../pro/ProChat";
import type { CursorKey } from "../ui/stage";
import { WORDS } from "./words";

// Opções reais do Examinus em src/components/AgentChat.tsx (OutputControl) e nos prompts de supabase/functions/agent-chat.
// Casos fictícios.
const LAB = "Hb 9,8 Ht 29 Leuco 16400 Plaq 245 mil Cr 1,9 Ur 78 Na 134 K 4,1 PCR 14";
const CASE = "Fem 34a, dor em fossa ilíaca direita há 12h, febre 38 °C, náuseas.";
const PANEL = "Painel de tireoide";
const ASK = "Enterotomografia: o que é, preparo e contraindicações?";

const labBlocks = (f: { pipe: boolean; time: boolean; alt: boolean; imp: boolean; comp: boolean }): Block[] => {
  const hm = [
    { t: "Hb 9,8 g/dL ↓", up: true }, { t: "Ht 29% ↓", up: true }, { t: "Leucócitos 16.400 ↑", up: true }, { t: "Plaquetas 245 mil", up: false },
  ];
  const bq = [{ t: "Cr 1,9 ↑", up: true }, { t: "Ur 78 ↑", up: true }, { t: "Na 134 ↓", up: true }, { t: "K 4,1", up: false }, { t: "PCR 14 mg/dL ↑", up: true }];
  const pick = (a: typeof hm) => a.filter((x) => !f.alt || x.up).map((x) => x.t.replace(" mg/dL", f.comp ? "" : " mg/dL").replace(" g/dL", f.comp ? "" : " g/dL"));
  const pre = f.time ? "24/12 06:10 · " : "";
  const out: Block[] = f.pipe
    ? [{ h: "Resultados", k: "res", lines: [{ t: pre + [...pick(hm), ...pick(bq)].join(" | "), k: "alt", tone: "up" }] }]
    : [
      { h: "Hemograma", k: "res", lines: [{ t: pre + pick(hm).join(" · "), k: "alt", tone: "up" }] },
      { h: "Bioquímica e inflamatórios", lines: [{ t: pre + pick(bq).join(" · "), k: "alt", tone: "up" }] },
    ];
  if (f.imp) out.push({ h: "Impressão clínica", k: "imp", lines: [{ t: "Anemia, leucocitose e PCR elevada sugerem processo infeccioso. Creatinina elevada: comparar com o valor basal." }] });
  return out;
};

const CONSULT: Block[] = [
  { h: "Síntese do caso", lines: [{ t: "Mulher, 34 anos, dor em fossa ilíaca direita há 12 h, febre e náuseas." }] },
  { h: "Exames obrigatórios", k: "obr", lines: [
    { t: "- Beta-hCG — afastar gestação ectópica antes da imagem" },
    { t: "- Hemograma e PCR — resposta inflamatória" },
    { t: "- Ultrassonografia de abdome e pelve — apendicite e causas ginecológicas" },
  ] },
  { h: "Pode-se dispensar", k: "disp", lines: [{ t: "- Radiografia de abdome — não muda a conduta na suspeita de apendicite" }] },
  { h: "Ordem prática no plantão", k: "ord", lines: [{ t: "Beta-hCG e laboratório → ultrassonografia → tomografia se a USG for inconclusiva" }] },
];

const EXAM: Block[] = [
  { h: "O que é", k: "oq", lines: [{ t: "Tomografia do abdome com as alças distendidas por contraste oral, para estudar o intestino delgado." }] },
  { h: "Preparo", k: "prep", lines: [{ t: "Jejum de 4 a 6 h; contraste oral (manitol ou PEG) cerca de 1 h antes do exame." }] },
  { h: "Contraindicações e cuidados", k: "ci", lines: [
    { t: "- Reação grave prévia a contraste iodado" },
    { t: "- TFG < 30: discutir risco-benefício e hidratação", k: "renal" },
    { t: "- Gestação: preferir enterorressonância" },
  ] },
];

const RX: Block[] = [
  { h: "Técnica e qualidade", k: "tec", lines: [{ t: "Incidências PA e perfil, boa inspiração, discreta rotação." }] },
  { h: "Achados", k: "ach", lines: [{ t: "Opacidade alveolar em lobo inferior direito, com broncograma aéreo. Seios costofrênicos livres." }] },
  { h: "Impressão", k: "imp", lines: [{ t: "1. Consolidação em lobo inferior direito, compatível com pneumonia no contexto clínico." }] },
  { h: "Achados críticos", k: "crit", lines: [{ t: "Não identificado." }] },
  { h: "Confiança", k: "conf", lines: [{ t: "MODERADA — achado típico, sem exame prévio para comparação." }] },
];

const T = { pipe: 12.6, time: 14.25, alt: 15.75, imp: 16.85, comp: 18.4, consult: 21.3, interp: 39.0 };

const state = (t: number, v: boolean, frame: number): ProState => {
  const consult = t >= T.consult && t < T.interp;
  const interp = t >= T.interp;
  const fl = { pipe: t >= T.pipe, time: t >= T.time, alt: t >= T.alt, imp: t >= T.imp, comp: t >= T.comp };
  const controls: Ctl[] = [
    { id: "consult", kind: "output", label: "Consultor", icon: Lightbulb, tone: "violet", on: consult },
    { id: "interp", kind: "output", label: "Interpretador", icon: ScanLine, tone: "cyan", on: interp },
    ...(!consult && !interp ? [
      { id: "pipe", kind: "output", label: "Separar com |", icon: SeparatorVertical, tone: "primary", on: fl.pipe, divider: true },
      { id: "time", kind: "output", label: "Incluir horário", icon: Clock, tone: "primary", on: fl.time },
      { id: "alt", kind: "output", label: "Só alterados", icon: AlertTriangle, tone: "amber", on: fl.alt, divider: true },
      { id: "imp", kind: "output", label: "Impressão clínica", icon: Stethoscope, tone: "blue", on: fl.imp },
      { id: "comp", kind: "output", label: "Compacto", icon: Minimize2, tone: "green", on: fl.comp },
    ] as Ctl[] : []),
  ];
  const glow: Record<string, number> = {
    pipe: between(t, 12.4, 13.7), time: between(t, 13.9, 15.3), alt: between(t, 15.5, 16.6), imp: between(t, 16.6, 17.7), comp: between(t, 18.1, 19.0),
    consult: between(t, 21.0, 22.9), interp: between(t, 38.7, 41.0),
  };
  const prs: Record<string, number> = { pipe: press(t, T.pipe), time: press(t, T.time), alt: press(t, T.alt), imp: press(t, T.imp), comp: press(t, T.comp), consult: press(t, T.consult), interp: press(t, T.interp) };
  const base = { frame, title: "Examinus", description: "Resuma exames em segundos", icon: FlaskConical, controls, glow, press: prs };

  // 1) Laboratório
  if (t < 24.55) {
    const sent = t >= 6.95;
    return {
      ...base,
      empty: { title: "Laboratório e imagem na mesa. Pode mandar.", subtitle: "Cole resultados, envie PDF ou foto — laboratoriais ou laudos de imagem (TC, RM, USG, RX). Devolvo em segundos só o que está alterado e muda a sua conduta.", p: 1 - ramp(t, 6.95, 0.2) },
      user: sent ? { text: LAB, attach: "laboratorio_24-12.pdf", p: ramp(t, 6.95, 0.25) } : undefined,
      thinking: between(t, 7.05, 7.5, 0.1),
      resp: t >= 7.5 ? { blocks: labBlocks(fl), reveal: ramp(t, 7.5, 1.4), hi: { alt: between(t, 8.8, 10.3, 0.25) + 0 * 0, res: 0, imp: between(t, 16.9, 18.2) }, copyHover: between(t, 19.3, 20.6), copied: between(t, 19.85, 21.0, 0.05) } : undefined,
      composer: {
        text: consult ? typed(CASE, t, 23.5, 24.4) : sent ? "" : typed(LAB, t, 3.45, 3.75), caret: (!sent && t > 3.4) || (consult && t > 23.4), sendPress: press(t, 6.95) + press(t, 24.5),
        placeholder: consult ? "Peça um painel ou cole um caso" : "Cole os resultados dos exames...", attach: !sent && t >= 5.0 ? "laboratorio_24-12.pdf" : undefined,
      },
    };
  }
  // 2) Consultor: caso clínico e exame pouco conhecido
  if (t < T.interp + 6.15) {
    const second = t >= 32.8;
    const interpPhase = t >= T.interp;
    return {
      ...base,
      user: { text: second ? ASK : CASE, p: second ? ramp(t, 32.8, 0.25) : ramp(t, 24.55, 0.25) },
      thinking: second ? between(t, 32.85, 33.2, 0.1) : between(t, 24.6, 25.0, 0.1),
      resp: second
        ? (t >= 33.2 ? { blocks: EXAM, reveal: ramp(t, 33.2, 0.8), hi: { oq: between(t, 33.6, 34.25), prep: between(t, 34.3, 35.1), ci: between(t, 35.2, 38.3), renal: between(t, 36.6, 38.3) } } : undefined)
        : (t >= 25.0 ? { blocks: CONSULT, reveal: ramp(t, 25.0, 0.9), hi: { obr: between(t, 25.85, 27.3), disp: between(t, 27.4, 28.3), ord: between(t, 28.35, 29.9) } } : undefined),
      composer: {
        text: interpPhase ? typed("Febre e tosse há 4 dias.", t, 44.4, 44.95) : t >= 32.8 ? "" : t >= 31.15 ? typed(ASK, t, 31.2, 32.55) : t >= 29.95 ? typed(PANEL, t, 29.95, 30.55) : "",
        caret: (t > 29.9 && t < 32.8) || (interpPhase && t > 44.3), sendPress: press(t, 32.75) + press(t, 45.15),
        placeholder: interpPhase ? "Envie a radiografia e conte o contexto clínico…" : "Peça um painel ou cole um caso",
      },
      modality: interpPhase ? { active: t >= 42.64 && t < 43.25 ? 1 : 0, hint: t >= 42.64 && t < 43.25 ? "Segunda leitura de eletrocardiograma a partir do traçado original." : "Segunda leitura de radiografia de tórax ou de abdome a partir da imagem original.", glow: between(t, 41.5, 43.4) } : undefined,
      thumbs: interpPhase && t < 45.15 ? [{ kind: "rx", name: "rx_torax_pa.jpg", p: ramp(t, 43.6, 0.25) }, { kind: "rx", name: "rx_torax_perfil.jpg", p: ramp(t, 44.05, 0.25) }] : undefined,
    };
  }
  // 3) Interpretador: resposta
  return {
    ...base,
    user: { text: "Febre e tosse há 4 dias.", attach: "2 imagens · radiografia", p: ramp(t, 45.15, 0.25) },
    thinking: between(t, 45.2, 45.55, 0.1),
    resp: t >= 45.55 ? { blocks: RX, reveal: ramp(t, 45.55, 0.7), hi: { tec: between(t, 45.75, 46.5), ach: between(t, 46.55, 47.2), imp: between(t, 47.2, 48.05), crit: between(t, 48.05, 49.6), conf: between(t, 49.65, 51.2) } } : undefined,
    composer: { text: "", placeholder: "Envie a radiografia e conte o contexto clínico…" },
    modality: { active: 0, hint: "Segunda leitura de radiografia de tórax ou de abdome a partir da imagem original." },
  };
};

const ctl = (v: boolean, at: number, id: string) => {
  const p = layoutControls(state(at, v, 0).controls, v).pos[id];
  return { at: sec(at), x: p.cx, y: p.cy, click: true };
};

const cursor = (v: boolean): CursorKey[] => {
  const I = composerIcons(v);
  const copy = msgLayout(state(19.9, v, 0), v).copy;
  return [
    { at: sec(3.0), x: v ? 600 : 1100, y: v ? 1000 : 600 },
    { at: sec(4.95), x: I.clip.x, y: I.clip.y, click: true },
    { at: sec(6.95), x: I.send.x, y: I.send.y, click: true },
    ctl(v, T.pipe, "pipe"), ctl(v, T.time, "time"), ctl(v, T.alt, "alt"), ctl(v, T.imp, "imp"), ctl(v, T.comp, "comp"),
    { at: sec(19.85), x: copy.x, y: copy.y, click: true },
    ctl(v, T.consult, "consult"),
    { at: sec(24.5), x: I.send.x, y: I.send.y, click: true },
    { at: sec(32.75), x: I.send.x, y: I.send.y, click: true },
    { at: sec(36.0), x: v ? 500 : 700, y: v ? 700 : 520 },
    ctl(v, T.interp, "interp"),
    { at: sec(42.64), x: 18 + 66 + 120, y: layoutControls(state(42, v, 0).controls, v).top - 16, click: true },
    { at: sec(43.25), x: 18 + 66 + 40, y: layoutControls(state(42, v, 0).controls, v).top - 16, click: true },
    { at: sec(43.55), x: I.clip.x, y: I.clip.y, click: true },
    { at: sec(45.15), x: I.send.x, y: I.send.y, click: true },
    { at: sec(47.5), x: v ? 600 : 1300, y: v ? 900 : 640 },
  ];
};

const shots = (v: boolean) => v ? [
  { at: sec(3.36), x: 410, y: 600, s: 1.2 },
] : [
  { at: sec(3.36), x: 800, y: 450, s: 1.0 },
  { at: sec(4.6), x: 560, y: 600, s: 1.3, dur: 24 },
  { at: sec(7.3), x: 800, y: 340, s: 1.2, dur: 24 },
  { at: sec(10.4), x: 800, y: 520, s: 1.15, dur: 26 },
  { at: sec(20.9), x: 620, y: 560, s: 1.3, dur: 22 },
  { at: sec(24.7), x: 800, y: 390, s: 1.2, dur: 24 },
  { at: sec(29.8), x: 640, y: 560, s: 1.3, dur: 22 },
  { at: sec(33.1), x: 800, y: 390, s: 1.2, dur: 22 },
  { at: sec(38.5), x: 520, y: 620, s: 1.4, dur: 24 },
  { at: sec(45.3), x: 800, y: 420, s: 1.2, dur: 24 },
];

export const EXAMINUS: ProSpec = {
  n: "05", title: "Examinus", tagline: "O assistente de exames.", tagline2: "Resume, sugere e faz a segunda leitura.", icon: FlaskConical,
  audio: "audio/examinus-narracao.mp3", words: WORDS, voiceEnd: 53.7, chatFrom: 3.3, outroAt: 50.7,
  outro: { kicker: "EXAMINUS", l1: "Ele lê.", l2: "Você decide." },
  state, shots, cursor,
  steps: [
    { n: "01", title: "Cole ou envie os exames", at: 3.4, until: 10.4 },
    { n: "02", title: "Ajustes de saída", at: 10.45, until: 20.9 },
    { n: "03", title: "Consultor · o que pedir", at: 20.95, until: 38.35 },
    { n: "04", title: "Interpretador · RX e ECG", at: 38.4, until: 50.6 },
  ],
  sfx: [
    [3.45, "copy", 0.7], [4.95, "click"], [5.0, "pop", 0.5], [6.95, "click"], [7.5, "whoosh", 0.45], [8.9, "success", 0.5],
    [T.pipe, "click"], [T.time, "click"], [T.alt, "click"], [T.imp, "click"], [T.comp, "click"], [19.85, "copy", 1],
    [T.consult, "click"], ...Array.from({ length: 9 }, (_, i) => [23.5 + i * 0.1, `key${i % 3}`, 0.35] as [number, string, number]),
    [24.5, "click"], [25.0, "whoosh", 0.45], [26.0, "success", 0.45],
    ...Array.from({ length: 6 }, (_, i) => [29.95 + i * 0.1, `key${i % 3}`, 0.35] as [number, string, number]),
    ...Array.from({ length: 13 }, (_, i) => [31.2 + i * 0.1, `key${i % 3}`, 0.35] as [number, string, number]),
    [32.75, "click"], [33.2, "whoosh", 0.45], [34.1, "success", 0.45],
    [T.interp, "click"], [42.64, "click", 0.8], [43.25, "click", 0.8], [43.55, "click"], [43.6, "pop", 0.5], [44.05, "pop", 0.5], [45.15, "click"], [45.6, "whoosh", 0.45], [48.1, "pop", 0.4], [49.7, "success", 0.5],
  ],
};

export const TOTAL_EXAMINUS = totalOf(EXAMINUS);
export const Examinus: React.FC = () => <ProVideo spec={EXAMINUS} />;
void sec;
