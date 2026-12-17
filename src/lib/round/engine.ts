// Motor do round: gravação, cópia local, envio das partes, legenda ao vivo e organização.
// Fica fora do React para a gravação seguir quando o médico troca de tela.
import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";
import { encodeWavPcm16, directSendMime, findSplitPoints, IMPORT_SAMPLE_RATE, MAX_IMPORT_BYTES, validateImportFile } from "@/lib/audioImport";
import { isLiveVoicePaused, isPermanentLiveError, markLiveVoiceUnavailable } from "@/lib/liveVoiceStatus";
import { pickRecorderMime, ROUND_MAX_SECONDS, roundPartPath, shouldRotatePart, ROUND_PART_SECONDS } from "@/lib/wardRound";
import { readVoiceAllowance, roundBlocked, VOICE_USED, voiceTime } from "@/lib/voiceAllowance";
import { todayISO } from "@/hooks/useWard";
import { dropPart, forget, readMetas, readPart, saveChunk, saveMeta } from "./localAudio";
import { detectBed, type RoundBed, type RoundMark, type RoundPart } from "./plan";

export type RoundPhase = "idle" | "starting" | "recording" | "sending" | "organizing" | "stuck";
export interface Caption { id: string; t: number; admissionId: string | null; text: string }
type PartStatus = "sending" | "transcribing" | "done" | "error";

export interface RoundState {
  phase: RoundPhase;
  sessionId: string | null;
  source: "live" | "upload";
  beds: RoundBed[];
  elapsed: number;
  /** Segundos que este round pode ter, pelo plano e pelo que já foi usado. */
  max: number;
  paused: boolean;
  current: string | null;
  marks: RoundMark[];
  captions: Caption[];
  partial: string;
  live: "on" | "connecting" | "off";
  /** Leito que a fala parece ter citado; o médico confirma. */
  suggestion: string | null;
  parts: { index: number; status: PartStatus }[];
  total: number;
  message: string;
  /** Round que acabou de ficar pronto. */
  readyId: string | null;
}

const EMPTY: RoundState = {
  phase: "idle", sessionId: null, source: "live", beds: [], elapsed: 0, max: ROUND_MAX_SECONDS, paused: false, current: null, marks: [], captions: [],
  partial: "", live: "off", suggestion: null, parts: [], total: 0, message: "", readyId: null,
};

interface Meta { sessionId: string; userId: string; savedAt: number; beds: RoundBed[]; marks: RoundMark[]; captions: Caption[]; current: string | null; elapsed: number; mime: string; ext: string; parts: { index: number; start: number }[]; source: "live" | "upload" }
export type Unfinished = Pick<Meta, "sessionId" | "savedAt" | "beds" | "elapsed">;

let state: RoundState = EMPTY;
const listeners = new Set<() => void>();
const set = (patch: Partial<RoundState>) => { state = { ...state, ...patch }; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useRound = (): RoundState => useSyncExternalStore(subscribe, () => state, () => EMPTY);
export const roundState = () => state;

// O nível do microfone muda dezenas de vezes por segundo: fica fora do estado para não redesenhar a tela toda.
let level = 0;
export const micLevel = () => level;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let userId = "";
let mime = { mime: "", ext: "webm" };
let stream: MediaStream | null = null;
let recorder: MediaRecorder | null = null;
let audioCtx: AudioContext | null = null;
let raf = 0;
let timer = 0;
let lock: { release?: () => Promise<void> } | null = null;
let partIndex = 0;
let partStart = 0;
let runBase = 0;
let runSince: number | null = null;
let done = new Map<number, RoundPart>();
let starts = new Map<number, number>();
let jobs: Promise<void>[] = [];
let saving: Promise<unknown> = Promise.resolve();
let lastMeta = 0;

const now = () => runBase + (runSince === null ? 0 : (Date.now() - runSince) / 1000);
const hold = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };

function keepMeta(force = false) {
  if (!state.sessionId || (!force && Date.now() - lastMeta < 2000)) return;
  lastMeta = Date.now();
  const m: Meta = {
    sessionId: state.sessionId, userId, savedAt: Date.now(), beds: state.beds, marks: state.marks, captions: state.captions.slice(-400), current: state.current,
    elapsed: now(), mime: mime.mime, ext: mime.ext, source: state.source, parts: [...starts].filter(([i]) => !done.has(i)).map(([index, start]) => ({ index, start })),
  };
  void saveMeta(m.sessionId, m);
}

/** Grava no servidor em fila, para uma atualização não atropelar a outra. */
function persist() {
  const id = state.sessionId;
  if (!id) return;
  const parts = [...done.values()].sort((a, b) => a.index - b.index);
  const patch = {
    duration_seconds: Math.round(now()), marks: state.marks as never, part_transcripts: parts as never,
    audio_paths: parts.map((p) => p.path!).filter(Boolean), transcript: parts.map((p) => p.text).filter(Boolean).join("\n\n"),
  };
  saving = saving.then(async () => { await supabase.from("ward_round_sessions").update(patch).eq("id", id); }).catch(() => undefined);
}

const mark = (index: number, status: PartStatus) => set({ parts: [...state.parts.filter((p) => p.index !== index), { index, status }].sort((a, b) => a.index - b.index) });

/** Envia e transcreve uma parte. Em falha ela continua guardada no aparelho para tentar de novo. */
async function processPart(index: number, blob: Blob, start: number, seconds: number) {
  const id = state.sessionId;
  if (!id) return;
  const type = blob.type || mime.mime || "audio/webm";
  const ext = type.includes("wav") ? "wav" : type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : type.includes("mpeg") ? "mp3" : type.includes("flac") ? "flac" : "webm";
  const path = roundPartPath(userId, id, index, ext);
  mark(index, "sending");
  let sent = false;
  for (let n = 0; n < 4 && !sent; n++) {
    const { error } = await supabase.storage.from("round-audio").upload(path, blob, { contentType: type.split(";")[0], upsert: true });
    if (error) await sleep(1500 * (n + 1)); else sent = true;
  }
  if (!sent) { mark(index, "error"); return; }
  mark(index, "transcribing");
  for (let n = 0; n < 3; n++) {
    const { data, error } = await supabase.functions.invoke("round-transcribe", { body: { sessionId: id, path, mimeType: type, seconds } });
    if (!error && data?.success) {
      done.set(index, { index, start: Math.round(start * 10) / 10, seconds: Math.round(seconds), path, text: String(data.transcription || ""), segments: data.segments ?? [] });
      mark(index, "done");
      window.dispatchEvent(new Event(VOICE_USED));
      persist();
      void dropPart(id, index);
      keepMeta(true);
      return;
    }
    const status = (error as { context?: { status?: number } } | null)?.context?.status;
    if (status && [400, 401, 402, 403, 404, 413].includes(status)) break;
    await sleep(2500 * (n + 1));
  }
  mark(index, "error");
}

// ---------------------------------------------------------------- Legenda ao vivo
type LiveConn = { close: () => void };
let conn: LiveConn | null = null;
let liveTries = 0;
let liveRun = 0;
const NOISE = /^(\W*|obrigad[oa]\.?|tchau\.?|h+u+m+\.?|a+h+\.?|e+h+\.?|legendas? .*|inscreva-se.*)$/i;

async function connectLive() {
  const run = ++liveRun;
  if (isLiveVoicePaused()) { set({ live: "off" }); return; }
  set({ live: "connecting" });
  const retry = async (err?: unknown) => {
    if (run !== liveRun) return;
    conn = null;
    if (isPermanentLiveError(err)) markLiveVoiceUnavailable();
    if (state.phase !== "recording" || state.paused || isPermanentLiveError(err) || ++liveTries > 4) { set({ live: "off", partial: "" }); return; }
    set({ live: "connecting", partial: "" });
    await sleep(1200 * liveTries);
    if (run === liveRun && state.phase === "recording" && !state.paused) void connectLive();
  };
  try {
    const [{ Scribe, RealtimeEvents, CommitStrategy }, { data, error }] = await Promise.all([import("@elevenlabs/react"), supabase.functions.invoke("elevenlabs-scribe-token")]);
    if (error || !data?.token) throw error ?? new Error("sem chave");
    if (run !== liveRun) return;
    const c = Scribe.connect({ token: data.token, modelId: "scribe_v2_realtime", commitStrategy: CommitStrategy.VAD, languageCode: "por", microphone: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    conn = c;
    let failure: unknown;
    c.on(RealtimeEvents.SESSION_STARTED, () => { if (run === liveRun) set({ live: "on" }); });
    c.on(RealtimeEvents.PARTIAL_TRANSCRIPT, (d) => { if (run === liveRun) set({ partial: d.text ?? "" }); });
    c.on(RealtimeEvents.COMMITTED_TRANSCRIPT, (d) => { if (run === liveRun) { liveTries = 0; heard(d.text ?? ""); } });
    c.on(RealtimeEvents.ERROR, (e) => { failure = e; });
    c.on(RealtimeEvents.CLOSE, () => { void retry(failure); });
  } catch (e) { void retry(e); }
}
function closeLive() { liveRun++; try { conn?.close(); } catch { /* já fechada */ } conn = null; set({ live: "off", partial: "" }); }

/** Entra uma fala: vai para o leito atual e, se citar outro leito, sugere a troca. */
export function heard(raw: string) {
  const text = raw.trim();
  if (!text || NOISE.test(text)) { set({ partial: "" }); return; }
  const suggestion = detectBed(text, state.beds, state.current);
  set({ partial: "", captions: [...state.captions, { id: crypto.randomUUID(), t: Math.round(now()), admissionId: state.current, text }], ...(suggestion ? { suggestion } : {}) });
}

// ---------------------------------------------------------------- Gravação
function beginPart() {
  if (!stream) return;
  const id = state.sessionId!, index = partIndex, start = now();
  partStart = start;
  starts.set(index, start);
  const chunks: Blob[] = [];
  const rec = new MediaRecorder(stream, { audioBitsPerSecond: 32000, ...(mime.mime ? { mimeType: mime.mime } : {}) });
  let seq = 0;
  rec.ondataavailable = (e) => { if (e.data?.size) { chunks.push(e.data); void saveChunk(id, index, seq++, e.data); } };
  rec.onstop = () => {
    const blob = new Blob(chunks, { type: rec.mimeType || mime.mime || "audio/webm" });
    if (blob.size > 0 && state.sessionId === id) jobs.push(processPart(index, blob, start, Math.max(1, now() - start)));
  };
  rec.start(1000);
  recorder = rec;
  keepMeta(true);
}

function rotate() {
  const old = recorder;
  partIndex += 1;
  beginPart();
  if (old && old.state !== "inactive") old.stop();
}

function tick() {
  if (state.paused || state.phase !== "recording") return;
  const t = now();
  set({ elapsed: Math.floor(t) });
  keepMeta();
  if (t >= state.max) void finishRound("O tempo deste round terminou. Estou organizando o que foi gravado.");
  else if (shouldRotatePart(t - partStart)) rotate();
}

async function openMic() {
  stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
  // Outro aplicativo tomou o microfone (ligação, por exemplo): pausa em vez de gravar silêncio.
  stream.getAudioTracks()[0]?.addEventListener("ended", () => { if (state.phase === "recording" && !state.paused) { pauseRound(); set({ message: "O microfone foi interrompido. Toque em continuar para voltar a gravar." }); } });
  try {
    audioCtx = new AudioContext();
    const an = audioCtx.createAnalyser();
    an.fftSize = 512;
    audioCtx.createMediaStreamSource(stream).connect(an);
    const buf = new Uint8Array(an.fftSize);
    const loop = () => { an.getByteTimeDomainData(buf); let s = 0; for (const b of buf) { const v = (b - 128) / 128; s += v * v; } level = Math.min(1, Math.sqrt(s / buf.length) * 4); raf = requestAnimationFrame(loop); };
    loop();
  } catch { /* sem indicador de nível */ }
  try { lock = await (navigator as Navigator & { wakeLock?: { request: (t: string) => Promise<typeof lock> } }).wakeLock?.request("screen") ?? null; } catch { /* opcional */ }
}
function closeMic() {
  cancelAnimationFrame(raf); level = 0;
  stream?.getTracks().forEach((t) => t.stop()); stream = null;
  void audioCtx?.close().catch(() => undefined); audioCtx = null;
  void lock?.release?.().catch(() => undefined); lock = null;
}

function run(phase: RoundPhase = "recording") {
  runSince = Date.now();
  set({ phase, paused: false });
  window.clearInterval(timer);
  timer = window.setInterval(tick, 1000);
  window.addEventListener("beforeunload", hold);
}

const micError = (e: unknown) => (e as { name?: string })?.name === "NotAllowedError"
  ? "O microfone está bloqueado. Libere o microfone para este site nas configurações do navegador."
  : (e as Error)?.message || "Não consegui iniciar a gravação.";

async function createSession(beds: RoundBed[], team: string[], source: "live" | "upload") {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("Entre de novo na sua conta.");
  userId = session.user.id;
  const units = [...new Map(beds.map((b) => [b.unitId, b.unit])).entries()];
  const { data, error } = await supabase.from("ward_round_sessions").insert({
    user_id: userId, unit_id: units[0]?.[0] ?? null, unit_ids: units.map(([id]) => id), unit_name: units.map(([, n]) => n).join(", ").slice(0, 200),
    plan: beds as never, team: team as never, source, round_date: todayISO(), status: "recording", consent_confirmed_at: new Date().toISOString(),
  }).select("id").single();
  if (error || !data) throw new Error("Não consegui abrir o round. Confira a conexão e tente de novo.");
  done = new Map(); starts = new Map(); jobs = []; partIndex = 0; runBase = 0; runSince = null; saving = Promise.resolve(); liveTries = 0;
  set({ ...EMPTY, phase: "starting", sessionId: data.id, source, beds });
  return data.id;
}

/** Quanto dá para gravar agora. Sem resposta do servidor, vale o teto geral: ele confere de novo ao transcrever. */
async function roundRoom(): Promise<{ max: number; blocked: string | null }> {
  const a = await readVoiceAllowance().catch(() => null);
  return { max: Math.min(ROUND_MAX_SECONDS, a?.left?.roundNow ?? ROUND_MAX_SECONDS), blocked: roundBlocked(a) };
}

export async function startRound(beds: RoundBed[], team: string[]): Promise<string | null> {
  if (state.phase !== "idle") return "Já existe um round em andamento.";
  if (typeof MediaRecorder === "undefined") return "Este navegador não grava áudio. Use o Chrome, o Edge ou o Safari atualizado.";
  set({ ...EMPTY, phase: "starting" });
  const room = await roundRoom();
  if (room.blocked) { set(EMPTY); return room.blocked; }
  let id = "";
  try {
    await openMic();
    id = await createSession(beds, team, "live");
    set({ max: room.max });
    mime = pickRecorderMime((m) => MediaRecorder.isTypeSupported?.(m) ?? false);
    const first = beds[0]?.admissionId ?? null;
    set({ current: first, marks: first ? [{ t: 0, admissionId: first }] : [] });
    run();
    beginPart();
    void connectLive();
    return null;
  } catch (e) {
    closeMic();
    if (id) void supabase.from("ward_round_sessions").delete().eq("id", id).then(() => undefined);
    set(EMPTY);
    return micError(e);
  }
}

export function goToBed(admissionId: string) {
  if (state.phase !== "recording" || state.current === admissionId) { set({ suggestion: null }); return; }
  const t = Math.round(now() * 10) / 10;
  set({ current: admissionId, suggestion: null, marks: [...state.marks, { t, admissionId }] });
  keepMeta(true);
}
export const dismissSuggestion = () => set({ suggestion: null });

export function pauseRound() {
  if (state.phase !== "recording" || state.paused) return;
  if (recorder?.state === "recording") recorder.pause();
  runBase = now(); runSince = null;
  closeLive();
  set({ paused: true });
  keepMeta(true);
}
export async function resumeRound(): Promise<string | null> {
  if (state.phase !== "recording" || !state.paused) return null;
  try {
    if (stream?.getAudioTracks()[0]?.readyState !== "live") {
      // O microfone caiu durante a pausa: a gravação continua em uma parte nova.
      const old = recorder;
      closeMic();
      await openMic();
      runSince = Date.now();
      if (old && old.state !== "inactive") old.stop();
      partIndex += 1;
      beginPart();
    } else { recorder?.resume(); runSince = Date.now(); }
    set({ paused: false, message: "" });
    liveTries = 0;
    void connectLive();
    return null;
  } catch (e) { return micError(e); }
}

const stopRecorder = () => new Promise<void>((ok) => {
  const rec = recorder;
  recorder = null;
  if (!rec || rec.state === "inactive") { ok(); return; }
  const before = rec.onstop;
  rec.onstop = (e) => { before?.call(rec, e); ok(); };
  try { rec.stop(); } catch { ok(); }
  window.setTimeout(ok, 4000);
});

export async function finishRound(message = "") {
  if (state.phase !== "recording") return;
  closeLive();
  if (!state.paused) { runBase = now(); runSince = null; }
  window.clearInterval(timer);
  set({ phase: "sending", message, elapsed: Math.floor(runBase), suggestion: null });
  await stopRecorder();
  closeMic();
  await settle();
}

/** Espera as partes e organiza. Com parte em falha, para e deixa o médico decidir. */
async function settle() {
  await Promise.allSettled(jobs);
  jobs = [];
  persist();
  await saving;
  if (state.parts.some((p) => p.status === "error")) {
    set({ phase: "stuck", message: "Uma parte do áudio ainda não foi transcrita. Ela está guardada neste aparelho." });
    return;
  }
  await organize();
}

/** Pede a organização e acompanha pelo status: um round longo leva mais do que a conexão aguenta. */
export async function organize() {
  const id = state.sessionId;
  if (!id) return;
  set({ phase: "organizing", message: "" });
  const failure = await organizeSession(id, Math.round(runBase || state.elapsed));
  if (state.sessionId !== id) return;
  if (failure) { set({ phase: "stuck", message: failure }); return; }
  window.removeEventListener("beforeunload", hold);
  void forget(id);
  set({ ...EMPTY, readyId: id });
}

export async function organizeSession(id: string, durationSeconds?: number): Promise<string | null> {
  const since = new Date(Date.now() - 2000).toISOString();
  const { error } = await supabase.functions.invoke("round-structure", { body: { sessionId: id, background: true, durationSeconds } });
  const status = (error as { context?: { status?: number } } | null)?.context?.status;
  if (status === 403) return "Seu acesso não permite organizar agora. O áudio e a transcrição estão guardados.";
  for (let n = 0; n < 60; n++) {
    await sleep(n < 3 ? 1500 : 3000);
    const { data } = await supabase.from("ward_round_sessions").select("status,error_message,updated_at").eq("id", id).maybeSingle();
    if (!data || data.updated_at < since) { if (error && n > 3) break; continue; }
    if (data.status === "ready") return null;
    if (data.status === "error") return data.error_message || "Não consegui organizar agora. A transcrição ficou guardada.";
  }
  return "A organização demorou mais do que o esperado. O áudio e a transcrição estão guardados; tente organizar de novo.";
}

export async function retryParts() {
  const id = state.sessionId;
  if (!id || state.phase !== "stuck") return;
  set({ phase: "sending", message: "" });
  jobs = state.parts.filter((p) => p.status === "error").map(async ({ index }) => {
    const blob = await readPart(id, index, mime.mime || "audio/webm");
    if (blob) await processPart(index, blob, starts.get(index) ?? 0, partSeconds(index));
  });
  await settle();
}
const partSeconds = (index: number) => {
  const s = starts.get(index) ?? 0, next = Math.min(...[...starts.values()].filter((x) => x > s), runBase || s + ROUND_PART_SECONDS);
  return Math.max(1, next - s);
};

/** Sai do round sem organizar; o que foi enviado fica no histórico. */
export async function leaveRound() {
  const id = state.sessionId;
  closeLive(); closeMic(); window.clearInterval(timer); window.removeEventListener("beforeunload", hold);
  if (id) await supabase.from("ward_round_sessions").update({ status: "error", error_message: "Round não organizado", ended_at: new Date().toISOString() }).eq("id", id);
  set(EMPTY);
}

// ---------------------------------------------------------------- Retomar
export async function unfinishedRounds(): Promise<Unfinished[]> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session || state.phase !== "idle") return [];
  const metas = (await readMetas<Meta>()).filter((m) => m?.userId === session.user.id);
  for (const m of metas) if (Date.now() - m.savedAt > 7 * 86_400_000) void forget(m.sessionId);
  return metas.filter((m) => Date.now() - m.savedAt < 7 * 86_400_000).sort((a, b) => b.savedAt - a.savedAt);
}
export const discardUnfinished = async (id: string) => {
  await supabase.from("ward_round_sessions").update({ status: "error", error_message: "Round interrompido", ended_at: new Date().toISOString() }).eq("id", id);
  await forget(id);
};

/** Recupera um round interrompido: envia o que ficou no aparelho e continua gravando ou organiza. */
export async function recoverRound(id: string, then: "record" | "organize"): Promise<string | null> {
  if (state.phase !== "idle") return "Já existe um round em andamento.";
  const m = (await readMetas<Meta>()).find((x) => x.sessionId === id);
  if (!m) return "Não encontrei esse round neste aparelho.";
  set({ ...EMPTY, phase: "starting" });
  const { data: row } = await supabase.from("ward_round_sessions").select("part_transcripts").eq("id", id).maybeSingle();
  if (!row) { set(EMPTY); return "Não consegui abrir esse round agora. Confira a conexão."; }
  userId = m.userId; mime = { mime: m.mime, ext: m.ext };
  done = new Map(((row.part_transcripts as unknown as RoundPart[]) ?? []).map((p) => [p.index, p]));
  starts = new Map([...[...done.values()].map((p) => [p.index, p.start] as const), ...m.parts.map((p) => [p.index, p.start] as const)]);
  runBase = m.elapsed; runSince = null; saving = Promise.resolve(); jobs = []; liveTries = 0;
  partIndex = Math.max(-1, ...starts.keys());
  const room = then === "record" ? await roundRoom() : null;
  if (room?.blocked) { set(EMPTY); return `${room.blocked} Toque em Encerrar e organizar para usar o que já foi gravado.`; }
  try { if (then === "record") await openMic(); } catch (e) { set(EMPTY); return micError(e); }
  set({
    ...EMPTY, phase: "sending", sessionId: id, max: Math.min(ROUND_MAX_SECONDS, m.elapsed + (room?.max ?? 0)), source: m.source, beds: m.beds, marks: m.marks, captions: m.captions, current: m.current, elapsed: Math.floor(m.elapsed),
    parts: [...done.keys()].map((index) => ({ index, status: "done" as const })),
  });
  jobs = m.parts.filter((p) => !done.has(p.index)).map(async (p) => {
    const blob = await readPart(id, p.index, m.mime || "audio/webm");
    if (blob) await processPart(p.index, blob, p.start, partSeconds(p.index));
  });
  if (then === "record") { partIndex += 1; run(); beginPart(); void connectLive(); }
  else await settle();
  return null;
}

// ---------------------------------------------------------------- Áudio enviado
const audioLength = (file: File) => new Promise<number | null>((ok) => {
  const url = URL.createObjectURL(file), el = document.createElement("audio");
  const end = (v: number | null) => { URL.revokeObjectURL(url); ok(v); };
  el.preload = "metadata";
  el.onloadedmetadata = () => end(Number.isFinite(el.duration) && el.duration > 0 ? el.duration : null);
  el.onerror = () => end(null);
  window.setTimeout(() => end(null), 5000);
  el.src = url;
});
const DIRECT_BYTES = 23 * 1024 * 1024;

export async function uploadRound(file: File, beds: RoundBed[], team: string[]): Promise<string | null> {
  if (state.phase !== "idle") return "Já existe um round em andamento.";
  if (file.size > MAX_IMPORT_BYTES) return "O áudio passa de 200 MB. Envie em MP3 ou M4A, que são mais leves.";
  const invalid = validateImportFile(file.name, file.type, file.size);
  if (invalid) return invalid;
  set({ ...EMPTY, phase: "starting", source: "upload", message: "Abrindo o áudio..." });
  let opened = false;
  try {
    const [length, room] = await Promise.all([audioLength(file), roundRoom()]);
    if (room.blocked) { set(EMPTY); return room.blocked; }
    const long = `O áudio é maior que o seu tempo disponível agora, de ${voiceTime(room.max)}. Envie um trecho menor.`;
    if (length && length > room.max + 60) { set(EMPTY); return long; }
    const direct = directSendMime(file.name, file.type);
    let pieces: { start: number; seconds: number; make: () => Blob }[] = [];
    if (direct && length && length <= ROUND_PART_SECONDS + 60 && file.size <= DIRECT_BYTES) pieces = [{ start: 0, seconds: length, make: () => new Blob([file], { type: direct }) }];
    else {
      try {
        const Ctx = window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
        const buffer = await new Ctx(1, IMPORT_SAMPLE_RATE, IMPORT_SAMPLE_RATE).decodeAudioData(await file.arrayBuffer());
        if (buffer.duration > room.max + 60) { set(EMPTY); return long; }
        const rate = buffer.sampleRate, ch = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
        const bounds = [0, ...findSplitPoints(ch[0], rate, Math.min(ROUND_PART_SECONDS, (ROUND_PART_SECONDS * IMPORT_SAMPLE_RATE) / rate)), ch[0].length];
        pieces = bounds.slice(0, -1).map((from, i) => ({
          start: from / rate, seconds: (bounds[i + 1] - from) / rate,
          make: () => {
            const mono = new Float32Array(bounds[i + 1] - from);
            for (const c of ch) for (let k = 0; k < mono.length; k++) mono[k] += c[from + k] / ch.length;
            return new Blob([encodeWavPcm16(mono, rate)], { type: "audio/wav" });
          },
        }));
      } catch (e) {
        console.warn("[round] não abriu o áudio aqui; envio direto", e);
        if (!direct || file.size > DIRECT_BYTES) { set(EMPTY); return "Este aparelho não conseguiu abrir o áudio. Tente em MP3 ou M4A, ou envie pelo computador."; }
        pieces = [{ start: 0, seconds: length ?? 0, make: () => new Blob([file], { type: direct }) }];
      }
    }
    const id = await createSession(beds, team, "upload");
    opened = true;
    mime = { mime: pieces.length > 1 ? "audio/wav" : direct ?? "audio/wav", ext: "" };
    const last = pieces[pieces.length - 1];
    runBase = last.start + last.seconds;
    set({ phase: "sending", total: pieces.length, elapsed: Math.floor(runBase) });
    window.addEventListener("beforeunload", hold);
    pieces.forEach((p, i) => starts.set(i, p.start));
    keepMeta(true);
    let next = 0;
    const worker = async () => {
      while (next < pieces.length) {
        const i = next++, blob = pieces[i].make();
        await saveChunk(id, i, 0, blob);
        await processPart(i, blob, pieces[i].start, pieces[i].seconds);
      }
    };
    jobs = [worker(), worker()];
    void settle();
    return null;
  } catch (e) {
    if (!opened) set(EMPTY); else set({ phase: "stuck", message: "Não consegui enviar o áudio inteiro. Tente de novo." });
    return (e as Error)?.message || "Não consegui abrir o áudio.";
  }
}

export const clearReady = () => set({ readyId: null });
if (typeof window !== "undefined") window.addEventListener("online", () => { if (state.phase === "stuck" && state.parts.some((p) => p.status === "error")) void retryParts(); });
