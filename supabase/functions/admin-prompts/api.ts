// Respostas da Central de prompts (só leitura). Puro: index.ts só confere o admin e chama aqui.
import { GROUP_LABELS, PROMPT_ENTRIES, SAMPLE_TODAY, findEntry, type PromptGroup } from "./catalog.ts";
import { DEV_DOCS, SOURCE_PROMPTS } from "./generated.ts";

export const MAX_SEARCH_RESULTS = 80;
export const MIN_QUERY_CHARS = 2;

export type PromptsRequest =
  | { action: "list" }
  | { action: "entry"; id: string; variant?: string }
  | { action: "source"; id: string }
  | { action: "doc"; id: string }
  | { action: "search"; q: string };

export function parsePromptsRequest(body: unknown): PromptsRequest | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const str = (v: unknown, max = 300) => (typeof v === "string" && v.length > 0 && v.length <= max ? v : null);
  switch (b.action) {
    case "list": return { action: "list" };
    case "entry": { const id = str(b.id); if (!id) return null; const variant = str(b.variant) ?? undefined; return { action: "entry", id, variant }; }
    case "source": { const id = str(b.id); return id ? { action: "source", id } : null; }
    case "doc": { const id = str(b.id); return id ? { action: "doc", id } : null; }
    case "search": { const q = str(b.q, 120)?.trim(); return q && q.length >= MIN_QUERY_CHARS ? { action: "search", q } : null; }
    default: return null;
  }
}

function snippet(text: string, at: number, len: number): string {
  const start = Math.max(0, at - 70);
  const end = Math.min(text.length, at + len + 90);
  return (start > 0 ? "…" : "") + text.slice(start, end).replace(/\s+/g, " ").trim() + (end < text.length ? "…" : "");
}

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export interface SearchHit { kind: "montado" | "codigo" | "dev"; id: string; variant?: string; title: string; snippet: string; count: number }

export function search(q: string): SearchHit[] {
  const needle = norm(q);
  const hits: SearchHit[] = [];
  const scan = (text: string, make: (snip: string, count: number) => SearchHit) => {
    const hay = norm(text);
    let at = hay.indexOf(needle);
    if (at < 0) return;
    const first = at;
    let count = 0;
    while (at >= 0) { count++; at = hay.indexOf(needle, at + needle.length); }
    hits.push(make(snippet(text, first, needle.length), count));
  };
  for (const e of PROMPT_ENTRIES) {
    for (const v of e.variants) {
      scan(e.render(v.id), (s, c) => ({ kind: "montado", id: e.id, variant: v.id, title: e.variants.length > 1 ? `${e.title} · ${v.label}` : e.title, snippet: s, count: c }));
    }
  }
  for (const p of SOURCE_PROMPTS) scan(p.text, (s, c) => ({ kind: "codigo", id: p.id, title: `${p.name} · ${p.file}:${p.line}`, snippet: s, count: c }));
  for (const d of DEV_DOCS) scan(d.text, (s, c) => ({ kind: "dev", id: d.id, title: d.path, snippet: s, count: c }));
  return hits.slice(0, MAX_SEARCH_RESULTS);
}

/** Resposta para um pedido válido; null quando o item não existe. */
export function answer(req: PromptsRequest): unknown | null {
  switch (req.action) {
    case "list": {
      const groups = (Object.keys(GROUP_LABELS) as PromptGroup[]).map((g) => ({
        id: g,
        label: GROUP_LABELS[g],
        entries: PROMPT_ENTRIES.filter((e) => e.group === g).map((e) => ({ id: e.id, title: e.title, summary: e.summary, variants: e.variants.length })),
      }));
      const fns = [...new Set(SOURCE_PROMPTS.map((p) => p.fn))].sort();
      return {
        sampleDate: SAMPLE_TODAY,
        groups,
        source: fns.map((fn) => ({
          fn,
          items: SOURCE_PROMPTS.filter((p) => p.fn === fn).map(({ id, file, line, name, chars }) => ({ id, file, line, name, chars })),
        })),
        docs: DEV_DOCS.map(({ id, kind, path, summary }) => ({ id, kind, path, summary })),
        totals: {
          assembled: PROMPT_ENTRIES.reduce((n, e) => n + e.variants.length, 0),
          source: SOURCE_PROMPTS.length,
          docs: DEV_DOCS.length,
        },
      };
    }
    case "entry": {
      const e = findEntry(req.id);
      if (!e) return null;
      const v = e.variants.find((x) => x.id === req.variant) ?? e.variants[0];
      const text = e.render(v.id);
      return {
        id: e.id, title: e.title, summary: e.summary, group: e.group, files: e.files,
        variants: e.variants.map(({ id, label }) => ({ id, label })),
        variant: v.id, model: e.modelFor(v.id), chars: text.length, text, sampleDate: SAMPLE_TODAY,
      };
    }
    case "source": {
      const p = SOURCE_PROMPTS.find((x) => x.id === req.id);
      return p ?? null;
    }
    case "doc": {
      const d = DEV_DOCS.find((x) => x.id === req.id);
      return d ?? null;
    }
    case "search":
      return { q: req.q, hits: search(req.q) };
  }
}
