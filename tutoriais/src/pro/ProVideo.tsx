import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from "remotion";
import type { LucideIcon } from "lucide-react";
import { C, display, FPS, mono, sans } from "../theme";
import { GlassWall, LogoMark, glass, prog } from "../ui/kit";
import { Cursor, Stage, StepTag, Subtitles, useVertical, type CursorKey, type Shot, type Word } from "../ui/stage";
import { ProChat, pgeom, type ProState } from "./ProChat";

export const LEAD = 1.0;
export const sec = (s: number) => Math.round((s + LEAD) * FPS);
export const tOf = (f: number) => f / FPS - LEAD;
export const ramp = (t: number, a: number, d = 0.25) => Math.max(0, Math.min(1, (t - a) / d));
export const between = (t: number, a: number, b: number, fade = 0.2) => Math.min(ramp(t, a, fade), 1 - ramp(t, b - fade, fade));
export const press = (t: number, at: number) => between(t, at - 0.02, at + 0.22, 0.08);
export const typed = (text: string, t: number, a: number, b: number) => text.slice(0, Math.round(text.length * Math.max(0, Math.min(1, (t - a) / (b - a)))));
/** Índice destacado numa varredura: cada item entra no seu tempo. */
export const sweep = (t: number, times: number[], until: number) => (t >= until ? -1 : times.reduce((k, at, i) => (t >= at ? i : k), -1));

export type ProSpec = {
  n: string; title: string; tagline: string; tagline2?: string; icon: LucideIcon; chips?: string[]; chipsAt?: number;
  audio: string; words: Word[]; voiceEnd: number;
  chatFrom: number; outroAt: number;
  outro: { kicker: string; l1: string; l2: string; l2v?: React.ReactNode };
  state: (t: number, v: boolean, frame: number) => ProState;
  shots: (v: boolean) => Shot[];
  cursor: (v: boolean) => CursorKey[];
  steps: { n: string; title: string; at: number; until: number }[];
  sfx: [number, string, number?][];
};

export const totalOf = (spec: Pick<ProSpec, "voiceEnd">) => sec(spec.voiceEnd) + Math.round(2.4 * FPS);

const Intro: React.FC<{ spec: ProSpec }> = ({ spec }) => {
  const f = useCurrentFrame();
  const v = useVertical();
  const out = 1 - prog(f, sec(spec.chatFrom) - 10, 10);
  const pI = prog(f, sec(-0.3), 20), pT = prog(f, sec(0.5), 16), pS = prog(f, sec(1.6), 16), pS2 = prog(f, sec(2.4), 14);
  const Icon = spec.icon;
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <GlassWall tone="verde" dim={0.15} />
      <div style={{ position: "absolute", left: 0, right: 0, top: v ? 300 : 70, display: "flex", justifyContent: "center", alignItems: "center", gap: 12, opacity: prog(f, 0, 14) }}>
        <LogoMark size={40} draw={prog(f, 0, 30)} />
        <span style={{ fontFamily: sans, fontSize: 24, fontWeight: 700, color: C.glassInk, letterSpacing: "-0.02em" }}>MedStation</span>
        <span style={{ fontFamily: mono, fontSize: 15, letterSpacing: "0.16em", color: C.glassMuted, marginLeft: 14, padding: "6px 12px", borderRadius: 999, ...glass }}>TUTORIAL · {spec.n}</span>
      </div>
      <div style={{ position: "absolute", left: (v ? 540 : 960) - 70, top: v ? 560 : 230, width: 140, height: 140, borderRadius: 40, display: "grid", placeItems: "center", color: "#fff",
        opacity: pI, transform: `scale(${0.6 + 0.4 * pI}) rotate(${(1 - pI) * -12}deg)`,
        background: "linear-gradient(150deg, rgb(255 255 255 / 0.52), rgb(255 255 255 / 0.15) 48%, rgb(255 255 255 / 0.24))",
        boxShadow: "inset 0 2px 0 rgb(255 255 255 / 0.75), inset 0 0 0 1px rgb(255 255 255 / 0.2), 0 24px 50px -16px rgb(6 46 33 / 0.6)" }}>
        <Icon width={66} height={66} strokeWidth={1.6} />
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: v ? 770 : 420, textAlign: "center", fontFamily: sans, color: C.glassInk }}>
        <div style={{ fontSize: v ? 118 : 120, fontWeight: 650, letterSpacing: "-0.035em", lineHeight: 1.0, opacity: pT, transform: `translateY(${(1 - pT) * 24}px)` }}>{spec.title}</div>
        <div style={{ marginTop: v ? 36 : 28, fontFamily: display, fontSize: v ? 52 : 48, opacity: pS, transform: `translateY(${(1 - pS) * 12}px)` }}>{spec.tagline}</div>
        {spec.tagline2 && <div style={{ marginTop: 10, fontSize: v ? 36 : 32, color: C.glassMuted, opacity: pS2 }}>{spec.tagline2}</div>}
        {spec.chips && (
          <div style={{ marginTop: 34, display: "flex", justifyContent: "center", gap: 14, flexWrap: "wrap" }}>
            {spec.chips.map((c, i) => {
              const p = prog(f, sec((spec.chipsAt ?? 3.5) + i * 0.18), 12);
              return <span key={c} style={{ fontFamily: sans, fontSize: v ? 34 : 30, fontWeight: 600, padding: "12px 26px", borderRadius: 999, opacity: p, transform: `translateY(${(1 - p) * 14}px)`, ...glass }}>{c}</span>;
            })}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};

const Outro: React.FC<{ spec: ProSpec }> = ({ spec }) => {
  const lf = useCurrentFrame();
  const v = useVertical();
  const f = lf + sec(spec.outroAt) - 6;
  const a = spec.outroAt;
  const p1 = prog(f, sec(a + 0.1), 14), p2 = prog(f, sec(a + 0.9), 14), p3 = prog(f, sec(a + 1.8), 14), p4 = prog(f, sec(spec.voiceEnd - 0.2), 18);
  return (
    <AbsoluteFill style={{ opacity: prog(lf, 0, 10) }}>
      <GlassWall tone="verde" dim={0.15} />
      <div style={{ position: "absolute", left: 0, right: 0, top: v ? 700 : 300, textAlign: "center", fontFamily: sans, color: C.glassInk }}>
        <div style={{ fontFamily: mono, fontSize: 22, letterSpacing: "0.2em", color: C.glassMuted, opacity: p1 }}>{spec.outro.kicker}</div>
        <div style={{ marginTop: 26, fontSize: v ? 92 : 100, fontWeight: 650, letterSpacing: "-0.035em", lineHeight: 1.1 }}>
          <div style={{ opacity: p2, transform: `translateY(${(1 - p2) * 20}px)` }}>{spec.outro.l1}</div>
          <div style={{ opacity: p3, transform: `translateY(${(1 - p3) * 20}px)`, fontFamily: display, fontWeight: 500 }}>{v && spec.outro.l2v ? spec.outro.l2v : spec.outro.l2}</div>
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

const ChatScene: React.FC<{ spec: ProSpec }> = ({ spec }) => {
  const lf = useCurrentFrame();
  const o = sec(spec.chatFrom) - 8;
  const f = lf + o;
  const t = tOf(f);
  const v = useVertical();
  const G = pgeom(v);
  const shots = spec.shots(v).map((s) => ({ ...s, at: s.at - o }));
  const keys = spec.cursor(v).map((k) => ({ ...k, at: k.at - o }));
  return (
    <AbsoluteFill style={{ opacity: prog(lf, 0, 8) }}>
      <GlassWall tone="verde" dim={0.55} />
      <Stage shots={shots} size={[G.w, G.h]} cursor={(z) => <Cursor zoom={z} keys={keys} />}>
        <ProChat s={spec.state(t, v, f)} v={v} />
      </Stage>
    </AbsoluteFill>
  );
};

export const ProVideo: React.FC<{ spec: ProSpec }> = ({ spec }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Sequence durationInFrames={sec(spec.chatFrom) + 2}><Intro spec={spec} /></Sequence>
      <Sequence from={sec(spec.chatFrom) - 8} durationInFrames={sec(spec.outroAt) - sec(spec.chatFrom) + 10}><ChatScene spec={spec} /></Sequence>
      <Sequence from={sec(spec.outroAt) - 6}><Outro spec={spec} /></Sequence>
      {spec.steps.map((s) => <StepTag key={s.n} n={s.n} title={s.title} at={sec(s.at)} until={sec(s.until)} />)}
      {f > sec(spec.chatFrom - 0.1) && f < sec(spec.outroAt) && <Subtitles words={spec.words} offset={LEAD} fps={FPS} />}
      <Sequence from={sec(0)}><Audio src={staticFile(spec.audio)} volume={1} /></Sequence>
      {[[-0.9, "impact", 0.7] as [number, string, number], [spec.chatFrom - 0.1, "whoosh", 0.7] as [number, string, number], [spec.outroAt - 0.1, "whoosh", 0.8] as [number, string, number], [spec.voiceEnd - 0.2, "impact", 0.55] as [number, string, number], ...spec.sfx].map(([s, file, vol], i) => (
        <Sequence key={i} from={Math.max(0, sec(s))} durationInFrames={Math.round(1.6 * FPS)}>
          <Audio src={staticFile(`sfx/${file}.wav`)} volume={0.55 * (vol ?? 1)} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
