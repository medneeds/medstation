import React from "react";
import { MessagesSquare } from "lucide-react";
import { ProVideo, between, press, ramp, sec, sweep, typed, totalOf, type ProSpec } from "../pro/ProVideo";
import { composerIcons, layoutControls, menuItemPos, msgLayout, type Block, type Ctl, type ProState } from "../pro/ProChat";
import type { CursorKey } from "../ui/stage";
import { WORDS } from "./words";

// Modos, especialidades e seções reais do Mediscuss (AgentChat.tsx e supabase/functions/agent-chat/index.ts). Caso fictício.
const MODES = ["Automático", "Parecer curto", "Parecer completo", "Discussão clínica", "Internação", "UTI", "Transferência / Regulação", "Evolução p/ discussão"];
const SPECS = ["Geral / Automático", "Cardiologia", "Neurologia", "Neurocirurgia", "Cirurgia Geral", "Infectologia", "Hematologia", "Nefrologia", "Ortopedia"];
const CASE = "Masc 67a, DRC estágio 4, K 6,8, Cr 4,9 (basal 3,1), diurese 300 mL/24h, PA 170x100, edema de MMII.";
const ASK_UTI = "Justifique a indicação de UTI para este caso";

const MODE_T = [6.8, 7.88, 9.16, 10.4, 12.2, 13.84, 15.92]; // itens 1..7
const SPEC_T = [19.72, 20.64, 21.68, 22.8, 23.92, 25.16, 26.24, 27.36]; // itens 1..8
const T = { modeOpen: 6.05, modeClose: 17.3, specOpen: 18.2, specClose: 27.95, send: 28.4, uti: 36.6, utiSend: 37.35, copy: 45.2 };

const NEFRO: Block[] = [
  { h: "Parecer completo — Nefrologia", k: "head", lines: [] },
  { h: "Síntese clínica", lines: [{ t: "Paciente masculino, 67 anos, com doença renal crônica estágio 4, evoluindo com piora da função renal (creatinina 4,9 mg/dL; basal 3,1), oligúria (300 mL/24 h), hipercalemia (K 6,8 mEq/L), hipertensão (170x100 mmHg) e edema de membros inferiores." }] },
  { h: "Condutas instituídas", k: "nd", lines: [{ t: "Não informadas no caso.", tone: "warn" }] },
  { h: "Solicitação", k: "q", lines: [{ t: "Solicito avaliação da Nefrologia quanto à indicação de terapia renal substitutiva de urgência e ao manejo da hipercalemia. Desde já, grato." }] },
];
const UTI: Block[] = [
  { h: "Solicitação de UTI", k: "head", lines: [] },
  { h: "Gravidade", k: "crit", lines: [
    { t: "- Hipercalemia grave (K 6,8 mEq/L), com risco de arritmia" },
    { t: "- Lesão renal aguda sobre DRC, com oligúria" },
    { t: "- Possível necessidade de diálise de urgência e monitorização contínua" },
  ] },
  { h: "Dados não informados", k: "nd", lines: [{ t: "Gasometria, ECG e estado hemodinâmico não constam no caso.", tone: "warn" }] },
  { h: "", k: "close", lines: [{ t: "Diante da gravidade clínica, necessidade de monitorização contínua e suporte intensivo, solicito internação em leito de UTI para seguimento e manejo especializado." }] },
];

const modeIdx = (t: number) => (t >= T.uti ? 5 : t >= T.modeClose ? 2 : 0);
const specIdx = (t: number) => (t >= T.specClose ? 7 : 0);

const state = (t: number, v: boolean, frame: number): ProState => {
  const controls: Ctl[] = [
    { id: "mode", kind: "select", label: "Modo", value: MODES[modeIdx(t)] },
    { id: "spec", kind: "select", label: "Especialidade", value: SPECS[specIdx(t)] },
  ];
  const mHi = sweep(t, MODE_T, 99);
  const sHi = sweep(t, SPEC_T, 99);
  const menu = t >= T.modeOpen && t < T.modeClose + 0.15
    ? { anchor: "mode", items: MODES, hi: t >= T.modeClose - 0.6 ? 2 : mHi + 1, selected: 0, p: between(t, T.modeOpen, T.modeClose + 0.15, 0.15) }
    : t >= T.specOpen && t < T.specClose + 0.15
      ? { anchor: "spec", items: SPECS, hi: t >= T.specClose - 0.35 ? 7 : sHi + 1, selected: 0, p: between(t, T.specOpen, T.specClose + 0.15, 0.15) }
      : t >= T.uti - 0.35 && t < T.uti + 0.3
        ? { anchor: "mode", items: MODES, hi: 5, selected: 2, p: between(t, T.uti - 0.35, T.uti + 0.3, 0.1) }
        : undefined;
  const base = {
    frame, title: "Mediscuss", description: "Pareceres, discussão e regulação", icon: MessagesSquare, controls, menu,
    glow: { mode: between(t, 5.9, 6.3) + between(t, 36.1, 36.9), spec: between(t, 17.9, 18.5) },
    press: { mode: press(t, T.modeOpen) + press(t, T.uti - 0.35), spec: press(t, T.specOpen) },
  };
  const second = t >= T.uti + 0.3;
  if (!second) {
    const sent = t >= T.send;
    return {
      ...base,
      empty: { title: "Pronto, doutor(a). Mediscuss à postos.", subtitle: "Pode começar — eu cuido do resto.", p: 1 - ramp(t, T.send, 0.2) },
      user: sent ? { text: CASE, p: ramp(t, T.send, 0.25) } : undefined,
      thinking: between(t, T.send + 0.05, T.send + 0.5, 0.1),
      resp: t >= T.send + 0.5 ? { blocks: NEFRO, reveal: ramp(t, T.send + 0.5, 1.4), hi: { q: between(t, 31.75, 33.3) + between(t, 34.6, 36.3), head: between(t, 33.6, 36.3) } } : undefined,
      composer: { text: sent ? "" : typed(CASE, t, 4.7, 5.6), caret: !sent && t > 4.6, sendPress: press(t, T.send), placeholder: "Cole o caso clínico..." },
    };
  }
  const sent = t >= T.utiSend;
  return {
    ...base,
    user: sent ? { text: ASK_UTI, p: ramp(t, T.utiSend, 0.25) } : undefined,
    thinking: between(t, T.utiSend + 0.05, T.utiSend + 0.4, 0.1),
    resp: t >= T.utiSend + 0.4 ? { blocks: UTI, reveal: ramp(t, T.utiSend + 0.4, 1.0), hi: { crit: between(t, 38.7, 40.3), nd: between(t, 41.3, 44.2), close: between(t, 44.3, 45.1) }, copyHover: between(t, 44.9, 46.3), copied: between(t, T.copy, 46.6, 0.05) } : undefined,
    composer: { text: sent ? "" : typed(ASK_UTI, t, T.uti + 0.35, T.utiSend - 0.1), caret: !sent, sendPress: press(t, T.utiSend), placeholder: "Cole o caso clínico..." },
  };
};

const cursor = (v: boolean): CursorKey[] => {
  const I = composerIcons(v);
  const L = layoutControls(state(10, v, 0).controls, v);
  const mItem = (i: number, at: number) => { const p = menuItemPos(state(10, v, 0), "mode", MODES.length, i, v); return { at: sec(at), x: p.x, y: p.y }; };
  const sItem = (i: number, at: number) => { const p = menuItemPos(state(20, v, 0), "spec", SPECS.length, i, v); return { at: sec(at), x: p.x, y: p.y }; };
  const copy = msgLayout(state(45.3, v, 0), v).copy;
  return [
    { at: sec(4.4), x: v ? 500 : 900, y: v ? 600 : 560 },
    { at: sec(T.modeOpen), x: L.pos.mode.cx, y: L.pos.mode.cy, click: true },
    ...MODE_T.map((at, i) => mItem(i + 1, at)),
    { ...mItem(2, T.modeClose - 0.1), click: true },
    { at: sec(T.specOpen), x: L.pos.spec.cx, y: L.pos.spec.cy, click: true },
    ...SPEC_T.map((at, i) => sItem(i + 1, at)),
    { ...sItem(7, T.specClose - 0.1), click: true },
    { at: sec(T.send), x: I.send.x, y: I.send.y, click: true },
    { at: sec(31.0), x: v ? 600 : 1300, y: v ? 500 : 520 },
    { at: sec(T.uti - 0.35), x: L.pos.mode.cx, y: L.pos.mode.cy, click: true },
    { ...mItem(5, T.uti + 0.1), click: true },
    { at: sec(T.utiSend), x: I.send.x, y: I.send.y, click: true },
    { at: sec(T.copy), x: copy.x, y: copy.y, click: true },
  ];
};

const shots = (v: boolean) => v ? [
  { at: sec(4.5), x: 410, y: 600, s: 1.2 },
] : [
  { at: sec(4.5), x: 800, y: 450, s: 1.0 },
  { at: sec(5.8), x: 560, y: 640, s: 1.3, dur: 22 },
  { at: sec(28.5), x: 800, y: 400, s: 1.2, dur: 24 },
  { at: sec(36.0), x: 560, y: 640, s: 1.3, dur: 18 },
  { at: sec(37.6), x: 800, y: 400, s: 1.2, dur: 22 },
];

export const MEDISCUSS: ProSpec = {
  n: "06", title: "Mediscuss", tagline: "Pareceres, discussão e regulação.", tagline2: "O assistente para conversar com outros médicos.", icon: MessagesSquare,
  audio: "audio/mediscuss-narracao.mp3", words: WORDS, voiceEnd: 49.9, chatFrom: 4.5, outroAt: 46.6,
  outro: { kicker: "MEDISCUSS", l1: "O caso chega pronto", l2: "do outro lado." },
  state, shots, cursor,
  steps: [
    { n: "01", title: "Cole o caso e escolha o modo", at: 4.6, until: 17.6 },
    { n: "02", title: "Escolha a especialidade", at: 17.7, until: 28.4 },
    { n: "03", title: "Pergunta clínica clara", at: 28.45, until: 36.5 },
    { n: "04", title: "Indicação de UTI", at: 36.55, until: 44.2 },
    { n: "05", title: "Revise, copie e envie", at: 44.3, until: 46.5 },
  ],
  sfx: [
    ...Array.from({ length: 9 }, (_, i) => [4.7 + i * 0.1, `key${i % 3}`, 0.35] as [number, string, number]),
    [T.modeOpen, "click"], [T.modeOpen + 0.05, "pop", 0.45], ...MODE_T.map((at) => [at, "key1", 0.3] as [number, string, number]), [T.modeClose - 0.1, "click"],
    [T.specOpen, "click"], [T.specOpen + 0.05, "pop", 0.45], ...SPEC_T.map((at) => [at, "key1", 0.3] as [number, string, number]), [T.specClose - 0.1, "click"],
    [T.send, "click"], [T.send + 0.5, "whoosh", 0.45], [31.8, "success", 0.5],
    [T.uti - 0.35, "click"], [T.uti + 0.1, "click"], ...Array.from({ length: 7 }, (_, i) => [T.uti + 0.35 + i * 0.09, `key${i % 3}`, 0.35] as [number, string, number]),
    [T.utiSend, "click"], [T.utiSend + 0.4, "whoosh", 0.45], [38.8, "success", 0.5], [41.4, "pop", 0.45], [T.copy, "copy", 1],
  ],
};

export const TOTAL_MEDISCUSS = totalOf(MEDISCUSS);
export const Mediscuss: React.FC = () => <ProVideo spec={MEDISCUSS} />;
