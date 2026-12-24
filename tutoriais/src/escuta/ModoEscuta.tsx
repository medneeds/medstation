import React from "react";
import { Mic } from "lucide-react";
import { AbsoluteFill, Audio, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { C, display, FPS, mono, sans } from "../theme";
import { GlassWall, LogoMark, prog, glass } from "../ui/kit";
import { Cursor, Stage, StepTag, Subtitles, useVertical, type CursorKey, type Shot } from "../ui/stage";
import { ModosScreen, NAV_MODOS, NOVO_ATENDIMENTO } from "../ui/ModosScreen";
import { EscutaScreen, T, type EscutaState } from "./EscutaScreen";
import { LINES } from "./data";
import { WORDS } from "./words";

export const LEAD = 1.0; // segundos de respiro antes da voz
export const sec = (s: number) => Math.round((s + LEAD) * FPS);
export const TOTAL = sec(52.8) + Math.round(2.6 * FPS);

const CUT_MODOS = sec(6.75);
const CUT_ESCUTA = sec(10.65);
const CUT_OUTRO = sec(49.0);

/* ---------------- Abertura ---------------- */
const Intro: React.FC = () => {
  const f = useCurrentFrame();
  const out = 1 - prog(f, CUT_MODOS - 10, 10);
  const pOrb = prog(f, 4, 20);
  const pT = prog(f, sec(0.55), 16);
  const pS = prog(f, sec(2.7), 16);
  const pS2 = prog(f, sec(4.9), 16);
  const v = useVertical();
  const cx = v ? 540 : 960;
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <GlassWall tone="azul" dim={0.15} />
      <div style={{ position: "absolute", left: 0, right: 0, top: v ? 380 : 120, display: "flex", justifyContent: "center", alignItems: "center", gap: 12, opacity: prog(f, 0, 14) }}>
        <LogoMark size={40} draw={prog(f, 0, 30)} />
        <span style={{ fontFamily: sans, fontSize: 24, fontWeight: 700, color: C.glassInk, letterSpacing: "-0.02em" }}>MedStation</span>
        <span style={{ fontFamily: mono, fontSize: 15, letterSpacing: "0.16em", color: C.glassMuted, marginLeft: 14, padding: "6px 12px", borderRadius: 999, ...glass }}>TUTORIAL · 01</span>
      </div>
      {/* Orbe do microfone com ondas */}
      <div style={{ position: "absolute", left: cx - 90, top: v ? 640 : 300, width: 180, height: 180, transform: `scale(${0.6 + 0.4 * pOrb})`, opacity: pOrb }}>
        {[0, 1, 2].map((i) => {
          const k = ((f + i * 20) % 60) / 60;
          return <div key={i} style={{ position: "absolute", inset: 0, borderRadius: 999, border: `2px solid rgb(255 255 255 / ${0.35 * (1 - k)})`, transform: `scale(${1 + k * 1.1})` }} />;
        })}
        <div style={{ position: "absolute", inset: 0, borderRadius: 999, display: "grid", placeItems: "center",
          background: "linear-gradient(150deg, rgb(255 255 255 / 0.52), rgb(255 255 255 / 0.15) 48%, rgb(255 255 255 / 0.24))",
          boxShadow: "inset 0 1.5px 0 rgb(255 255 255 / 0.75), inset 0 0 0 1px rgb(255 255 255 / 0.2), 0 18px 40px -12px rgb(6 46 33 / 0.6)" }}>
          <Mic width={74} height={74} color="#fff" strokeWidth={1.8} />
        </div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: v ? 920 : 520, textAlign: "center", fontFamily: sans, color: C.glassInk }}>
        <div style={{ fontSize: v ? 140 : 132, lineHeight: v ? 1.0 : undefined, fontWeight: 650, letterSpacing: "-0.035em", opacity: pT, transform: `translateY(${(1 - pT) * 24}px)` }}>{v ? <>Modo<br />Escuta</> : "Modo Escuta"}</div>
        <div style={{ marginTop: v ? 40 : 18, fontSize: v ? 44 : 40, fontWeight: 500, color: C.glassMuted, letterSpacing: "-0.015em" }}>
          <div style={{ opacity: pS, transform: `translateY(${(1 - pS) * 12}px)` }}>Você conversa com o paciente.</div>
          <div style={{ opacity: pS2, marginTop: 6, transform: `translateY(${(1 - pS2) * 12}px)`, color: C.glassInk, fontFamily: display, fontSize: v ? 52 : 46 }}>A consulta vira documento.</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------------- Passo 1: Modos ---------------- */
const ModosScene: React.FC = () => {
  const f = useCurrentFrame() + CUT_MODOS; // tempo absoluto
  const v = useVertical();
  const shots: Shot[] = v ? [
    { at: 0, x: 800, y: 450, s: 0.66 },
    { at: sec(8.2), x: 800, y: 300, s: 1.25, dur: 20 },
    { at: sec(9.15), x: 308, y: 640, s: 2.0, dur: 20 },
  ] : [
    { at: 0, x: 800, y: 450, s: 1.0 },
    { at: sec(8.2), x: 800, y: 260, s: 1.35, dur: 20 },
    { at: sec(9.15), x: 420, y: 560, s: 1.45, dur: 20 },
  ];
  const keys: CursorKey[] = [
    { at: CUT_MODOS, x: 1100, y: 520 },
    { at: sec(8.4), x: NAV_MODOS.x, y: NAV_MODOS.y + 4, click: true },
    { at: sec(9.75), x: NOVO_ATENDIMENTO.x + 30, y: NOVO_ATENDIMENTO.y + 6, click: true },
  ];
  const navHi = prog(f, sec(8.1), 6) * (1 - prog(f, sec(8.7), 8));
  const focus = prog(f, sec(9.0), 12);
  const press = prog(f, sec(9.75), 3) * (1 - prog(f, sec(9.95), 4));
  const out = 1 - prog(f, CUT_ESCUTA - 8, 8);
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <GlassWall tone="verde" dim={0.45} />
      <LocalFrame offset={CUT_MODOS}>
        {(lf) => (
          <Stage shots={shots.map((s) => ({ ...s, at: s.at - CUT_MODOS }))} enter={0}
            cursor={(z) => <Cursor zoom={z} keys={keys.map((k) => ({ ...k, at: k.at - CUT_MODOS }))} />}>
            <ModosScreen navHighlight={navHi} focus={focus} press={press} />
          </Stage>
        )}
      </LocalFrame>
    </AbsoluteFill>
  );
};

/** Ajuda: os componentes de palco leem o quadro local da Sequence. */
const LocalFrame: React.FC<{ offset: number; children: (lf: number) => React.ReactNode }> = ({ children }) => {
  const f = useCurrentFrame();
  return <>{children(f)}</>;
};

/* ---------------- Passos 2 a 7: tela do Modo Escuta ---------------- */
const between = (t: number, a: number, b: number, fade = 0.25) =>
  Math.min(Math.max(0, Math.min(1, (t - a) / fade)), Math.max(0, Math.min(1, (b - t) / fade)));

const LINE_AT = [23.1, 24.35, 25.55, 26.6, 28.6];

export const escutaState = (absFrame: number): EscutaState => {
  const t = absFrame / FPS - LEAD;
  const fresh = t >= 45.85; // nova tela para o "Enviar áudio"
  const rec = t >= 21.62 && t < 33.3;
  const ctx: EscutaState["ctx"] = t >= 13.84 && t < 14.8 ? "emergencia" : t >= 14.8 && t < 16.16 ? "psf" : t >= 16.16 && t < 16.9 ? "soap" : "consultorio";
  const lines = fresh ? 0 : LINE_AT.reduce((acc, a) => acc + Math.max(0, Math.min(1, (t - a) / 0.3)), 0);
  const nextIdx = LINE_AT.findIndex((a) => t < a);
  const partial = rec && nextIdx >= 0 && t > LINE_AT[nextIdx] - 0.85 ? nextIdx : -1;
  const lastIdx = Math.max(0, Math.ceil(lines) - 1);
  const speaker = partial >= 0 ? LINES[partial].who : LINES[lastIdx].who;
  const fields = fresh ? 0 : Math.max(0, Math.min(7, ((t - 27.3) / (31.3 - 27.3)) * 7));
  const recSeconds = Math.max(0, Math.min(33.3, t) - 21.62) * 12.4;
  return {
    frame: absFrame,
    rec,
    seconds: fresh ? 0 : recSeconds,
    ctx: fresh ? "consultorio" : ctx,
    ctxGlow: between(t, 11.2, 16.95, 0.35),
    specGlow: between(t, 17.0, 19.2, 0.3),
    detected: !fresh && t >= 28.2 ? "Pneumologia" : null,
    specHint: between(t, 18.0, 99, 0.3),
    liveH: rec ? Math.min(1, (t - 21.62) / 0.35) : 0,
    speaker: speaker as EscutaState["speaker"],
    lines,
    partial,
    fields,
    structuring: !fresh && t > 27.3 && t < 31.5,
    finalizing: between(t, 34.15, 36.85, 0.25),
    doc: fresh ? 0 : Math.max(0, Math.min(1, (t - 36.9) / 1.5)),
    tab: !fresh && t >= 38.95 && t < 41.3 ? 1 : 0,
    rx: fresh ? 0 : Math.max(0, Math.min(1, (t - 39.2) / 1.1)),
    copied: !fresh && t >= 42.0 && t < 43.35,
    sentFlash: fresh ? 0 : between(t, 43.4, 44.6, 0.2),
    saved: !fresh && t >= 45.0,
    savePress: between(t, 44.86, 45.02, 0.07),
    startGlow: between(t, 19.4, 21.5, 0.3) * (0.6 + 0.4 * Math.abs(Math.sin(absFrame / 8))),
    upload: fresh && t >= 48.0 ? Math.min(1.0, (t - 48.0) / 0.95) : -1,
    recBtnPress: between(t, 21.4, 21.56, 0.07),
    finPress: between(t, 33.15, 33.32, 0.07),
    sendAudioGlow: fresh ? between(t, 46.4, 48.0, 0.25) : 0,
  };
};

// Stories: quadro estreito, então cada enquadramento mostra uma região menor da tela.
const ESCUTA_SHOTS_V: Shot[] = [
  { at: sec(10.65), x: 800, y: 450, s: 0.66 },
  { at: sec(11.0), x: 300, y: 150, s: 1.75, dur: 24 },
  { at: sec(16.95), x: 860, y: 110, s: 2.0 },
  { at: sec(19.25), x: 1380, y: 100, s: 2.1 },
  { at: sec(22.7), x: 360, y: 440, s: 1.48, dur: 26 },
  { at: sec(27.0), x: 1110, y: 420, s: 1.45, dur: 26 },
  { at: sec(31.65), x: 1400, y: 100, s: 2.2 },
  { at: sec(34.0), x: 1110, y: 420, s: 1.45 },
  { at: sec(36.7), x: 1110, y: 480, s: 1.45 },
  { at: sec(40.75), x: 1340, y: 840, s: 2.05 },
  { at: sec(45.85), x: 1400, y: 120, s: 2.2 },
  { at: sec(48.55), x: 1310, y: 210, s: 1.65, dur: 16 },
];

const ESCUTA_SHOTS: Shot[] = [
  { at: sec(10.65), x: 800, y: 450, s: 1.0 },
  { at: sec(11.0), x: 330, y: 150, s: 2.1, dur: 24 },
  { at: sec(16.95), x: 860, y: 110, s: 2.1 },
  { at: sec(19.25), x: 1330, y: 100, s: 1.9 },
  { at: sec(22.7), x: 640, y: 440, s: 1.3, dur: 26 },
  { at: sec(27.0), x: 1120, y: 440, s: 1.36, dur: 26 },
  { at: sec(31.65), x: 1330, y: 100, s: 1.9 },
  { at: sec(34.0), x: 760, y: 340, s: 1.3 },
  { at: sec(36.7), x: 1150, y: 460, s: 1.32 },
  { at: sec(40.75), x: 1250, y: 800, s: 1.75 },
  { at: sec(45.85), x: 1290, y: 120, s: 1.8 },
  { at: sec(48.55), x: 1180, y: 200, s: 1.45, dur: 16 },
];

export const ESCUTA_CURSOR: CursorKey[] = [
  { at: sec(10.65), x: 900, y: 520 },
  { at: sec(13.0), x: 75, y: 136 },
  { at: sec(13.84), x: 345, y: 136, click: true },
  { at: sec(14.8), x: 170, y: 136, click: true },
  { at: sec(16.16), x: 245, y: 136, click: true },
  { at: sec(16.9), x: 75, y: 136, click: true },
  { at: sec(17.8), x: T.especialidade.x, y: T.especialidade.y },
  { at: sec(20.3), x: T.iniciar.x - 30, y: T.iniciar.y + 40 },
  { at: sec(21.44), x: T.iniciar.x, y: T.iniciar.y, click: true },
  { at: sec(23.2), x: 980, y: 640 },
  { at: sec(32.6), x: T.finalizar.x - 20, y: T.finalizar.y + 30 },
  { at: sec(33.2), x: T.finalizar.x, y: T.finalizar.y, click: true },
  { at: sec(35.2), x: 1060, y: 600 },
  { at: sec(38.9), x: 1380, y: 179, click: true },
  { at: sec(41.25), x: 940, y: 179, click: true },
  { at: sec(42.0), x: T.copiar.x, y: T.copiar.y, click: true },
  { at: sec(43.4), x: T.clinicus.x, y: T.clinicus.y, click: true },
  { at: sec(44.9), x: T.salvar.x, y: T.salvar.y, click: true },
  { at: sec(46.6), x: T.enviarAudio.x + 40, y: T.enviarAudio.y + 40 },
  { at: sec(47.9), x: T.enviarAudio.x, y: T.enviarAudio.y, click: true },
];

const EscutaScene: React.FC = () => {
  const lf = useCurrentFrame();
  const f = lf + CUT_ESCUTA;
  const st = escutaState(f);
  const freshFade = interpolate(f, [sec(45.65), sec(45.85), sec(46.05)], [1, 0.0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const out = 1 - prog(f, CUT_OUTRO - 8, 8);
  const v = useVertical();
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <GlassWall tone="azul" dim={0.4} />
      <Stage shots={(v ? ESCUTA_SHOTS_V : ESCUTA_SHOTS).map((s) => ({ ...s, at: s.at - CUT_ESCUTA }))} enter={0}
        cursor={(z) => <Cursor zoom={z} keys={ESCUTA_CURSOR.map((k) => ({ ...k, at: k.at - CUT_ESCUTA }))} />}>
        <div style={{ position: "absolute", inset: 0, opacity: freshFade }}>
          <EscutaScreen s={st} />
        </div>
      </Stage>
    </AbsoluteFill>
  );
};

/* ---------------- Fecho ---------------- */
const Outro: React.FC = () => {
  const lf = useCurrentFrame();
  const f = lf + CUT_OUTRO;
  const p1 = prog(f, CUT_OUTRO, 14);
  const p2 = prog(f, sec(50.3), 12);
  const p3 = prog(f, sec(51.3), 12);
  const p4 = prog(f, sec(52.6), 18);
  const v = useVertical();
  return (
    <AbsoluteFill style={{ opacity: prog(lf, 0, 10) }}>
      <GlassWall tone="azul" dim={0.15} />
      <div style={{ position: "absolute", left: 0, right: 0, top: v ? 700 : 300, textAlign: "center", fontFamily: sans, color: C.glassInk }}>
        <div style={{ fontFamily: mono, fontSize: 22, letterSpacing: "0.2em", color: C.glassMuted, opacity: p1 }}>MODO ESCUTA</div>
        <div style={{ marginTop: 26, fontSize: v ? 96 : 104, fontWeight: 650, letterSpacing: "-0.035em", lineHeight: 1.08 }}>
          <div style={{ opacity: p2, transform: `translateY(${(1 - p2) * 20}px)` }}>Você atende.</div>
          <div style={{ opacity: p3, transform: `translateY(${(1 - p3) * 20}px)`, fontFamily: display, fontWeight: 500 }}>{v ? <>A MedStation<br />escreve.</> : "A MedStation escreve."}</div>
        </div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: v ? 470 : 150, display: "flex", flexDirection: v ? "column" : "row", justifyContent: "center", alignItems: "center", gap: 14, opacity: p4 }}>
        <LogoMark size={46} draw={p4} />
        <span style={{ fontFamily: sans, fontSize: 28, fontWeight: 700, color: C.glassInk, letterSpacing: "-0.02em" }}>MedStation</span>
        <span style={{ fontFamily: sans, fontSize: 22, color: C.glassMuted, borderLeft: v ? "none" : "1px solid rgb(255 255 255 / 0.3)", paddingLeft: v ? 0 : 14, marginLeft: v ? 0 : 4 }}>Produza mais. Digite menos.</span>
      </div>
    </AbsoluteFill>
  );
};

/* ---------------- Efeitos sonoros ---------------- */
type Sfx = { at: number; file: string; vol: number };
const sfxList = (): Sfx[] => {
  const list: Sfx[] = [];
  const add = (s: number, file: string, vol = 1) => list.push({ at: sec(s), file, vol });
  add(-0.9, "impact", 0.7);
  add(0.1, "pop", 0.6);
  add(6.55, "whoosh", 0.8);
  add(8.4, "click", 1);
  add(9.75, "click", 1);
  add(10.45, "whoosh", 0.8);
  [13.84, 14.8, 16.16, 16.9].forEach((s) => add(s, "click", 0.85));
  add(18.4, "pop", 0.6);
  add(21.44, "click", 1);
  add(21.58, "rec", 0.9);
  LINE_AT.forEach((s) => add(s, "pop", 0.45));
  // digitação da anamnese
  for (let s = 27.35; s < 31.3; s += 0.11) add(s, `key${Math.round(s * 100) % 3}`, 0.55);
  add(33.2, "click", 1);
  add(34.2, "whoosh", 0.35);
  for (let s = 36.95; s < 38.4; s += 0.09) add(s, `key${Math.round(s * 100) % 3}`, 0.45);
  add(38.45, "success", 0.8);
  add(38.9, "click", 0.85);
  [39.25, 39.62, 39.98].forEach((s) => add(s, "pop", 0.4));
  add(41.25, "click", 0.7);
  add(42.0, "copy", 1);
  add(43.4, "click", 0.9);
  add(44.9, "click", 1);
  add(45.05, "success", 0.75);
  add(45.7, "whoosh", 0.45);
  add(47.9, "click", 1);
  add(48.95, "success", 0.6);
  add(48.75, "whoosh", 0.8);
  add(52.6, "impact", 0.55);
  return list;
};

export const ModoEscuta: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Sequence durationInFrames={CUT_MODOS + 2}><Intro /></Sequence>
      <Sequence from={CUT_MODOS - 8} durationInFrames={CUT_ESCUTA - CUT_MODOS + 10}><ModosScene /></Sequence>
      <Sequence from={CUT_ESCUTA - 8} durationInFrames={CUT_OUTRO - CUT_ESCUTA + 10}><EscutaScene /></Sequence>
      <Sequence from={CUT_OUTRO - 6}><Outro /></Sequence>

      <StepTag n="01" title="Abra o Modo Escuta" at={sec(6.9)} until={sec(10.6)} />
      <StepTag n="02" title="Escolha o contexto" at={sec(10.85)} until={sec(19.25)} />
      <StepTag n="03" title="Inicie a gravação" at={sec(19.3)} until={sec(26.95)} />
      <StepTag n="04" title="A anamnese se monta sozinha" at={sec(27.0)} until={sec(31.65)} />
      <StepTag n="05" title="Finalize e revise" at={sec(31.7)} until={sec(40.75)} />
      <StepTag n="06" title="Copie, envie ou salve" at={sec(40.8)} until={sec(45.8)} />
      <StepTag n="07" title="Ou envie um áudio gravado" at={sec(45.9)} until={sec(49.0)} />

      {f > sec(6.7) && f < sec(49.0) && <Subtitles words={WORDS} offset={LEAD} fps={FPS} />}

      <Sequence from={sec(0)}><Audio src={staticFile("audio/escuta-narracao.mp3")} volume={1} /></Sequence>
      {sfxList().map((s, i) => (
        <Sequence key={i} from={Math.max(0, s.at)} durationInFrames={Math.round(1.6 * FPS)}>
          <Audio src={staticFile(`sfx/${s.file}.wav`)} volume={0.55 * s.vol} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
