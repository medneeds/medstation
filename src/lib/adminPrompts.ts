// Ajudas puras da Central de prompts do painel (src/pages/admin/AdminPrompts.tsx).
// O texto dos prompts nunca vem no pacote do site: chega só pela função admin-prompts (admin).

export const PROMPTS_REPO_URL = "https://github.com/medneeds/medstation/blob/medstation-new";

export type PromptPiece = { text: string; kind: "plain" | "mark" | "hit" | "code" };

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * Divide o texto em pedaços para destacar: ⟦...⟧ (dado do atendimento), ${...} (parte que muda,
 * nos textos do código) e o termo buscado (sem diferenciar acento nem maiúscula).
 */
export function splitPromptText(text: string, query = ""): PromptPiece[] {
  const base: PromptPiece[] = [];
  const re = /⟦[^⟧]*⟧|\$\{[^}]*\}/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index! > last) base.push({ text: text.slice(last, m.index), kind: "plain" });
    base.push({ text: m[0], kind: m[0].startsWith("⟦") ? "mark" : "code" });
    last = m.index! + m[0].length;
  }
  if (last < text.length) base.push({ text: text.slice(last), kind: "plain" });
  const q = norm(query.trim());
  if (q.length < 2) return base;
  return base.flatMap((p) => {
    if (p.kind !== "plain") return [p];
    const out: PromptPiece[] = [];
    // A normalização NFD pode mudar o tamanho: busca posição por posição no texto original.
    const hay = norm(p.text);
    if (hay.length !== p.text.length) return [p];
    let from = 0;
    let at = hay.indexOf(q);
    while (at >= 0) {
      if (at > from) out.push({ text: p.text.slice(from, at), kind: "plain" });
      out.push({ text: p.text.slice(at, at + q.length), kind: "hit" });
      from = at + q.length;
      at = hay.indexOf(q, from);
    }
    if (from < p.text.length) out.push({ text: p.text.slice(from), kind: "plain" });
    return out;
  });
}

/** Link do arquivo no GitHub (linha quando houver). */
export function repoLink(file: string, line?: number): string | null {
  if (!file || file.startsWith("(")) return null;
  return `${PROMPTS_REPO_URL}/${file}${line ? `#L${line}` : ""}`;
}

export function formatChars(n: number): string {
  return `${n.toLocaleString("pt-BR")} caracteres`;
}
