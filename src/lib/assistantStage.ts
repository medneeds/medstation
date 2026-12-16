import { Workflow } from "lucide-react";
import { ALL_ASSISTANTS, type DiscoveryTool } from "@/lib/discoveryPaths";

/** Tudo que abre como conversa de assistente: os doze e o Modo Operador. */
export const STAGE_TOOLS: DiscoveryTool[] = [
  ...ALL_ASSISTANTS,
  { slug: "operador", title: "Modo Operador", description: "Documentos e burocracia", url: "/operador", icon: Workflow },
];
export const stageTool = (slug: string) => STAGE_TOOLS.find((t) => t.slug === slug);

/** Assistente do endereço, ou null fora deles. */
export const stageSlug = (pathname: string): string | null => {
  const seg = pathname.split("/").filter(Boolean)[0] ?? "";
  return stageTool(seg) ? seg : null;
};

export type Split = [left: string, right: string];

/** Assistentes que ficam abertos ao mesmo tempo. O usado há mais tempo é fechado; a conversa dele está salva. */
export const MAX_OPEN = 6;
export function touchOpen(open: string[], slugs: string[], keep: string[] = []): string[] {
  const next = [...open.filter((s) => !slugs.includes(s)), ...slugs];
  while (next.length > MAX_OPEN) {
    const i = next.findIndex((s) => !keep.includes(s) && !slugs.includes(s));
    if (i < 0) break;
    next.splice(i, 1);
  }
  return next.length === open.length && next.every((s, i) => s === open[i]) ? open : next;
}

/** Quem aparece: o par dividido, se o assistente atual faz parte dele; senão, só o atual. */
export const visibleSlugs = (current: string | null, split: Split | null, wide: boolean): string[] =>
  !current ? [] : wide && split?.includes(current) ? split : [current];

/** Coloca `slug` ao lado do atual. Se já há divisão, troca o outro lado. */
export function splitWith(current: string, split: Split | null, slug: string): Split | null {
  if (slug === current) return split;
  if (split?.includes(current)) return split[0] === current ? [current, slug] : [slug, current];
  return [current, slug];
}

/** Texto levado de um assistente ao campo do outro. Nada é enviado sem o médico conferir. */
export const INSERT_EVENT = "ms:assistant-insert";
export interface InsertDetail { to: string; text: string }
export const joinDraft = (draft: string, text: string) => (draft.trim() ? `${draft.trimEnd()}\n\n${text}` : text);
