import { supabase } from "@/integrations/supabase/client";
import { ALL_ASSISTANTS } from "@/lib/discoveryPaths";
import type { StudioThread } from "@/lib/studio";
import { looseLike, rankFound, type Found, type FoundKind, type Wanted } from "@/lib/smartSearch";

const TOOLS = new Map<string, { title: string; url: string }>([
  ...ALL_ASSISTANTS.map((a) => [a.slug, { title: a.title, url: a.url }] as const),
  ["operador", { title: "Modo Operador", url: "/operador" }] as const,
]);
const DOC: Record<string, string> = { laudo: "Laudo", relatorio: "Relatório", atestado: "Atestado" };
type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : JSON.stringify(v));
const one = (v: unknown): Row => ((Array.isArray(v) ? v[0] : v) ?? {}) as Row;

interface Source { kind: FoundKind; table: string; select: string; fields: string[]; date: string; owner?: string; map: (r: Row) => Found | null }

const talk = (id: unknown, agent: unknown, name: unknown, body: unknown, at: unknown): Found | null => {
  const tool = TOOLS.get(str(agent));
  return tool ? { key: `conversa:${id}`, kind: "conversa", source: tool.title, title: str(name) || "Conversa", body: str(body), at: str(at), to: tool.url, state: { openConversation: id } } : null;
};

const SOURCES: Source[] = [
  { kind: "conversa", table: "conversations", select: "id,agent_type,name,last_message,updated_at", fields: ["name", "last_message"], date: "updated_at",
    map: (r) => talk(r.id, r.agent_type, r.name, r.last_message, r.updated_at) },
  { kind: "atendimento", table: "cases", select: "id,title,chief_complaint,notes,updated_at", fields: ["title", "chief_complaint", "notes"], date: "updated_at",
    map: (r) => ({ key: `caso:${r.id}`, kind: "atendimento", source: "Atendimento", title: str(r.title), body: `${str(r.chief_complaint)} ${str(r.notes)}`, at: str(r.updated_at), to: `/cases/${r.id}` }) },
  { kind: "cofre", table: "notes", select: "id,title,content,updated_at", fields: ["title", "content"], date: "updated_at",
    map: (r) => ({ key: `nota:${r.id}`, kind: "cofre", source: "Nota", title: str(r.title), body: str(r.content).replace(/<[^>]+>/g, " "), at: str(r.updated_at), to: `/notes/${r.id}` }) },
  { kind: "cofre", table: "vault_files", select: "id,name,created_at", fields: ["name"], date: "created_at",
    map: (r) => ({ key: `arquivo:${r.id}`, kind: "cofre", source: "Arquivo do Cofre", title: str(r.name), body: "", at: str(r.created_at), to: "/notes" }) },
  { kind: "documento", table: "prescription_library", select: "id,title,indication,content,updated_at", fields: ["title", "indication", "content"], date: "updated_at",
    map: (r) => ({ key: `modelo:${r.id}`, kind: "documento", source: "Prescrição salva", title: str(r.title), body: `${str(r.indication)} ${str(r.content)}`, at: str(r.updated_at), to: "/prescricoes" }) },
  { kind: "documento", table: "prescriptions", select: "id,prescription_number,diagnosis,observations,medications,updated_at,patients(name)", fields: ["prescription_number", "diagnosis", "observations"], date: "updated_at",
    map: (r) => ({ key: `receita:${r.id}`, kind: "documento", source: "Receita", title: `Receita ${str(r.prescription_number)}${one(r.patients).name ? `, ${str(one(r.patients).name)}` : ""}`, body: `${str(r.diagnosis)} ${str(r.observations)}`, at: str(r.updated_at), to: `/prescricoes/${r.id}` }) },
  { kind: "documento", table: "exam_requests", select: "id,request_number,clinical_indication,observations,updated_at,patients(name)", fields: ["request_number", "clinical_indication", "observations"], date: "updated_at",
    map: (r) => ({ key: `requisicao:${r.id}`, kind: "documento", source: "Requisição", title: `Requisição ${str(r.request_number)}${one(r.patients).name ? `, ${str(one(r.patients).name)}` : ""}`, body: `${str(r.clinical_indication)} ${str(r.observations)}`, at: str(r.updated_at), to: `/exames/${r.id}` }) },
  { kind: "documento", table: "medical_documents", select: "id,title,document_type,content,diagnosis,updated_at", fields: ["title", "content", "diagnosis"], date: "updated_at",
    map: (r) => ({ key: `documento:${r.id}`, kind: "documento", source: DOC[str(r.document_type)] ?? "Documento", title: str(r.title), body: `${str(r.diagnosis)} ${str(r.content)}`, at: str(r.updated_at), to: `/documentos/${r.id}` }) },
  { kind: "paciente", table: "patients", select: "id,name,notes,updated_at", fields: ["name", "notes"], date: "updated_at",
    map: (r) => ({ key: `paciente:${r.id}`, kind: "paciente", source: "Paciente", title: str(r.name), body: str(r.notes), at: str(r.updated_at), to: `/patients/${r.id}` }) },
  { kind: "leito", table: "ward_admissions", select: "id,patient_name,main_diagnosis,notes,discharge_summary,status,updated_at", fields: ["patient_name", "main_diagnosis", "notes", "discharge_summary"], date: "updated_at",
    map: (r) => ({ key: `leito:${r.id}`, kind: "leito", source: r.status === "active" ? "Leito" : "Alta", title: str(r.patient_name), body: `${str(r.main_diagnosis)} ${str(r.notes)} ${str(r.discharge_summary)}`, at: str(r.updated_at), to: r.status === "active" ? "/rotina" : "/rotina/arquivo" }) },
  { kind: "leito", table: "ward_rounds", select: "id,content,updated_at,ward_admissions(patient_name)", fields: ["content"], date: "updated_at",
    map: (r) => ({ key: `evolucao:${r.id}`, kind: "leito", source: "Evolução", title: str(one(r.ward_admissions).patient_name) || "Evolução do dia", body: str(r.content), at: str(r.updated_at), to: "/rotina" }) },
  { kind: "leito", table: "ward_round_items", select: "id,session_id,bed_label,patient_label,content,updated_at", fields: ["patient_label", "content"], date: "updated_at",
    map: (r) => ({ key: `round:${r.id}`, kind: "leito", source: r.bed_label ? `Round, leito ${str(r.bed_label)}` : "Round", title: str(r.patient_label) || "Round", body: str(r.content), at: str(r.updated_at), to: `/rotina/round/${str(r.session_id)}` }) },
  // Dentro das conversas: acha o resultado pelo que está escrito nele.
  { kind: "conversa", table: "messages", select: "id,content,created_at,conversations!inner(id,user_id,agent_type,name)", fields: ["content"], date: "created_at", owner: "conversations.user_id",
    map: (r) => { const c = one(r.conversations); return talk(c.id, c.agent_type, c.name, r.content, r.created_at); } },
];

const studioFound = (threads: StudioThread[]): Found[] => threads.map((t) => ({
  key: `studio:${t.id}`, kind: "conversa" as const, source: "Studio", title: t.title, body: t.messages.map((m) => m.content).join("\n"), at: new Date(t.updatedAt).toISOString(), to: `/studio/${t.id}`,
}));

// A lista de tabelas é dinâmica; o cliente tipado não acompanha, então a consulta é montada com um tipo mínimo.
interface Q extends PromiseLike<{ data: Row[] | null; error: unknown }> { eq(c: string, v: string): Q; or(f: string): Q; gte(c: string, v: string): Q; lt(c: string, v: string): Q; order(c: string, o: { ascending: boolean }): Q; limit(n: number): Q; abortSignal(s: AbortSignal): Q }
const from = (table: string) => supabase.from(table as never) as unknown as { select(s: string): Q };

/** Procura em tudo o que o médico já gerou. "partial" avisa quando alguma parte não respondeu. */
export async function searchEverything(want: Wanted, studio: StudioThread[], signal: AbortSignal): Promise<{ items: Found[]; partial: boolean }> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return { items: [], partial: false };
  let partial = false;
  const lists = await Promise.all(SOURCES.filter((s) => (!want.kind || s.kind === want.kind) && (want.terms.length > 0 || s.table !== "messages")).map(async (s) => {
    let q = from(s.table).select(s.select).eq(s.owner ?? "user_id", session.user.id);
    for (const t of want.terms) q = q.or(s.fields.map((f) => `${f}.ilike.${looseLike(t)}`).join(","));
    if (want.since) q = q.gte(s.date, want.since.toISOString());
    if (want.until) q = q.lt(s.date, want.until.toISOString());
    try {
      const { data, error } = await q.order(s.date, { ascending: false }).limit(40).abortSignal(signal);
      if (error) { partial = true; return []; }
      return (data ?? []).map(s.map).filter((x): x is Found => !!x && !!x.title);
    } catch { partial = true; return []; }
  }));
  return { items: rankFound([...lists.flat(), ...studioFound(studio)], want).slice(0, 40), partial };
}

/** O que foi mexido por último, para a busca já abrir útil. Só nomes, sem trechos. */
export const recentWork = (studio: StudioThread[], signal: AbortSignal) =>
  searchEverything({ terms: [], kind: null, since: null, until: null }, studio, signal).then(({ items, partial }) => ({ items: [...items].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6), partial }));
