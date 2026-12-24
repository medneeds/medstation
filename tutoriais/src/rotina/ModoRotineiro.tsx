import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from "remotion";
import { C, display, FPS, mono, sans } from "../theme";
import { GlassWall, LogoMark, glass, prog } from "../ui/kit";
import { Cursor, Stage, StepTag, Subtitles, useVertical, type CursorKey, type Shot } from "../ui/stage";
import { ModosScreen, NAV_MODOS } from "../ui/ModosScreen";
import { ArchiveScreen, MapScreen, RecorderSheetView, RoundSheetView, Toast, geo, type MapState, type RecState, type RoundState } from "./screens";
import { CHANGES, HEARD } from "./data";
import { WORDS } from "./words";

export const LEAD = 1.0;
const sec = (s: number) => Math.round((s + LEAD) * FPS);
const tOf = (f: number) => f / FPS - LEAD;
export const TOTAL_ROTINA = sec(49.4) + Math.round(2.4 * FPS);

const T_MODOS = 8.9, T_MAP = 11.75, T_OUT = 45.05;
const ramp = (t: number, a: number, d = 0.25) => Math.max(0, Math.min(1, (t - a) / d));
const between = (t: number, a: number, b: number, fade = 0.2) => Math.min(ramp(t, a, fade), 1 - ramp(t, b - fade, fade));
const press = (t: number, at: number) => between(t, at - 0.02, at + 0.22, 0.08);

/* ---------------- Abertura ---------------- */
const Intro: React.FC = () => {
  const f = useCurrentFrame();
  const v = useVertical();
  const out = 1 - prog(f, sec(T_MODOS) - 10, 10);
  const pR = prog(f, sec(0.0), 22), pT = prog(f, sec(0.8), 16), pS = prog(f, sec(3.0), 16), pS2 = prog(f, sec(5.4), 14);
  const walk = Math.sin(f / 7) * 4;
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <GlassWall tone="verde" dim={0.15} />
      <div style={{ position: "absolute", left: 0, right: 0, top: v ? 300 : 70, display: "flex", justifyContent: "center", alignItems: "center", gap: 12, opacity: prog(f, 0, 14) }}>
        <LogoMark size={40} draw={prog(f, 0, 30)} />
        <span style={{ fontFamily: sans, fontSize: 24, fontWeight: 700, color: C.glassInk, letterSpacing: "-0.02em" }}>MedStation</span>
        <span style={{ fontFamily: mono, fontSize: 15, letterSpacing: "0.16em", color: C.glassMuted, marginLeft: 14, padding: "6px 12px", borderRadius: 999, ...glass }}>TUTORIAL · 03</span>
      </div>
      <Img src={staticFile("medstation-robot-walking.webp")} style={{ position: "absolute", left: (v ? 540 : 960) - 150 + (1 - pR) * -120, top: (v ? 470 : 150) + walk, width: 300, height: 300, objectFit: "contain", opacity: pR }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: v ? 800 : 470, textAlign: "center", fontFamily: sans, color: C.glassInk }}>
        <div style={{ fontSize: v ? 110 : 112, fontWeight: 650, letterSpacing: "-0.035em", lineHeight: 1.0, opacity: pT, transform: `translateY(${(1 - pT) * 24}px)` }}>
          {v ? <>Modo<br />Rotineiro</> : "Modo Rotineiro"}
        </div>
        <div style={{ marginTop: v ? 44 : 34, fontFamily: display, fontSize: v ? 50 : 46, opacity: pS, transform: `translateY(${(1 - pS) * 12}px)` }}>A visita da enfermaria ou da UTI.</div>
        <div style={{ marginTop: 10, fontSize: v ? 36 : 32, color: C.glassMuted, opacity: pS2 }}>Leito por leito, sem refazer tudo todo dia.</div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------------- Modos → Mapa de leitos ---------------- */
const MAPA_BTN = { x: 800, y: 752 };
const ModosScene: React.FC = () => {
  const lf = useCurrentFrame();
  const f = lf + sec(T_MODOS) - 8;
  const t = tOf(f);
  const v = useVertical();
  const o = sec(T_MODOS) - 8;
  const shots: Shot[] = (v ? [
    { at: 0, x: 800, y: 450, s: 0.66 },
    { at: sec(9.2), x: 800, y: 300, s: 1.2, dur: 18 },
    { at: sec(10.0), x: 800, y: 600, s: 1.9, dur: 20 },
  ] : [
    { at: 0, x: 800, y: 450, s: 1.0 },
    { at: sec(9.2), x: 800, y: 280, s: 1.3, dur: 18 },
    { at: sec(10.0), x: 800, y: 560, s: 1.45, dur: 20 },
  ]).map((s) => ({ ...s, at: s.at - o }));
  const keys: CursorKey[] = [
    { at: 0, x: 1150, y: 520 },
    { at: sec(9.5), x: NAV_MODOS.x, y: NAV_MODOS.y + 4, click: true },
    { at: sec(10.85), x: MAPA_BTN.x + 30, y: MAPA_BTN.y + 6, click: true },
  ].map((k) => ({ ...k, at: k.at - o }));
  const out = 1 - prog(f, sec(T_MAP) - 8, 8);
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <GlassWall tone="verde" dim={0.45} />
      <Stage shots={shots} cursor={(z) => <Cursor zoom={z} keys={keys} />}>
        <ModosScreen navHighlight={between(t, 9.3, 9.8, 0.1)} focus={ramp(t, 10.0, 0.4)} press={press(t, 10.85)} card={1} />
      </Stage>
    </AbsoluteFill>
  );
};

/* ---------------- Mapa, Carpe Diem, round e arquivo ---------------- */
const mapState = (t: number): MapState => ({
  statuses: { "1": t >= 29.25 ? "evoluido" : "pendente" },
  freed: t >= 42.35 ? ["7"] : [],
  hoverBed: t > 15.9 && t < 16.6 ? "1" : undefined,
  press: press(t, 16.25),
  pendingGlow: between(t, 14.3, 15.7, 0.25),
  gravarPress: press(t, 32.75), gravarGlow: between(t, 31.9, 32.9, 0.2),
  arquivoPress: press(t, 43.75), arquivoGlow: between(t, 43.0, 43.9, 0.2),
  roundTags: t >= 41.9 ? ["1", "3", "5"] : [],
});

const roundState = (t: number): RoundState => {
  const changes = CHANGES.map((c) => c.text.slice(0, Math.round(c.text.length * Math.max(0, Math.min(1, (t - c.from) / (c.to - c.from)))))).join("");
  const listening = t >= 18.45 && t < 24.1;
  return {
    open: ramp(t, 16.35, 0.35) * (1 - ramp(t, 30.15, 0.3)),
    changes, listening, caret: listening && Math.floor(t * 2.4) % 2 === 0,
    micPress: press(t, 18.45), genPress: press(t, 24.45), generating: t >= 24.45 && t < 25.0,
    reveal: Math.max(0, Math.min(1, (t - 25.0) / 2.3)),
    flash: t < 25 ? 0 : 1 - ramp(t, 28.4, 0.6),
    status: t >= 29.25 ? "final" : "draft", finalPress: press(t, 29.2), finalGlow: between(t, 28.6, 29.5, 0.2),
  };
};

const recState = (t: number): RecState => {
  const phase = t < 33.85 ? "intro" : t < 36.6 ? "recording" : t < 37.6 ? "structuring" : "review";
  const elapsed = t < 33.85 ? 0 : t < 36.6 ? Math.pow((t - 33.85) / 2.75, 1.25) * (23 * 60 + 41) : 23 * 60 + 41;
  return {
    open: ramp(t, 32.85, 0.35) * (1 - ramp(t, 41.75, 0.3)),
    phase, consent: t >= 33.4, startPress: press(t, 33.85),
    elapsed, level: 0.55 + 0.35 * Math.abs(Math.sin(t * 7)), tipGlow: between(t, 34.1, 36.4, 0.25),
    heard: HEARD.map((h) => ({ text: h.text, p: ramp(t, h.at, 0.3) })),
    finishPress: press(t, 36.55),
    cards: [0, 1, 2].map((i) => ramp(t, 37.75 + i * 0.55, 0.35)),
    noteGlow: between(t, 40.3, 41.8, 0.25),
  };
};

// Pontos de clique dentro dos painéis (coordenadas da janela)
const sheetPts = (v: boolean) => {
  const g = geo(v);
  const x0 = g.sheetX + 24;
  return {
    mic: { x: g.w - 24 - 16 - 16, y: 142 },
    gen: { x: x0 + 16 + 112, y: 266 },
    concluir: { x: x0 + 158 + 8 + 82, y: 812 },
    consent: { x: x0 + 20, y: v ? 372 : 392 },
    start: { x: x0 + 90, y: v ? 450 : 470 },
    finish: { x: g.sheetX + 24 + (g.sheetW - 48) * 0.75 + 2, y: 540 },
  };
};

const MapScene: React.FC = () => {
  const lf = useCurrentFrame();
  const o = sec(T_MAP) - 8;
  const f = lf + o;
  const t = tOf(f);
  const v = useVertical();
  const g = geo(v);
  const P = sheetPts(v);
  const b1 = g.bed(0);
  const b1c = { x: b1.x + b1.w / 2, y: b1.y + b1.h / 2 };
  const cx = g.sheetX + g.sheetW / 2;
  const shots: Shot[] = (v ? [
    { at: sec(T_MAP), x: 410, y: 500, s: 1.3 },
    { at: sec(15.4), x: 410, y: 500, s: 1.3, dur: 20 },
    { at: sec(16.6), x: 410, y: 500, s: 1.3 },
    { at: sec(30.25), x: 410, y: 500, s: 1.3 },
    { at: sec(33.0), x: 410, y: 500, s: 1.3 },
    { at: sec(41.85), x: 410, y: 500, s: 1.3 },
    { at: sec(43.95), x: 410, y: 500, s: 1.3 },
  ] : [
    { at: sec(T_MAP), x: 800, y: 450, s: 1.0 },
    { at: sec(14.2), x: 800, y: 470, s: 1.06, dur: 30 },
    { at: sec(15.45), x: 520, y: 480, s: 1.35, dur: 22 },
    { at: sec(16.6), x: cx - 20, y: 250, s: 1.6, dur: 24 },
    { at: sec(24.7), x: cx - 20, y: 540, s: 1.3, dur: 24 },
    { at: sec(30.2), x: 800, y: 450, s: 1.0, dur: 20 },
    { at: sec(31.3), x: 1250, y: 400, s: 1.35, dur: 22 },
    { at: sec(33.0), x: cx - 20, y: 330, s: 1.5, dur: 22 },
    { at: sec(37.6), x: cx - 20, y: 400, s: 1.3, dur: 22 },
    { at: sec(39.6), x: cx - 20, y: 560, s: 1.3, dur: 30 },
    { at: sec(41.85), x: 800, y: 450, s: 1.0, dur: 20 },
    { at: sec(42.9), x: 1050, y: 360, s: 1.2, dur: 22 },
    { at: sec(43.95), x: 800, y: 330, s: 1.25, dur: 20 },
  ]).map((s) => ({ ...s, at: s.at - o }));
  const keys: CursorKey[] = [
    { at: sec(T_MAP), x: MAPA_BTN.x * (g.w / 1600), y: v ? 900 : 700 },
    { at: sec(15.0), x: b1c.x + 40, y: b1c.y + 40 },
    { at: sec(16.25), x: b1c.x, y: b1c.y, click: true },
    { at: sec(18.45), x: P.mic.x, y: P.mic.y, click: true },
    { at: sec(24.45), x: P.gen.x, y: P.gen.y, click: true },
    { at: sec(27.9), x: P.gen.x + 120, y: 600 },
    { at: sec(29.2), x: P.concluir.x, y: P.concluir.y, click: true },
    { at: sec(32.75), x: g.gravar.x, y: g.gravar.y, click: true },
    { at: sec(33.4), x: P.consent.x, y: P.consent.y, click: true },
    { at: sec(33.85), x: P.start.x, y: P.start.y, click: true },
    { at: sec(36.55), x: P.finish.x, y: P.finish.y, click: true },
    { at: sec(38.8), x: P.finish.x - 60, y: 760 },
    { at: sec(43.75), x: g.arquivo.x, y: g.arquivo.y, click: true },
    { at: sec(44.2), x: g.w * 0.55, y: v ? 330 : 300, click: true },
  ].map((k) => ({ ...k, at: k.at - o }));
  const arch = ramp(t, 43.85, 0.25);
  return (
    <AbsoluteFill style={{ opacity: prog(lf, 0, 8) }}>
      <GlassWall tone="verde" dim={0.55} />
      <Stage shots={shots} size={[g.w, g.h]} cursor={(z) => <Cursor zoom={z} keys={keys} />}>
        <MapScreen v={v} s={mapState(t)} />
        <RoundSheetView v={v} s={roundState(t)} />
        <RecorderSheetView v={v} s={recState(t)} frame={f} />
        <Toast v={v} title="Evolução concluída" p={between(t, 29.35, 30.6, 0.2)} />
        <Toast v={v} title="Alta registrada" p={between(t, 42.35, 43.6, 0.2)} />
        {arch > 0 && <AbsoluteFill style={{ opacity: arch }}><ArchiveScreen v={v} open={ramp(t, 44.25, 0.3)} copyGlow={between(t, 44.45, 45.3, 0.2)} /></AbsoluteFill>}
      </Stage>
    </AbsoluteFill>
  );
};

/* ---------------- Fechamento ---------------- */
const Outro: React.FC = () => {
  const lf = useCurrentFrame();
  const v = useVertical();
  const f = lf + sec(T_OUT) - 6;
  const p1 = prog(f, sec(45.2), 14), p2 = prog(f, sec(46.45), 14), p3 = prog(f, sec(47.5), 14), p4 = prog(f, sec(49.2), 18);
  return (
    <AbsoluteFill style={{ opacity: prog(lf, 0, 10) }}>
      <GlassWall tone="verde" dim={0.15} />
      <div style={{ position: "absolute", left: 0, right: 0, top: v ? 680 : 290, textAlign: "center", fontFamily: sans, color: C.glassInk }}>
        <div style={{ fontFamily: mono, fontSize: 22, letterSpacing: "0.2em", color: C.glassMuted, opacity: p1 }}>MODO ROTINEIRO</div>
        <div style={{ marginTop: 26, fontSize: v ? 84 : 92, fontWeight: 650, letterSpacing: "-0.035em", lineHeight: 1.1 }}>
          <div style={{ opacity: p2, transform: `translateY(${(1 - p2) * 20}px)` }}>A visita de hoje</div>
          <div style={{ opacity: p3, transform: `translateY(${(1 - p3) * 20}px)`, fontFamily: display, fontWeight: 500 }}>{v ? <>começa de onde<br />a de ontem parou.</> : "começa de onde a de ontem parou."}</div>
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
const sfxList = () => {
  const list: { at: number; file: string; vol: number }[] = [];
  const add = (s: number, file: string, vol = 1) => list.push({ at: sec(s), file, vol });
  add(-0.9, "impact", 0.7);
  add(0.0, "whoosh", 0.5);
  add(8.8, "whoosh", 0.8);
  add(9.5, "click", 1);
  add(10.85, "click", 1);
  add(11.65, "whoosh", 0.6);
  add(14.4, "pop", 0.4);
  add(16.25, "click", 1);
  add(16.35, "whoosh", 0.5);
  add(18.45, "rec", 0.7);
  CHANGES.forEach((c) => { for (let s = c.from; s < c.to; s += 0.1) add(s, `key${Math.round(s * 100) % 3}`, 0.3); });
  add(24.45, "click", 1);
  for (let s = 25.0; s < 27.3; s += 0.33) add(s, "pop", 0.2);
  add(27.35, "success", 0.5);
  add(29.2, "click", 1);
  add(29.35, "success", 0.6);
  add(30.15, "whoosh", 0.45);
  add(32.75, "click", 1);
  add(32.85, "whoosh", 0.5);
  add(33.4, "click", 0.7);
  add(33.85, "click", 1);
  add(33.95, "rec", 0.7);
  HEARD.forEach((h) => add(h.at, "pop", 0.3));
  add(36.55, "click", 1);
  [37.75, 38.3, 38.85].forEach((s) => add(s, "pop", 0.4));
  add(39.2, "success", 0.5);
  add(41.75, "whoosh", 0.45);
  add(42.35, "success", 0.45);
  add(43.75, "click", 1);
  add(43.9, "whoosh", 0.5);
  add(44.2, "click", 0.8);
  add(44.95, "whoosh", 0.8);
  add(49.2, "impact", 0.55);
  return list;
};

export const ModoRotineiro: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Sequence durationInFrames={sec(T_MODOS) + 2}><Intro /></Sequence>
      <Sequence from={sec(T_MODOS) - 8} durationInFrames={sec(T_MAP) - sec(T_MODOS) + 10}><ModosScene /></Sequence>
      <Sequence from={sec(T_MAP) - 8} durationInFrames={sec(T_OUT) - sec(T_MAP) + 10}><MapScene /></Sequence>
      <Sequence from={sec(T_OUT) - 6}><Outro /></Sequence>

      <StepTag n="01" title="Abra o Mapa de leitos" at={sec(9.0)} until={sec(15.7)} />
      <StepTag n="02" title="Carpe Diem · o que mudou" at={sec(15.75)} until={sec(27.6)} />
      <StepTag n="03" title="Revise e conclua" at={sec(27.65)} until={sec(30.4)} />
      <StepTag n="04" title="Round multiprofissional" at={sec(30.5)} until={sec(41.8)} />
      <StepTag n="05" title="Arquivo de altas" at={sec(41.9)} until={sec(45.0)} />

      {f > sec(8.8) && f < sec(T_OUT) && <Subtitles words={WORDS} offset={LEAD} fps={FPS} />}

      <Sequence from={sec(0)}><Audio src={staticFile("audio/rotina-narracao.mp3")} volume={1} /></Sequence>
      {sfxList().map((s, i) => (
        <Sequence key={i} from={Math.max(0, s.at)} durationInFrames={Math.round(1.6 * FPS)}>
          <Audio src={staticFile(`sfx/${s.file}.wav`)} volume={0.55 * s.vol} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
