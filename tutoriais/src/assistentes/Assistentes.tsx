import React from "react";
import { AbsoluteFill, Audio, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { C, display, FPS, mono, sans } from "../theme";
import { GlassWall, LogoMark, prog, glass } from "../ui/kit";
import { Cursor, Stage, StepTag, Subtitles, useVertical, type CursorKey, type Shot } from "../ui/stage";
import { CatalogScreen, ASIDE, NAV_ASSISTENTES, groupPos, cellPos, type CatalogState } from "./CatalogScreen";
import { ChatScreen, geom, copyPos, type ChatState } from "./ChatScreen";
import { ASSISTANTS, GROUPS, CLIN_INPUT, CLIN_RESPONSE, GASO_INPUT, GASO_RESPONSE, EXAM_INPUT, EXAM_RESPONSE, PRESC_INPUT, PRESC_RESPONSE, GREETING, type Slug } from "./data";
import { WORDS } from "./words";

export const LEAD = 1.0;
const sec = (s: number) => Math.round((s + LEAD) * FPS);
const tOf = (f: number) => f / FPS - LEAD; // segundos da narração
export const TOTAL_ASSIST = sec(55.04) + Math.round(2.4 * FPS);

// Cortes (segundos da narração)
const T_CAT = 7.25, T_CLIN = 18.15, T_GASO = 26.8, T_EXAM = 33.55, T_PRESC = 39.2, T_TIPS = 43.88, T_COPY = 46.62, T_OUT = 50.6;

const ramp = (t: number, a: number, d = 0.25) => Math.max(0, Math.min(1, (t - a) / d));
const between = (t: number, a: number, b: number, fade = 0.2) => Math.min(ramp(t, a, fade), 1 - ramp(t, b - fade, fade));
const typed = (text: string, t: number, a: number, b: number) => text.slice(0, Math.round(text.length * Math.max(0, Math.min(1, (t - a) / (b - a)))));

/* ---------------- Abertura ---------------- */
const ORDER = GROUPS[0].slugs;
const Intro: React.FC = () => {
  const f = useCurrentFrame();
  const t = tOf(f);
  const v = useVertical();
  const cx = v ? 540 : 960;
  const out = 1 - prog(f, sec(T_CAT) - 10, 10);
  const pT = prog(f, sec(0.6), 16);
  const pS = prog(f, sec(4.2), 16);
  const RX = v ? 430 : 520, RY = v ? 330 : 230;
  const cy = v ? 760 : 380;
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <GlassWall tone="verde" dim={0.15} />
      <div style={{ position: "absolute", left: 0, right: 0, top: v ? 300 : 70, display: "flex", justifyContent: "center", alignItems: "center", gap: 12, opacity: prog(f, 0, 14) }}>
        <LogoMark size={40} draw={prog(f, 0, 30)} />
        <span style={{ fontFamily: sans, fontSize: 24, fontWeight: 700, color: C.glassInk, letterSpacing: "-0.02em" }}>MedStation</span>
        <span style={{ fontFamily: mono, fontSize: 15, letterSpacing: "0.16em", color: C.glassMuted, marginLeft: 14, padding: "6px 12px", borderRadius: 999, ...glass }}>TUTORIAL · 02</span>
      </div>
      {/* Doze assistentes em roda, entrando com "Doze especialistas" */}
      {ORDER.map((slug, i) => {
        const p = prog(f, sec(3.1) + i * 2, 12);
        const ang = (i / 12) * Math.PI * 2 - Math.PI / 2 + f / 600;
        const Icon = ASSISTANTS[slug].icon;
        const x = cx + Math.cos(ang) * RX * (0.8 + 0.2 * p), y = cy + Math.sin(ang) * RY * (0.8 + 0.2 * p);
        return (
          <div key={slug} style={{ position: "absolute", left: x - 36, top: y - 36, width: 72, height: 72, borderRadius: 22, display: "grid", placeItems: "center", color: "#fff", opacity: p * (1 - 0.35 * prog(f, sec(5.2), 20)),
            transform: `scale(${0.5 + 0.5 * p})`, background: "linear-gradient(150deg, rgb(255 255 255 / 0.52), rgb(255 255 255 / 0.15) 48%, rgb(255 255 255 / 0.24))",
            boxShadow: "inset 0 1.5px 0 rgb(255 255 255 / 0.75), inset 0 0 0 1px rgb(255 255 255 / 0.2), 0 8px 18px -8px rgb(6 46 33 / 0.5)" }}>
            <Icon width={34} height={34} strokeWidth={1.7} />
          </div>
        );
      })}
      <div style={{ position: "absolute", left: 0, right: 0, top: v ? cy - 104 : cy - 108, textAlign: "center", fontFamily: sans, color: C.glassInk }}>
        <div style={{ fontSize: v ? 104 : 108, fontWeight: 650, letterSpacing: "-0.035em", lineHeight: 1.0, opacity: pT, transform: `translateY(${(1 - pT) * 24}px)` }}>
          Assistentes<br />clínicos
        </div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: v ? 1180 : 760, textAlign: "center", fontFamily: display, fontSize: v ? 50 : 46, color: C.glassInk, opacity: pS, transform: `translateY(${(1 - pS) * 12}px)` }}>
        Doze especialistas de bolso.
        <div style={{ fontFamily: sans, fontSize: v ? 36 : 32, marginTop: 10, color: C.glassMuted, opacity: prog(f, sec(4.95), 14) }}>Cada um para uma tarefa do plantão.</div>
      </div>
      {t < 0 && null}
    </AbsoluteFill>
  );
};

/* ---------------- Catálogo ---------------- */
const catalogState = (t: number): CatalogState => {
  const group = t < 11.95 ? 0 : t < 12.7 ? 1 : t < 13.6 ? 2 : t < 14.45 ? 3 : 0;
  const changes = [11.95, 12.7, 13.6, 14.45];
  const last = changes.filter((c) => t >= c).pop();
  return {
    navHi: between(t, 7.4, 7.95, 0.12),
    active: t < 7.84 ? 0 : 1,
    reveal: ramp(t, 7.95, 0.35),
    group,
    focus: t < 15.0 ? "clinicus" : t < 15.75 ? "examinus" : "clinicus",
    asideGlow: between(t, 15.6, 17.6, 0.3) * 0.8,
    ctaPress: between(t, 17.68, 17.86, 0.06),
    groupPulse: last !== undefined ? between(t, last, last + 0.25, 0.08) : 0,
  };
};

const CATALOG_SHOTS = (v: boolean): Shot[] => v ? [
  { at: sec(T_CAT), x: 800, y: 450, s: 0.66 },
  { at: sec(7.35), x: 700, y: 140, s: 1.4, dur: 14 },
  { at: sec(9.6), x: 560, y: 480, s: 1.15 },
  { at: sec(11.4), x: 400, y: 330, s: 1.75 },
  { at: sec(14.5), x: 560, y: 520, s: 1.15 },
  { at: sec(15.45), x: ASIDE.x + ASIDE.w / 2, y: 430, s: 2.0 },
] : [
  { at: sec(T_CAT), x: 800, y: 450, s: 1.0 },
  { at: sec(7.35), x: 760, y: 220, s: 1.45, dur: 14 },
  { at: sec(9.6), x: 800, y: 450, s: 1.05 },
  { at: sec(11.4), x: 520, y: 330, s: 1.55 },
  { at: sec(14.5), x: 800, y: 450, s: 1.05 },
  { at: sec(15.45), x: 1080, y: 430, s: 1.45 },
];

export const CTA_Y = 663;
const CATALOG_CURSOR: CursorKey[] = [
  { at: sec(T_CAT), x: 980, y: 300 },
  { at: sec(7.84), x: NAV_ASSISTENTES.x, y: NAV_ASSISTENTES.y + 4, click: true },
  { at: sec(11.95), x: groupPos(1).x, y: groupPos(1).y, click: true },
  { at: sec(12.7), x: groupPos(2).x, y: groupPos(2).y, click: true },
  { at: sec(13.6), x: groupPos(3).x, y: groupPos(3).y, click: true },
  { at: sec(14.45), x: groupPos(0).x, y: groupPos(0).y, click: true },
  { at: sec(15.0), x: cellPos("examinus").x, y: cellPos("examinus").y },
  { at: sec(15.75), x: cellPos("clinicus").x, y: cellPos("clinicus").y },
  { at: sec(17.0), x: ASIDE.x + ASIDE.w / 2 + 40, y: CTA_Y + 30 },
  { at: sec(17.75), x: ASIDE.x + ASIDE.w / 2 + 10, y: CTA_Y, click: true },
];

const CatalogScene: React.FC = () => {
  const f = useCurrentFrame() + sec(T_CAT);
  const v = useVertical();
  const st = catalogState(tOf(f));
  return (
    <AbsoluteFill style={{ opacity: 1 - prog(f, sec(T_CLIN) - 8, 8) }}>
      <GlassWall tone="verde" dim={0.45} />
      <Stage shots={CATALOG_SHOTS(v).map((s) => ({ ...s, at: s.at - sec(T_CAT) }))}
        cursor={(z) => <Cursor zoom={z} keys={CATALOG_CURSOR.map((k) => ({ ...k, at: k.at - sec(T_CAT) }))} />}>
        <CatalogScreen s={st} />
      </Stage>
    </AbsoluteFill>
  );
};

/* ---------------- Conversas ---------------- */
const base = (slug: Slug, frame: number): ChatState => ({
  slug, frame, empty: 1, chipPress: 0, chipIndex: -1, composer: "", caret: false, micPulse: 0, sendPress: 0, sendReady: false,
  userIn: 0, thinking: 0, reveal: 0, hi: 0, copied: 0, copyHover: 0,
});

/** Fluxo comum: texto no campo, Enviar, a pergunta sobe, "Analisando…", a resposta aparece linha a linha. */
const flow = (s: ChatState, t: number, o: { input: string; typeA: number; typeB: number; send: number; resp: number; respEnd: number; blocks: ChatState["blocks"]; attach?: string }) => {
  const sent = t >= o.send;
  s.composer = sent ? "" : typed(o.input, t, o.typeA, o.typeB);
  s.caret = !sent && t >= o.typeA - 0.3;
  s.sendReady = s.composer.length > 0;
  s.sendPress = between(t, o.send - 0.1, o.send + 0.08, 0.06);
  s.empty = 1 - ramp(t, o.send, 0.2);
  s.attach = o.attach;
  if (sent) { s.user = o.input; s.userIn = ramp(t, o.send, 0.25); }
  s.thinking = between(t, o.send + 0.15, o.resp + 0.05, 0.1);
  s.blocks = o.blocks;
  s.reveal = Math.max(0, Math.min(1, (t - o.resp) / (o.respEnd - o.resp)));
  return s;
};

const chatState = (slug: Slug, t: number, frame: number): ChatState => {
  const s = base(slug, frame);
  if (slug === "clinicus") {
    s.toolbar = "clinicus";
    flow(s, t, { input: CLIN_INPUT, typeA: 19.3, typeB: 21.75, send: 22.8, resp: 23.35, respEnd: 26.0, blocks: CLIN_RESPONSE });
    s.micPulse = between(t, 19.85, 21.8, 0.2);
  } else if (slug === "gasometrus") {
    flow(s, t, { input: GASO_INPUT, typeA: 28.1, typeB: 28.25, send: 29.05, resp: 29.45, respEnd: 30.6, blocks: GASO_RESPONSE });
    s.hiKey = t < 31.7 ? "dist" : t < 32.8 ? "comp" : "cond";
    s.hi = ramp(t, 31.0, 0.2);
  } else if (slug === "examinus") {
    flow(s, t, { input: EXAM_INPUT, typeA: 34.45, typeB: 34.6, send: 37.05, resp: 37.4, respEnd: 38.2, blocks: EXAM_RESPONSE, attach: t >= 36.5 ? "hemograma-pcr.pdf" : undefined });
    s.hiKey = "alt"; s.hi = between(t, 38.3, 40, 0.2);
  } else if (slug === "prescriptus") {
    flow(s, t, { input: PRESC_INPUT, typeA: 39.0, typeB: 39.1, send: 39.25, resp: 39.6, respEnd: 40.9, blocks: PRESC_RESPONSE });
    s.hiKey = t < 42.3 ? "dose" : t < 42.75 ? "via" : "renal";
    s.hi = ramp(t, 41.55, 0.15);
  } else if (slug === "protocolus") {
    s.chipIndex = 0;
    s.chipPress = between(t, 45.62, 45.86, 0.06) + 0.6 * ramp(t, 45.86, 0.2);
    s.composer = t >= 45.8 ? GREETING.protocolus!.suggestions[0] : "";
    s.caret = t >= 45.8; s.sendReady = !!s.composer;
  }
  return s;
};

const copyStateGaso = (t: number, frame: number): ChatState => {
  const s = chatState("gasometrus", 40, frame); // conversa concluída
  s.hi = 0;
  s.copyHover = ramp(t, 47.3, 0.2);
  s.copied = t >= 47.84 ? 1 : 0;
  return s;
};

type ChatSpec = { from: number; to: number; slug: Slug; shots: (v: boolean) => Shot[]; cursor: (v: boolean) => CursorKey[]; copy?: boolean };
// Stories: janela em pé de 820×1420 (layout de celular). Centro x = 410.
const SPECS: ChatSpec[] = [
  { from: T_CLIN, to: T_GASO, slug: "clinicus",
    shots: (v) => v ? [
      { at: sec(T_CLIN), x: 410, y: 700, s: 1.2 }, { at: sec(19.2), x: 410, y: 1200, s: 1.45 }, { at: sec(23.0), x: 410, y: 640, s: 1.3 },
    ] : [
      { at: sec(T_CLIN), x: 800, y: 450, s: 1.0 }, { at: sec(19.2), x: 660, y: 740, s: 1.45 }, { at: sec(21.9), x: 940, y: 740, s: 1.45, dur: 16 }, { at: sec(23.0), x: 790, y: 410, s: 1.22 },
    ],
    cursor: (v) => { const G = geom(v); return [{ at: sec(T_CLIN), x: G.w * 0.6, y: G.h * 0.62 }, { at: sec(19.7), x: G.mic.x, y: G.mic.y, click: true }, { at: sec(22.0), x: G.send.x - 30, y: G.send.y - 40 }, { at: sec(22.8), x: G.send.x, y: G.send.y, click: true }, { at: sec(24.2), x: G.w * 0.75, y: G.h * 0.7 }]; } },
  { from: T_GASO, to: T_EXAM, slug: "gasometrus",
    shots: (v) => v ? [
      { at: sec(T_GASO), x: 410, y: 700, s: 1.25 }, { at: sec(27.9), x: 410, y: 1200, s: 1.45 }, { at: sec(29.3), x: 410, y: 600, s: 1.3 },
    ] : [
      { at: sec(T_GASO), x: 800, y: 420, s: 1.15 }, { at: sec(27.9), x: 900, y: 740, s: 1.45 }, { at: sec(29.3), x: 700, y: 400, s: 1.4 },
    ],
    cursor: (v) => { const G = geom(v); return [{ at: sec(T_GASO), x: G.w * 0.62, y: G.h * 0.66 }, { at: sec(28.6), x: G.send.x - 30, y: G.send.y - 40 }, { at: sec(29.05), x: G.send.x, y: G.send.y, click: true }, { at: sec(30.2), x: G.w * 0.8, y: G.h * 0.72 }]; } },
  { from: T_EXAM, to: T_PRESC, slug: "examinus",
    shots: (v) => v ? [
      { at: sec(T_EXAM), x: 410, y: 700, s: 1.25 }, { at: sec(34.3), x: 410, y: 1150, s: 1.45 }, { at: sec(37.3), x: 410, y: 560, s: 1.35 },
    ] : [
      { at: sec(T_EXAM), x: 800, y: 420, s: 1.15 }, { at: sec(34.3), x: 760, y: 700, s: 1.4 }, { at: sec(37.3), x: 680, y: 360, s: 1.45 },
    ],
    cursor: (v) => { const G = geom(v); return [{ at: sec(T_EXAM), x: G.w * 0.6, y: G.h * 0.62 }, { at: sec(36.4), x: G.clip.x, y: G.clip.y, click: true }, { at: sec(36.7), x: G.send.x - 40, y: G.send.y - 40 }, { at: sec(37.05), x: G.send.x, y: G.send.y, click: true }, { at: sec(38.2), x: G.w * 0.75, y: G.h * 0.7 }]; } },
  { from: T_PRESC, to: T_TIPS, slug: "prescriptus",
    shots: (v) => v ? [{ at: sec(T_PRESC), x: 410, y: 560, s: 1.35 }] : [{ at: sec(T_PRESC), x: 680, y: 360, s: 1.45 }],
    cursor: (v) => { const G = geom(v); return [{ at: sec(T_PRESC), x: G.w * 0.8, y: G.h * 0.75 }]; } },
  { from: T_TIPS, to: T_COPY, slug: "protocolus",
    shots: (v) => v ? [
      { at: sec(T_TIPS), x: 410, y: 700, s: 1.25 }, { at: sec(44.5), x: 410, y: 560, s: 1.7 }, { at: sec(46.0), x: 410, y: 900, s: 1.3 },
    ] : [
      { at: sec(T_TIPS), x: 800, y: 420, s: 1.15 }, { at: sec(44.5), x: 800, y: 420, s: 1.6 }, { at: sec(46.0), x: 800, y: 600, s: 1.35 },
    ],
    cursor: (v) => [{ at: sec(T_TIPS), x: v ? 600 : 1000, y: v ? 900 : 620 }, { at: sec(45.72), x: v ? 287 : 674, y: v ? 498 : 388, click: true }] },
  { from: T_COPY, to: T_OUT, slug: "gasometrus", copy: true,
    shots: (v) => { const cp = copyPos(GASO_RESPONSE, v); return v ? [{ at: sec(T_COPY), x: 410, y: cp.y - 200, s: 1.35 }] : [{ at: sec(T_COPY), x: 760, y: 420, s: 1.2 }]; },
    cursor: (v) => { const cp = copyPos(GASO_RESPONSE, v); return [{ at: sec(T_COPY), x: cp.x - 160, y: cp.y - 120 }, { at: sec(47.84), x: cp.x, y: cp.y, click: true }]; } },
];

const ChatScene: React.FC<{ spec: ChatSpec }> = ({ spec }) => {
  const f = useCurrentFrame() + sec(spec.from);
  const t = tOf(f);
  const v = useVertical();
  const st = spec.copy ? copyStateGaso(t, f) : chatState(spec.slug, t, f);
  const at0 = sec(spec.from);
  return (
    <AbsoluteFill style={{ opacity: prog(f, at0, 8) * (1 - prog(f, sec(spec.to) - 6, 6)) }}>
      <GlassWall tone="verde" dim={0.55} />
      <Stage shots={spec.shots(v).map((s) => ({ ...s, at: s.at - at0 }))} enter={0} size={v ? [geom(v).w, geom(v).h] : [1600, 900]}
        cursor={(z) => <Cursor zoom={z} keys={spec.cursor(v).map((k) => ({ ...k, at: k.at - at0 }))} />}>
        <ChatScreen s={st} />
      </Stage>
    </AbsoluteFill>
  );
};

/* ---------------- Fecho ---------------- */
const Outro: React.FC = () => {
  const lf = useCurrentFrame();
  const f = lf + sec(T_OUT);
  const v = useVertical();
  const p1 = prog(f, sec(50.6), 14), p2 = prog(f, sec(52.2), 12), p3 = prog(f, sec(53.3), 12), p4 = prog(f, sec(54.9), 18);
  return (
    <AbsoluteFill style={{ opacity: prog(lf, 0, 10) }}>
      <GlassWall tone="verde" dim={0.15} />
      <div style={{ position: "absolute", left: 0, right: 0, top: v ? 700 : 300, textAlign: "center", fontFamily: sans, color: C.glassInk }}>
        <div style={{ fontFamily: mono, fontSize: 22, letterSpacing: "0.2em", color: C.glassMuted, opacity: p1 }}>ASSISTENTES CLÍNICOS</div>
        <div style={{ marginTop: 26, fontSize: v ? 96 : 104, fontWeight: 650, letterSpacing: "-0.035em", lineHeight: 1.08 }}>
          <div style={{ opacity: p2, transform: `translateY(${(1 - p2) * 20}px)` }}>Você decide.</div>
          <div style={{ opacity: p3, transform: `translateY(${(1 - p3) * 20}px)`, fontFamily: display, fontWeight: 500 }}>{v ? <>A MedStation<br />agiliza.</> : "A MedStation agiliza."}</div>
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
  for (let i = 0; i < 12; i++) add(3.1 + (i * 2) / FPS, "pop", 0.22);
  add(7.15, "whoosh", 0.8);
  add(7.84, "click", 1);
  [11.95, 12.7, 13.6, 14.45].forEach((s) => add(s, "click", 0.8));
  add(17.75, "click", 1);
  add(18.05, "whoosh", 0.6);
  add(19.7, "rec", 0.7);
  for (let s = 19.9; s < 21.75; s += 0.09) add(s, `key${Math.round(s * 100) % 3}`, 0.4);
  add(22.8, "click", 1);
  add(22.95, "pop", 0.45);
  for (let s = 23.4; s < 26.0; s += 0.38) add(s, "pop", 0.18);
  add(26.0, "success", 0.55);
  add(26.7, "whoosh", 0.5);
  add(28.1, "copy", 0.7);
  add(29.05, "click", 1);
  add(30.6, "success", 0.5);
  add(33.45, "whoosh", 0.5);
  add(34.45, "copy", 0.7);
  add(36.4, "click", 0.8);
  add(36.55, "pop", 0.5);
  add(37.05, "click", 1);
  add(38.2, "success", 0.5);
  add(39.1, "whoosh", 0.5);
  add(40.9, "success", 0.45);
  add(43.8, "whoosh", 0.5);
  add(45.72, "click", 1);
  add(46.55, "whoosh", 0.45);
  add(47.84, "copy", 1);
  add(50.5, "whoosh", 0.8);
  add(54.85, "impact", 0.55);
  return list;
};

export const Assistentes: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Sequence durationInFrames={sec(T_CAT) + 2}><Intro /></Sequence>
      <Sequence from={sec(T_CAT) - 8} durationInFrames={sec(T_CLIN) - sec(T_CAT) + 10}><CatalogScene /></Sequence>
      {SPECS.map((sp) => (
        <Sequence key={sp.from} from={sec(sp.from)} durationInFrames={sec(sp.to) - sec(sp.from) + 2}><ChatScene spec={sp} /></Sequence>
      ))}
      <Sequence from={sec(T_OUT) - 6}><Outro /></Sequence>

      <StepTag n="01" title="Abra os Assistentes" at={sec(7.35)} until={sec(14.45)} />
      <StepTag n="02" title="Escolha um assistente" at={sec(14.5)} until={sec(18.1)} />
      <StepTag n="03" title="Clínicus · anamnese" at={sec(18.2)} until={sec(26.75)} />
      <StepTag n="04" title="Gasometrus · gasometria" at={sec(26.85)} until={sec(33.5)} />
      <StepTag n="05" title="Examinus · exames" at={sec(33.6)} until={sec(39.15)} />
      <StepTag n="06" title="Prescriptus · prescrição" at={sec(39.25)} until={sec(43.85)} />
      <StepTag n="07" title="Sugestões e Copiar" at={sec(43.95)} until={sec(50.55)} />

      {f > sec(7.2) && f < sec(T_OUT) && <Subtitles words={WORDS} offset={LEAD} fps={FPS} />}

      <Sequence from={sec(0)}><Audio src={staticFile("audio/assistentes-narracao.mp3")} volume={1} /></Sequence>
      {sfxList().map((s, i) => (
        <Sequence key={i} from={Math.max(0, s.at)} durationInFrames={Math.round(1.6 * FPS)}>
          <Audio src={staticFile(`sfx/${s.file}.wav`)} volume={0.55 * s.vol} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

void interpolate;
