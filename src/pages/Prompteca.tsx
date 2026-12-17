import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowDownUp, Bot, Copy, FileText, Library, Loader2, Play, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useAdminRole } from "@/hooks/useAdminRole";
import {
  DEFAULT_STUDIO_MODEL, createThread, isStudioModel, saveAssistant, useStudioStore,
} from "@/lib/studio";
import { PROMPTECA_CATEGORIES, STUDIO_PREFILL_KEY, categoryLabel, matchesSearch } from "@/lib/prompteca";
import {
  DetailDialog, EMPTY_PUBLISH, PublishDialog, RatingLine, type PromptecaItem, type PublishValue,
} from "@/components/prompteca/PromptecaDialogs";

type Tab = "all" | "assistant" | "prompt" | "mine";
type Sort = "rating" | "uses" | "recent";

const TABS: { id: Tab; label: string }[] = [
  { id: "all", label: "Todos" },
  { id: "assistant", label: "Assistentes" },
  { id: "prompt", label: "Prompts" },
  { id: "mine", label: "Meus publicados" },
];

export default function Prompteca() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  // Tipo e tema ficam no endereço: o menu lateral e a tela mudam juntos.
  const tab = TABS.find((t) => t.id === params.get("tipo"))?.id ?? "all";
  const category = params.get("tema") ?? "";
  const filter = (key: "tipo" | "tema", value: string) => setParams((p) => { const n = new URLSearchParams(p); if (value) n.set(key, value); else n.delete(key); return n; }, { replace: true });
  const setTab = (t: Tab) => filter("tipo", t === "all" ? "" : t);
  const setCategory = (c: string) => filter("tema", c);
  const { assistants } = useStudioStore();
  const { isStaff } = useAdminRole();
  const [userId, setUserId] = useState<string | null>(null);
  const [items, setItems] = useState<PromptecaItem[]>([]);
  const [myRatings, setMyRatings] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState<Sort>("rating");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [publishing, setPublishing] = useState<PublishValue | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    setUserId(user?.id ?? null);
    const [{ data, error }, { data: ratings }] = await Promise.all([
      supabase.from("prompt_library_items").select("*").order("created_at", { ascending: false }).limit(500),
      supabase.from("prompt_library_ratings").select("item_id, stars"),
    ]);
    if (error) toast.error("Não consegui abrir a Prompteca. Tente de novo.");
    setItems(data ?? []);
    setMyRatings(Object.fromEntries((ratings ?? []).map((r) => [r.item_id, r.stars])));
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  // Atalho vindo do Studio: /prompteca?publicar=<id do assistente>
  useEffect(() => {
    const id = params.get("publicar");
    if (id === null) return;
    const a = assistants.find((x) => x.id === id);
    setPublishing(a
      ? { ...EMPTY_PUBLISH, kind: "assistant", title: a.name, content: a.instructions, model: a.model }
      : { ...EMPTY_PUBLISH });
    params.delete("publicar");
    setParams(params, { replace: true });
  }, [params, setParams, assistants]);

  const visible = useMemo(() => {
    const list = items.filter((i) => {
      if (tab === "mine") { if (i.author_id !== userId) return false; }
      else if (i.hidden) return false;
      if (tab === "assistant" && i.kind !== "assistant") return false;
      if (tab === "prompt" && i.kind !== "prompt") return false;
      if (category && i.category !== category) return false;
      return matchesSearch(i, query);
    });
    const by: Record<Sort, (a: PromptecaItem, b: PromptecaItem) => number> = {
      rating: (a, b) => Number(b.rating_avg) - Number(a.rating_avg) || b.rating_count - a.rating_count || b.use_count - a.use_count,
      uses: (a, b) => b.use_count - a.use_count || Number(b.rating_avg) - Number(a.rating_avg),
      recent: (a, b) => b.created_at.localeCompare(a.created_at),
    };
    return [...list].sort(by[sort]);
  }, [items, tab, category, query, sort, userId]);

  const open = items.find((i) => i.id === openId) ?? null;

  // Destaque: o primeiro da ordem escolhida, só na vitrine sem filtro. Com filtro, o que importa é a lista.
  const browsing = tab === "all" && !category && !query.trim();
  const featured = browsing && !loading && visible.length > 3 ? visible[0] : null;
  const shown = featured ? visible.slice(1) : visible;

  const patchItem = (id: string, patch: Partial<PromptecaItem>) =>
    setItems((list) => list.map((i) => (i.id === id ? { ...i, ...patch } : i)));

  const countUse = (item: PromptecaItem) => {
    if (item.author_id === userId) return;
    patchItem(item.id, { use_count: item.use_count + 1 });
    // O "then" é o que envia o pedido; sem ele o uso nunca era contado.
    void supabase.rpc("prompt_library_count_use", { p_item: item.id }).then(() => undefined);
  };

  const copy = async (item: PromptecaItem) => {
    try {
      await navigator.clipboard.writeText(item.content);
      toast.success("Copiado. Cole onde quiser.");
      countUse(item);
    } catch {
      toast.error("Não consegui copiar. Abra o prompt e selecione o texto.");
    }
  };

  const use = (item: PromptecaItem) => {
    countUse(item);
    if (item.kind === "assistant") {
      const a = saveAssistant({
        name: item.title.slice(0, 60),
        instructions: item.content,
        model: isStudioModel(item.model) ? item.model : DEFAULT_STUDIO_MODEL,
      });
      toast.success(`${a.name} entrou nos seus assistentes.`);
      navigate(`/studio/${createThread(a).id}`);
    } else {
      sessionStorage.setItem(STUDIO_PREFILL_KEY, item.content);
      navigate(`/studio/${createThread().id}`);
    }
  };

  const rate = async (item: PromptecaItem, stars: number) => {
    if (!userId) return;
    const prev = myRatings[item.id];
    setMyRatings((r) => ({ ...r, [item.id]: stars }));
    const { error } = await supabase.from("prompt_library_ratings")
      .upsert({ item_id: item.id, user_id: userId, stars, updated_at: new Date().toISOString() }, { onConflict: "item_id,user_id" });
    if (error) {
      setMyRatings((r) => ({ ...r, [item.id]: prev ?? 0 }));
      toast.error("Não consegui salvar sua avaliação.");
      return;
    }
    toast.success("Obrigado pela avaliação.");
    const { data } = await supabase.from("prompt_library_items").select("*").eq("id", item.id).maybeSingle();
    if (data) patchItem(item.id, data);
  };

  const submit = async (v: PublishValue) => {
    if (!userId) return;
    setSaving(true);
    const row = {
      kind: v.kind,
      title: v.title.trim(),
      description: v.description.trim(),
      content: v.content.trim(),
      category: v.category,
      model: v.kind === "assistant" ? v.model : null,
    };
    const res = v.id
      ? await supabase.from("prompt_library_items").update(row).eq("id", v.id).select("*").single()
      : await supabase.from("prompt_library_items").insert({ ...row, author_id: userId }).select("*").single();
    setSaving(false);
    if (res.error || !res.data) { toast.error("Não consegui publicar. Tente de novo."); return; }
    const saved = res.data;
    setItems((list) => (v.id ? list.map((i) => (i.id === saved.id ? saved : i)) : [saved, ...list]));
    setPublishing(null);
    setOpenId(saved.id);
    toast.success(v.id ? "Alterações salvas." : "Publicado na Prompteca.");
  };

  const remove = async (item: PromptecaItem) => {
    if (!confirm(`Excluir "${item.title}" da Prompteca? As avaliações também saem.`)) return;
    const { error } = await supabase.from("prompt_library_items").delete().eq("id", item.id);
    if (error) { toast.error("Não consegui excluir."); return; }
    setItems((list) => list.filter((i) => i.id !== item.id));
    setOpenId(null);
    toast.success("Excluído.");
  };

  const toggleHidden = async (item: PromptecaItem) => {
    const { error } = await supabase.rpc("prompt_library_set_hidden", { p_item: item.id, p_hidden: !item.hidden });
    if (error) { toast.error("Não consegui alterar."); return; }
    patchItem(item.id, { hidden: !item.hidden });
    toast.success(item.hidden ? "Voltou para a Prompteca." : "Retirado da Prompteca.");
  };

  return (
    <div className="mx-auto w-full max-w-[84rem] space-y-5 pb-6 md:space-y-6">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-4xl md:text-5xl">Prompteca</h1>
        <button type="button" className="glass-cta flex h-12 shrink-0 items-center gap-2 rounded-full px-5 font-semibold" onClick={() => setPublishing({ ...EMPTY_PUBLISH })}>
          <Plus className="h-5 w-5" aria-hidden="true" /> Publicar
        </button>
      </header>

      {featured && (
        <section aria-label="Em destaque" className="glass grid gap-6 rounded-[2rem] p-5 md:p-9 lg:grid-cols-2 lg:gap-10">
          <div className="flex min-w-0 flex-col justify-center">
            <p className="font-semibold">{categoryLabel(featured.category)}</p>
            <h2 className="mt-1.5 text-[1.9rem] leading-[1.05] md:text-[2.9rem]">{featured.title}</h2>
            {featured.description && <p className="glass-muted mt-3 text-base leading-snug md:text-lg">{featured.description}</p>}
            <p className="mt-3 text-sm">{featured.author_name}, {featured.author_specialty}</p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <button type="button" onClick={() => use(featured)} className="glass-cta flex h-12 flex-1 items-center justify-center gap-2 rounded-full px-6 font-semibold sm:flex-none">
                <Play className="h-[18px] w-[18px]" aria-hidden="true" /> <span className="whitespace-nowrap">Usar<span className="max-sm:sr-only"> no Studio</span></span>
              </button>
              <button type="button" onClick={() => copy(featured)} className="glass-in flex h-12 flex-1 items-center justify-center gap-2 rounded-full px-6 font-semibold sm:flex-none">
                <Copy className="h-[18px] w-[18px]" aria-hidden="true" /> Copiar
              </button>
            </div>
          </div>
          <button type="button" onClick={() => setOpenId(featured.id)} aria-label={`Ler ${featured.title} por inteiro`}
            className="hidden max-h-64 overflow-hidden whitespace-pre-line rounded-3xl bg-white/95 p-6 text-left text-[0.97rem] leading-relaxed text-[#14261f] [mask-image:linear-gradient(#000_72%,transparent)] lg:block">
            {featured.content.slice(0, 700)}
          </button>
        </section>
      )}

      <div className="space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row">
          <div role="group" aria-label="Tipo" className="glass no-scrollbar flex shrink-0 gap-0.5 overflow-x-auto rounded-full p-1">
            {TABS.map((t) => (
              <button key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => setTab(t.id)}
                className={cn("h-11 flex-1 shrink-0 whitespace-nowrap rounded-full px-3 text-[0.92rem] font-semibold sm:px-4", tab === t.id && "glass-cta")}>
                {t.id === "mine" ? <>Meus<span className="max-sm:hidden"> publicados</span></> : t.label}
              </button>
            ))}
          </div>
          <div className="flex min-w-0 flex-1 gap-2">
            <label className="glass flex h-[3.25rem] min-w-0 flex-1 items-center gap-2.5 rounded-full pl-4">
              <Search className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="sr-only">Buscar na Prompteca</span>
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar tema ou autor" className="h-full rounded-full border-0 bg-transparent pl-0 text-base shadow-none placeholder:text-[hsl(var(--glass-muted))] focus-visible:ring-0 focus-visible:ring-offset-0 md:text-base" />
            </label>
            <Select value={sort} onValueChange={(v) => setSort(v as Sort)}>
              <SelectTrigger className="glass h-[3.25rem] w-auto shrink-0 gap-2 rounded-full border-0 bg-transparent px-4 text-[0.92rem] font-semibold max-sm:[&>span]:sr-only" aria-label="Ordenar">
                <ArrowDownUp className="h-[18px] w-[18px] sm:hidden" aria-hidden="true" /><SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="rating">Mais bem avaliados</SelectItem>
                <SelectItem value="uses">Mais usados</SelectItem>
                <SelectItem value="recent">Mais recentes</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div role="group" aria-label="Categoria" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:flex-wrap md:px-0">
          {[{ id: "", label: "Todas" }, ...PROMPTECA_CATEGORIES].map((c) => (
            <button key={c.id} type="button" aria-pressed={category === c.id} onClick={() => setCategory(c.id)}
              className={cn("h-11 shrink-0 rounded-full px-4 text-[0.92rem] font-medium", category === c.id ? "glass-cta" : "glass-in")}>
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-20 text-base"><Loader2 className="h-4 w-4 animate-spin" /> Abrindo a Prompteca...</div>
      ) : visible.length === 0 ? (
        <div className="glass rounded-[2rem] px-6 py-14 text-center">
          <Library className="mx-auto h-8 w-8 " />
          <p className="mt-3 text-lg font-bold">
            {tab === "mine" ? "Você ainda não publicou nada." : items.length === 0 ? "A Prompteca está começando." : "Nada encontrado com esses filtros."}
          </p>
          <p className="glass-muted mt-1">Compartilhe um prompt ou assistente que funciona na sua rotina.</p>
          <Button className="mt-5 h-12 gap-1.5 rounded-full px-6" onClick={() => setPublishing({ ...EMPTY_PUBLISH })}><Plus className="h-4 w-4" /> Publicar o primeiro</Button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 md:gap-4 xl:grid-cols-3">
          {shown.map((item) => (
            <article key={item.id} className="glass-flat flex min-w-0 flex-col rounded-[1.6rem] p-4 md:p-5">
              <button type="button" className="flex flex-1 flex-col rounded-xl text-left" onClick={() => setOpenId(item.id)}>
                <span className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                  {item.kind === "assistant" ? <Bot className="h-[18px] w-[18px]" aria-hidden="true" /> : <FileText className="h-[18px] w-[18px]" aria-hidden="true" />}
                  {item.kind === "assistant" ? "Assistente" : "Prompt"}<span className="glass-muted font-medium">{categoryLabel(item.category)}</span>
                  {item.hidden && <Badge variant="destructive">Retirado</Badge>}
                </span>
                <h2 className="mt-2.5 line-clamp-2 text-xl leading-tight">{item.title}</h2>
                <p className="glass-muted mt-1.5 line-clamp-3 text-[0.95rem] leading-snug">{item.description || item.content}</p>
                <p className="mt-3 truncate text-sm">{item.author_name}, {item.author_specialty}</p>
                <div className="mt-1.5"><RatingLine item={item} /></div>
              </button>
              <div className="mt-4 flex gap-2">
                <button type="button" aria-label={`Usar ${item.title}`} className="glass-cta flex h-11 flex-1 items-center justify-center gap-2 rounded-full font-semibold" onClick={() => use(item)}>
                  <Play className="h-4 w-4" aria-hidden="true" /> Usar
                </button>
                <button type="button" aria-label={`Copiar ${item.title}`} className="glass-in flex h-11 flex-1 items-center justify-center gap-2 rounded-full font-semibold" onClick={() => copy(item)}>
                  <Copy className="h-4 w-4" aria-hidden="true" /> Copiar
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <DetailDialog
        item={open}
        myStars={open ? myRatings[open.id] ?? 0 : 0}
        isMine={!!open && open.author_id === userId}
        isStaff={isStaff}
        onClose={() => setOpenId(null)}
        onCopy={copy}
        onUse={use}
        onRate={rate}
        onEdit={(i) => {
          setOpenId(null);
          setPublishing({ id: i.id, kind: i.kind as PublishValue["kind"], title: i.title, description: i.description, content: i.content, category: i.category, model: i.model ?? DEFAULT_STUDIO_MODEL });
        }}
        onDelete={remove}
        onToggleHidden={toggleHidden}
      />
      <PublishDialog value={publishing} assistants={assistants} saving={saving} onClose={() => setPublishing(null)} onSubmit={submit} />
    </div>
  );
}
