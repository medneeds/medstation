// Trechos da transcrição do round com tempo e voz. Regras puras, sem dependências (testadas no vitest).

export interface RoundSegment {
  /** Segundos desde o começo da parte. */
  s: number;
  e: number;
  /** Voz dentro da parte: "A", "B"... Vazio quando o serviço não separou as vozes. */
  v: string;
  t: string;
}

export interface SttWord { text?: string; start?: number | null; end?: number | null; type?: string; speaker_id?: string | null }

const MAX_CHARS = 260;
const PAUSE_SECONDS = 1.6;
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Junta palavras em falas: quebra quando muda a voz, na pausa longa e no fim da frase de uma fala comprida. */
export function wordsToSegments(words: SttWord[]): RoundSegment[] {
  const names = new Map<string, string>();
  const voice = (id?: string | null) => {
    if (!id) return "";
    if (!names.has(id)) names.set(id, names.size < 26 ? String.fromCharCode(65 + names.size) : "Z");
    return names.get(id)!;
  };
  const out: RoundSegment[] = [];
  let cur: RoundSegment | null = null;
  const push = () => { if (cur && cur.t.trim()) out.push({ ...cur, t: cur.t.replace(/\s+/g, " ").trim() }); cur = null; };
  for (const w of words) {
    const text = w.text ?? "";
    if (w.type === "audio_event") continue;
    if (w.type === "spacing") { if (cur) cur.t += text || " "; continue; }
    const start: number = typeof w.start === "number" ? w.start : cur?.e ?? 0;
    const end = typeof w.end === "number" ? w.end : start;
    const v = voice(w.speaker_id);
    if (cur && (cur.v !== v || start - cur.e > PAUSE_SECONDS || (cur.t.length > MAX_CHARS && /[.!?…]\s*$/.test(cur.t)) || cur.t.length > MAX_CHARS * 2)) push();
    if (!cur) cur = { s: round1(start), e: round1(end), v, t: "" };
    cur.t += text;
    cur.e = round1(Math.max(cur.e, end));
  }
  push();
  return out;
}

/** Sem tempos do serviço: divide o texto em frases e distribui o tempo pelo tamanho. É aproximado. */
export function textToSegments(text: string, seconds: number): RoundSegment[] {
  const sentences = text.replace(/\s+/g, " ").trim().split(/(?<=[.!?…])\s+/).filter(Boolean);
  const blocks: string[] = [];
  for (const s of sentences) {
    const last = blocks[blocks.length - 1];
    if (last !== undefined && last.length + s.length < MAX_CHARS) blocks[blocks.length - 1] = `${last} ${s}`;
    else blocks.push(s);
  }
  const total = blocks.reduce((n, b) => n + b.length, 0) || 1;
  let at = 0;
  return blocks.map((b) => {
    const s = at;
    at += (b.length / total) * Math.max(0, seconds);
    return { s: round1(s), e: round1(at), v: "", t: b };
  });
}
