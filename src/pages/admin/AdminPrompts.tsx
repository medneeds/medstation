import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Check, Code2, Copy, ExternalLink, FileText, Loader2, Search, Sparkles, Terminal, X } from "lucide-react";
import { formatChars, repoLink, splitPromptText } from "@/lib/adminPrompts";

type Tab = "montado" | "codigo" | "dev";

interface ListResponse {
  sampleDate: string;
  groups: Array<{ id: string; label: string; entries: Array<{ id: string; title: string; summary: string; variants: number }> }>;
  source: Array<{ fn: string; items: Array<{ id: string; file: string; line: number; name: string; chars: number }> }>;
  docs: Array<{ id: string; kind: "orientacoes" | "comandos" | "documentos"; path: string; summary: string }>;
  totals: { assembled: number; source: number; docs: number };
}
interface EntryResponse {
  id: string; title: string; summary: string; files: string[];
  variants: Array<{ id: string; label: string }>; variant: string; model: string; chars: number; text: string; sampleDate: string;
}
interface SourceResponse { id: string; fn: string; file: string; line: number; name: string; chars: number; text: string }
interface DocResponse { id: string; kind: string; path: string; summary: string; text: string }
interface SearchHit { kind: Tab; id: string; variant?: string; title: string; snippet: string; count: number }

type Selected =
  | { tab: "montado"; data: EntryResponse }
  | { tab: "codigo"; data: SourceResponse }
  | { tab: "dev"; data: DocResponse };

async function callPrompts<T>(body: Record<string, unknown>): Promise<T> {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-prompts`, {
    method: "POST",
    headers: { Authorization: `Bearer ${session?.access_token ?? ""}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error ?? `admin-prompts (${res.status})`);
  return json as T;
}

const TABS: Array<{ id: Tab; label: string; icon: typeof Sparkles; hint: string }> = [
  { id: "montado", label: "Montado", icon: Sparkles, hint: "Texto exato que cada assistente recebe" },
  { id: "codigo", label: "No código", icon: Code2, hint: "Todo prompt escrito nas funções do servidor" },
  { id: "dev", label: "Desenvolvimento", icon: Terminal, hint: "Orientações e comandos" },
];
const DOC_KIND_LABEL: Record<string, string> = { orientacoes: "Orientações", comandos: "Comandos", documentos: "Documentos" };

function PromptText({ text, query }: { text: string; query: string }) {
  const pieces = useMemo(() => splitPromptText(text, query), [text, query]);
  return (
    <pre className="work-read whitespace-pre-wrap break-words rounded-xl border border-border bg-card p-3 font-mono text-[12px] leading-relaxed sm:p-4 sm:text-[13px]">
      {pieces.map((p, i) =>
        p.kind === "plain" ? <span key={i}>{p.text}</span>
          : p.kind === "hit" ? <mark key={i} className="rounded bg-amber-200 px-0.5 text-foreground dark:bg-amber-500/40">{p.text}</mark>
            : <span key={i} className={p.kind === "mark" ? "rounded bg-primary/10 px-1 text-primary" : "rounded bg-muted px-1 text-muted-foreground"}>{p.text}</span>,
      )}
    </pre>
  );
}

function Meta({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-card px-3 py-2">
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-0.5 break-words text-sm">{children}</div>
    </div>
  );
}

export default function AdminPrompts() {
  const [list, setList] = useState<ListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("montado");
  const [selected, setSelected] = useState<Selected | null>(null);
  const [loadingItem, setLoadingItem] = useState(false);
  const [query, setQuery] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [copied, setCopied] = useState(false);

  const open = useCallback(async (t: Tab, id: string, variant?: string) => {
    setLoadingItem(true);
    setError(null);
    try {
      if (t === "montado") setSelected({ tab: t, data: await callPrompts<EntryResponse>({ action: "entry", id, variant }) });
      else if (t === "codigo") setSelected({ tab: t, data: await callPrompts<SourceResponse>({ action: "source", id }) });
      else setSelected({ tab: t, data: await callPrompts<DocResponse>({ action: "doc", id }) });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoadingItem(false);
    }
  }, []);

  useEffect(() => {
    callPrompts<ListResponse>({ action: "list" })
      .then((l) => {
        setList(l);
        const first = l.groups[0]?.entries[0];
        if (first) void open("montado", first.id);
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [open]);

  const runSearch = async () => {
    const q = query.trim();
    if (q.length < 2) { setHits(null); setActiveQuery(""); return; }
    setSearching(true);
    try {
      const r = await callPrompts<{ hits: Array<Omit<SearchHit, "kind"> & { kind: string }> }>({ action: "search", q });
      setHits(r.hits.map((h) => ({ ...h, kind: (h.kind === "montado" ? "montado" : h.kind === "codigo" ? "codigo" : "dev") as Tab })));
      setActiveQuery(q);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSearching(false);
    }
  };

  const clearSearch = () => { setQuery(""); setActiveQuery(""); setHits(null); };

  const copy = async () => {
    if (!selected) return;
    await navigator.clipboard.writeText(selected.data.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const isActive = (t: Tab, id: string) => selected?.tab === t && selected.data.id === id;
  const itemClass = (active: boolean) =>
    `block w-full rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors ${active ? "bg-primary/10 text-foreground" : "hover:bg-muted"}`;

  return (
    <div className="prompts-root space-y-4 p-3 sm:p-6">
      <header className="flex flex-wrap items-center gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-semibold">Central de prompts</h1>
            <Badge variant="secondary">Somente leitura · só admin</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            O que cada assistente recebe, montado pelo mesmo código que atende os médicos, e as orientações de desenvolvimento.
          </p>
        </div>
        <form
          className="prompts-search flex w-full items-center gap-2 sm:ml-auto sm:w-auto"
          onSubmit={(e) => { e.preventDefault(); void runSearch(); }}
          role="search"
        >
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar em todos os prompts e regras (ex.: dieta)"
              aria-label="Buscar em todos os prompts e orientações"
              className="pl-8"
            />
          </div>
          <Button type="submit" variant="secondary" disabled={searching}>
            {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : "Buscar"}
          </Button>
        </form>
      </header>

      {/* Só aparece quando a Central fica estreita demais (menu do painel aberto no celular). */}
      <p className="prompts-narrow-hint rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm font-medium text-foreground" role="note">
        Área estreita. Toque no botão de recolher, no topo do menu à esquerda, para ler os textos.
      </p>

      {error && <Card className="border-destructive/40 p-3 text-sm text-destructive">{error}</Card>}

      {!list && !error && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Montando a central…</div>
      )}

      {list && (
        <div className="prompts-grid grid grid-cols-[300px_minmax(0,1fr)] gap-4">
          <aside className="space-y-3">
            {!hits && (
              <div className="prompts-tabs grid grid-cols-3 gap-1 rounded-xl border border-border bg-card p-1" role="tablist" aria-label="Camadas da central">
                {TABS.map((t) => (
                  <button
                    key={t.id}
                    role="tab"
                    aria-selected={tab === t.id}
                    title={t.hint}
                    onClick={() => setTab(t.id)}
                    className={`flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium ${tab === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}
                  >
                    <t.icon className="h-3.5 w-3.5" /> {t.label}
                  </button>
                ))}
              </div>
            )}

            {/* Central estreita (celular, tablet ou menu do painel aberto): seletor compacto no lugar da árvore longa. */}
            <label className="prompts-compact-only text-xs text-muted-foreground">
              {hits ? `${hits.length} resultado${hits.length === 1 ? "" : "s"} para “${activeQuery}”` : "Item"}
              <select
                aria-label="Escolher item da central"
                className="mt-1 h-10 w-full rounded-md border border-border bg-background px-2 text-sm text-foreground"
                value={selected ? `${selected.tab}|${selected.data.id}|${selected.tab === "montado" ? selected.data.variant : ""}` : ""}
                onChange={(e) => { const [t, id, v] = e.target.value.split("|"); void open(t as Tab, id, v || undefined); }}
              >
                {selected && <option value={`${selected.tab}|${selected.data.id}|${selected.tab === "montado" ? selected.data.variant : ""}`} hidden>
                  {selected.tab === "montado" ? selected.data.title : selected.tab === "codigo" ? selected.data.name : selected.data.path}
                </option>}
                {hits ? hits.map((h) => (
                  <option key={`${h.kind}:${h.id}:${h.variant ?? ""}`} value={`${h.kind}|${h.id}|${h.variant ?? ""}`}>{h.title}</option>
                )) : tab === "montado" ? list.groups.map((g) => (
                  <optgroup key={g.id} label={g.label}>
                    {g.entries.map((e) => <option key={e.id} value={`montado|${e.id}|`}>{e.title}{e.variants > 1 ? ` (${e.variants})` : ""}</option>)}
                  </optgroup>
                )) : tab === "codigo" ? list.source.map((g) => (
                  <optgroup key={g.fn} label={g.fn}>
                    {g.items.map((i) => <option key={i.id} value={`codigo|${i.id}|`}>{i.name}</option>)}
                  </optgroup>
                )) : (["orientacoes", "comandos", "documentos"] as const).map((k) => (
                  <optgroup key={k} label={DOC_KIND_LABEL[k]}>
                    {list.docs.filter((d) => d.kind === k).map((d) => <option key={d.id} value={`dev|${d.id}|`}>{d.path}</option>)}
                  </optgroup>
                ))}
              </select>
              {hits && <button onClick={clearSearch} className="mt-1 inline-flex items-center gap-0.5 hover:text-foreground"><X className="h-3 w-3" /> limpar busca</button>}
            </label>

            <nav className="prompts-wide-only glass-flat max-h-[70vh] overflow-auto rounded-xl border border-border bg-card p-2" aria-label="Itens da central">
              {hits ? (
                <div className="space-y-1">
                  <div className="flex items-center justify-between px-1 pb-1 text-xs text-muted-foreground">
                    <span>{hits.length} resultado{hits.length === 1 ? "" : "s"} para “{activeQuery}”</span>
                    <button onClick={clearSearch} className="inline-flex items-center gap-0.5 hover:text-foreground"><X className="h-3 w-3" /> limpar</button>
                  </div>
                  {hits.length === 0 && <p className="px-1 text-sm text-muted-foreground">Nada encontrado.</p>}
                  {hits.map((h) => (
                    <button key={`${h.kind}:${h.id}:${h.variant ?? ""}`} onClick={() => void open(h.kind, h.id, h.variant)} className={itemClass(isActive(h.kind, h.id))}>
                      <span className="flex items-center gap-1.5">
                        <Badge variant="outline" className="shrink-0 px-1.5 py-0 text-[10px]">{TABS.find((t) => t.id === h.kind)?.label}</Badge>
                        <span className="truncate font-medium">{h.title}</span>
                      </span>
                      <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">{h.snippet}</span>
                    </button>
                  ))}
                </div>
              ) : tab === "montado" ? (
                list.groups.map((g) => (
                  <div key={g.id} className="mb-2">
                    <div className="flex justify-between px-2.5 pb-1 pt-2 text-[11px] uppercase tracking-wide text-muted-foreground">
                      <span>{g.label}</span><span>{g.entries.length}</span>
                    </div>
                    {g.entries.map((e) => (
                      <button key={e.id} onClick={() => void open("montado", e.id)} className={itemClass(isActive("montado", e.id))}>
                        <span className="font-medium">{e.title}</span>
                        {e.variants > 1 && <span className="ml-1.5 text-xs text-muted-foreground">{e.variants} variações</span>}
                      </button>
                    ))}
                  </div>
                ))
              ) : tab === "codigo" ? (
                list.source.map((g) => (
                  <div key={g.fn} className="mb-2">
                    <div className="flex justify-between px-2.5 pb-1 pt-2 text-[11px] uppercase tracking-wide text-muted-foreground">
                      <span className="truncate normal-case">{g.fn}</span><span>{g.items.length}</span>
                    </div>
                    {g.items.map((i) => (
                      <button key={i.id} onClick={() => void open("codigo", i.id)} className={itemClass(isActive("codigo", i.id))}>
                        <span className="block truncate font-medium">{i.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">{i.file.replace("supabase/functions/", "")}:{i.line}</span>
                      </button>
                    ))}
                  </div>
                ))
              ) : (
                (["orientacoes", "comandos", "documentos"] as const).map((k) => (
                  <div key={k} className="mb-2">
                    <div className="px-2.5 pb-1 pt-2 text-[11px] uppercase tracking-wide text-muted-foreground">{DOC_KIND_LABEL[k]}</div>
                    {list.docs.filter((d) => d.kind === k).map((d) => (
                      <button key={d.id} onClick={() => void open("dev", d.id)} className={itemClass(isActive("dev", d.id))}>
                        <span className="block truncate font-medium">{d.path}</span>
                        <span className="block truncate text-xs text-muted-foreground">{d.summary}</span>
                      </button>
                    ))}
                  </div>
                ))
              )}
            </nav>
            <p className="prompts-wide-only px-1 text-xs text-muted-foreground">
              {list.totals.assembled} textos montados · {list.totals.source} prompts no código · {list.totals.docs} orientações e comandos
            </p>
          </aside>

          <main className="min-w-0 space-y-3" aria-live="polite">
            {loadingItem && !selected && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Abrindo…</div>}
            {selected && (
              <>
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <h2 className="flex items-center gap-2 text-xl font-semibold">
                      {selected.tab === "montado" ? selected.data.title : selected.tab === "codigo" ? selected.data.name : selected.data.path}
                      {loadingItem && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {selected.tab === "montado" ? selected.data.summary
                        : selected.tab === "codigo" ? "Como está escrito no código: as partes entre ${…} mudam a cada atendimento."
                          : selected.data.summary}
                    </p>
                  </div>
                  {selected.tab === "montado" && selected.data.variants.length > 1 && (
                    <label className="flex w-full max-w-full flex-col gap-1 text-xs text-muted-foreground sm:w-80">
                      Variação ({selected.data.variants.length})
                      <select
                        className="h-9 rounded-md border border-border bg-background px-2 text-sm text-foreground"
                        value={selected.data.variant}
                        onChange={(e) => void open("montado", selected.data.id, e.target.value)}
                      >
                        {selected.data.variants.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
                      </select>
                    </label>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {selected.tab === "montado" && (
                    <>
                      <Meta label="Modelo pedido">{selected.data.model}</Meta>
                      <Meta label="Tamanho">{formatChars(selected.data.chars)}</Meta>
                      <Meta label="Data dos exemplos">{selected.data.sampleDate} (o servidor usa a do dia)</Meta>
                      <Meta label="Arquivos">{selected.data.files.length} arquivo{selected.data.files.length === 1 ? "" : "s"}</Meta>
                    </>
                  )}
                  {selected.tab === "codigo" && (
                    <>
                      <Meta label="Função">{selected.data.fn}</Meta>
                      <Meta label="Arquivo">{selected.data.file.replace("supabase/functions/", "")}</Meta>
                      <Meta label="Linha">{selected.data.line}</Meta>
                      <Meta label="Tamanho">{formatChars(selected.data.chars)}</Meta>
                    </>
                  )}
                  {selected.tab === "dev" && (
                    <>
                      <Meta label="Tipo">{DOC_KIND_LABEL[selected.data.kind] ?? selected.data.kind}</Meta>
                      <Meta label="Arquivo">{selected.data.path}</Meta>
                      <Meta label="Tamanho">{formatChars(selected.data.text.length)}</Meta>
                      <Meta label="Linhas">{selected.data.text.split("\n").length}</Meta>
                    </>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => void copy()}>
                    {copied ? <Check className="mr-1 h-3.5 w-3.5" /> : <Copy className="mr-1 h-3.5 w-3.5" />} {copied ? "Copiado" : "Copiar"}
                  </Button>
                  {(selected.tab === "montado" ? selected.data.files.map((f) => ({ f, l: undefined as number | undefined }))
                    : selected.tab === "codigo" ? [{ f: selected.data.file, l: selected.data.line }]
                      : [{ f: selected.data.path, l: undefined }])
                    .map(({ f, l }) => ({ f, href: repoLink(f, l) }))
                    .filter((x) => x.href)
                    .map(({ f, href }) => (
                      <Button key={f} size="sm" variant="ghost" asChild>
                        <a href={href!} target="_blank" rel="noreferrer">
                          <FileText className="mr-1 h-3.5 w-3.5" /> {f.split("/").slice(-2).join("/")} <ExternalLink className="ml-1 h-3 w-3" />
                        </a>
                      </Button>
                    ))}
                </div>

                <PromptText text={selected.data.text} query={activeQuery} />
                <p className="text-xs text-muted-foreground">
                  Nada aqui é editável. Mudar um prompt continua passando por commit, teste e revisão; o realce azul ⟦…⟧ marca onde entram os dados do atendimento.
                </p>
              </>
            )}
          </main>
        </div>
      )}
    </div>
  );
}
