import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import { BedDouble, FileText, FolderLock, Loader2, MessagesSquare, Mic, Search, UserRound, X, type LucideIcon } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { relativeTime } from "@/lib/relativeTime";
import { recentWork, searchEverything } from "@/lib/searchEverything";
import { highlight, snippet, understand, type Found, type FoundKind } from "@/lib/smartSearch";
import { useStudioStore } from "@/lib/studio";
import { cn } from "@/lib/utils";

const KINDS: { id: FoundKind; label: string; icon: LucideIcon }[] = [
  { id: "conversa", label: "Conversas", icon: MessagesSquare },
  { id: "atendimento", label: "Consultas", icon: Mic },
  { id: "documento", label: "Documentos", icon: FileText },
  { id: "paciente", label: "Pacientes", icon: UserRound },
  { id: "leito", label: "Leitos", icon: BedDouble },
  { id: "cofre", label: "Cofre", icon: FolderLock },
];
const ICON = Object.fromEntries(KINDS.map((k) => [k.id, k.icon])) as Record<FoundKind, LucideIcon>;

function Marked({ text, terms }: { text: string; terms: string[] }) {
  return <>{highlight(text, terms).map((p, i) => p.hit ? <mark key={i} className="search-hit">{p.text}</mark> : <span key={i}>{p.text}</span>)}</>;
}

/** Busca em tudo o que o médico já gerou: conversas (inclusive o que está escrito nelas), atendimentos, documentos, pacientes, leitos e Cofre. */
export function SearchDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} className="search-window top-[max(0.75rem,8dvh)] flex max-h-[min(44rem,84dvh)] w-[calc(100%-1.5rem)] max-w-[46rem] translate-y-0 flex-col gap-0 overflow-hidden rounded-[2rem] p-0 sm:rounded-[2rem] [&>button:last-child]:hidden">
        <DialogTitle className="sr-only">Buscar no que você já fez</DialogTitle>
        {open && <SearchBody close={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function SearchBody({ close }: { close: () => void }) {
  const navigate = useNavigate();
  const { threads } = useStudioStore();
  const studio = useRef(threads);
  studio.current = threads;
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<FoundKind | null>(null);
  const [found, setFound] = useState<{ items: Found[]; partial: boolean } | null>(null);
  const [busy, setBusy] = useState(true);
  const [at, setAt] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  const want = useMemo(() => { const w = understand(query); return kind ? { ...w, kind } : w; }, [query, kind]);
  const asking = want.terms.length > 0 || want.kind !== null || want.since !== null;

  useEffect(() => {
    const ctrl = new AbortController();
    setBusy(true);
    const id = setTimeout(() => {
      void (asking ? searchEverything(want, studio.current, ctrl.signal) : recentWork(studio.current, ctrl.signal)).then((r) => {
        if (ctrl.signal.aborted) return;
        setFound(r); setAt(0); setBusy(false);
      });
    }, query ? 260 : 0);
    return () => { clearTimeout(id); ctrl.abort(); };
  }, [want, asking, query]);

  const items = found?.items ?? [];
  const go = (f: Found) => { close(); navigate(f.to, f.state ? { state: f.state } : undefined); };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" && items[at]) { e.preventDefault(); go(items[at]); return; }
    if ((e.key !== "ArrowDown" && e.key !== "ArrowUp") || !items.length) return;
    e.preventDefault();
    const next = (at + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length;
    setAt(next);
    listRef.current?.children[next]?.scrollIntoView({ block: "nearest" });
  };

  return (
    <>
      <div className="flex items-center gap-3 px-5 pb-1 pt-4 md:px-6">
        {busy ? <Loader2 className="h-5 w-5 shrink-0 animate-spin opacity-80" aria-hidden="true" /> : <Search className="h-5 w-5 shrink-0 opacity-80" aria-hidden="true" />}
        <input autoFocus type="text" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onKey} autoComplete="off" enterKeyHint="search"
          role="combobox" aria-expanded={items.length > 0} aria-controls="search-list" aria-activedescendant={items[at] ? `found-${at}` : undefined}
          aria-label="Buscar no que você já fez" placeholder="O que você quer encontrar?"
          className="h-14 min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-[hsl(var(--glass-muted))] focus-visible:outline-none md:text-xl" />
        <button type="button" onClick={close} aria-label="Fechar a busca" className="side-row grid h-11 w-11 shrink-0 place-items-center rounded-full"><X className="h-5 w-5" aria-hidden="true" /></button>
      </div>

      <div role="group" aria-label="Onde procurar" className="flex shrink-0 gap-1.5 overflow-x-auto px-5 pb-3 [scrollbar-width:none] md:px-6">
        {KINDS.map((k) => {
          const on = want.kind === k.id;
          return (
            <button key={k.id} type="button" aria-pressed={on} onClick={() => setKind(kind === k.id ? null : k.id)}
              className={cn("flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold", on ? "glass-cta" : "glass-in")}>
              <k.icon className="h-4 w-4" aria-hidden="true" /> {k.label}
            </button>
          );
        })}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto border-t border-[color:var(--glass-line)] px-3 pb-4 pt-3 md:px-4">
        <p className="glass-muted px-3 pb-2 text-sm" role="status">
          {!found ? "Procurando..." : !asking ? "Seus últimos trabalhos" : items.length === 1 ? "1 resultado" : `${items.length} resultados`}
        </p>
        {found && items.length === 0 && !busy && (
          <p className="px-3 py-6 text-center leading-relaxed">
            {asking ? "Nada encontrado com essas palavras. Tente menos termos, ou outra palavra que estava no texto." : "O que você gerar na MedStation aparece aqui."}
          </p>
        )}
        <ul ref={listRef} id="search-list" role="listbox" aria-label="Resultados" className="space-y-1">
          {items.map((f, i) => {
            const Icon = ICON[f.kind];
            const text = asking ? snippet(f.body, want.terms) : "";
            return (
              <li key={f.key} id={`found-${i}`} role="option" aria-selected={i === at}>
                <button type="button" tabIndex={-1} onClick={() => go(f)} onMouseMove={() => { if (at !== i) setAt(i); }}
                  className={cn("flex w-full min-w-0 items-start gap-3.5 rounded-[1.25rem] p-3 text-left", i === at && "glass-in")}>
                  <span className="glass-orb h-11 w-11 rounded-[0.85rem]"><Icon className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate font-semibold"><Marked text={f.title} terms={want.terms} /></span>
                      <span className="glass-muted shrink-0 text-xs">{relativeTime(f.at)}</span>
                    </span>
                    <span className="glass-muted block text-sm">{f.source}</span>
                    {text && <span className="mt-0.5 line-clamp-2 text-sm leading-snug"><Marked text={text} terms={want.terms} /></span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {found?.partial && <p className="glass-muted px-3 pt-3 text-sm">Uma parte dos seus registros não respondeu agora. Busque de novo em instantes.</p>}
        {!asking && found && <p className="glass-muted px-3 pt-4 text-sm leading-relaxed">Escreva do seu jeito: "dor torácica de ontem", "receita de losartana", "exames desta semana".</p>}
      </div>
    </>
  );
}
