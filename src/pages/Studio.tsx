import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Copy, Loader2, SendHorizonal, Bot, Paperclip, X, FileText, Check, ChevronDown, Plus, Sparkles, Library, FlaskConical } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { STUDIO_PREFILL_KEY } from "@/lib/prompteca";
import { AgentVoiceInput, type VoiceDeliveryOptions } from "@/components/AgentVoiceInput";
import { applySpoken } from "@/lib/voiceAccess";
import { STUDIO_FILE_ACCEPT, composeStudioMessage, readStudioAttachment, type StudioAttachment } from "@/lib/studioFiles";
import { MAX_CHAT_IMAGES } from "@/lib/chatImages";
import { toast } from "sonner";
import { useIsMobile } from "@/hooks/use-mobile";
import { Robot } from "@/components/Robot";
import { ClinicalPilot } from "@/components/studio/ClinicalPilot";
import { useClinicalPilotAccess } from "@/hooks/useClinicalPilotAccess";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  STUDIO_MODELS, MAX_STUDIO_CHARS, createThread, getThread, saveThread, useStudioStore,
  type StudioAssistant, type StudioModelId, type StudioThread,
} from "@/lib/studio";

/** Mouse ou trackpad: só aí o campo pode ganhar foco sozinho sem abrir o teclado do celular. */
const hasFinePointer = () => typeof window === "undefined" || !window.matchMedia || window.matchMedia("(pointer: fine)").matches;

export default function Studio() {
  const { threadId } = useParams();
  const navigate = useNavigate();
  const { assistants, loaded, saveStatus, userId } = useStudioStore();
  const lab = useClinicalPilotAccess(userId);
  const [thread, setThread] = useState<StudioThread | undefined>(() => (threadId ? getThread(threadId) : undefined));
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const pilotOpen = searchParams.get("lab") === "1";
  const setPilotOpen = (open: boolean) => setSearchParams(prev => { const next = new URLSearchParams(prev); if (open) next.set("lab", "1"); else next.delete("lab"); return next; });
  const [attachments, setAttachments] = useState<StudioAttachment[]>([]);
  const [reading, setReading] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();

  useEffect(() => {
    if (pilotOpen) return;
    if (!threadId) {
      const t = createThread();
      navigate(`/studio/${t.id}`, { replace: true });
      return;
    }
    const t = getThread(threadId);
    if (!t) {
      // Ainda buscando a linha do tempo da conta: espera antes de concluir que não existe.
      if (loaded) navigate("/studio", { replace: true });
      return;
    }
    // Texto vindo da Prompteca: aplica mesmo quando a conversa já abriu pronta no primeiro desenho da tela.
    const prefill = sessionStorage.getItem(STUDIO_PREFILL_KEY);
    if (prefill) {
      sessionStorage.removeItem(STUDIO_PREFILL_KEY);
      setInput(prefill.slice(0, MAX_STUDIO_CHARS));
    }
    if (thread?.id === t.id) return;
    setThread(t);
    if (thread && !prefill) setInput("");
    setAttachments([]);
    // No celular, focar abriria o teclado por cima da conversa recém-aberta.
    if (hasFinePointer()) inputRef.current?.focus();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threadId, navigate, loaded, pilotOpen]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [thread?.messages.length, busy]);

  // Clinical Lab só para quem o servidor liberou; link antigo de quem não está liberado cai no Studio normal.
  useEffect(() => { if (pilotOpen && !lab.checking && !lab.allowed) setPilotOpen(false); }, [pilotOpen, lab.checking, lab.allowed]); // eslint-disable-line react-hooks/exhaustive-deps

  if (pilotOpen && lab.status) return <ClinicalPilot status={lab.status} onClose={() => setPilotOpen(false)} />;
  if (!thread) {
    return (
      <div className="flex animate-fade-in items-center justify-center gap-2 py-20 text-sm text-muted-foreground" style={{ animationDelay: "400ms", animationFillMode: "both" }}>
        <Loader2 className="h-4 w-4 animate-spin" /> Abrindo conversa...
      </div>
    );
  }
  const assistant = assistants.find((a) => a.id === thread.assistantId);

  // Salva sempre; só troca a tela se o médico ainda estiver nessa conversa (resposta pode chegar depois).
  const update = (t: StudioThread) => { saveThread(t); setThread((prev) => (prev?.id === t.id ? t : prev)); };

  /** Troca o assistente da conversa; as próximas respostas seguem as instruções dele. */
  const chooseAssistant = (a?: StudioAssistant) => {
    const fresh = thread.messages.length === 0;
    update({
      ...thread,
      assistantId: a?.id,
      model: a?.model ?? thread.model,
      title: fresh ? (a ? a.name : "Nova conversa") : thread.title,
      updatedAt: Date.now(),
    });
    if (!fresh) toast.success(a ? `As próximas respostas seguem ${a.name}.` : "As próximas respostas são da IA livre.");
    inputRef.current?.focus();
  };

  const addFiles = async (files: File[]) => {
    for (const f of files) {
      setReading((n) => n + 1);
      try {
        if (f.type.startsWith("image/") && attachments.filter((a) => a.image).length >= MAX_CHAT_IMAGES) {
          toast.error(`Até ${MAX_CHAT_IMAGES} imagens por mensagem.`);
          continue;
        }
        const att = await readStudioAttachment(f);
        setAttachments((prev) => [...prev, att]);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : `Não consegui ler ${f.name}`);
      } finally {
        setReading((n) => n - 1);
      }
    }
    inputRef.current?.focus();
  };

  const send = async () => {
    if (busy || reading > 0 || (!input.trim() && attachments.length === 0)) return;
    const typed = input;
    const sentAttachments = attachments;
    const sentImages = attachments.flatMap((a) => (a.image ? [a.image] : []));
    const text = composeStudioMessage(input, attachments, MAX_STUDIO_CHARS);
    const messages = [...thread.messages, { role: "user" as const, content: text }];
    const title = thread.messages.length === 0 && !assistant ? (typed.trim() || sentAttachments[0]?.name || "Nova conversa").slice(0, 60) : thread.title;
    let current: StudioThread = { ...thread, title, messages, updatedAt: Date.now() };
    update(current);
    setInput("");
    setAttachments([]);
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("studio-chat", {
        body: { model: current.model, instructions: assistant?.instructions, messages, ...(sentImages.length && { images: sentImages }) },
      });
      if (error || !data?.text) throw new Error(data?.error || "Não foi possível responder agora. Tente de novo.");
      current = { ...current, messages: [...messages, { role: "assistant", content: data.text, model: current.model }], updatedAt: Date.now() };
      update(current);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível responder agora.");
      update({ ...current, messages: thread.messages });
      setInput(typed);
      setAttachments(sentAttachments);
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  };

  return (
    <div className="flex h-[calc(100dvh-6rem)] flex-col md:h-[calc(100dvh-7rem)]">
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3 md:gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Bot className="h-4 w-4 shrink-0 text-primary" />
          <span className="truncate text-sm font-semibold">{assistant ? assistant.name : "IA livre"}</span>
          {thread.messages.length > 0 && (
            <span className={`shrink-0 text-2xs ${saveStatus === "error" ? "text-destructive" : "text-muted-foreground"}`} aria-live="polite">
              {saveStatus === "saving" ? "Salvando..." : saveStatus === "error" ? "Sem conexão: salvo aqui, enviando de novo" : "Salvo"}
            </span>
          )}
        </div>
        {lab.allowed && (
        <Button size="sm" variant="outline" disabled={busy || reading > 0} onClick={() => setPilotOpen(true)}
          aria-label="Clinical Lab" title="Clinical Lab" className="h-10 w-10 shrink-0 px-0 md:h-8 md:w-auto md:px-3">
          <FlaskConical className="md:hidden" aria-hidden="true" /><span className="hidden md:inline">Clinical Lab</span>
        </Button>
        )}
        <Select value={thread.model} onValueChange={(v) => update({ ...thread, model: v as StudioModelId })}>
          <SelectTrigger className="h-10 w-[168px] shrink-0 md:h-9 md:w-[200px]" aria-label="Modelo de IA"><SelectValue /></SelectTrigger>
          <SelectContent>
            {STUDIO_MODELS.map((m) => <SelectItem key={m.id} value={m.id}>{m.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="flex-1 overflow-y-auto py-6">
        <div className="mx-auto max-w-3xl space-y-6 px-1">
          {thread.messages.length === 0 && (
            <div className="flex flex-col items-center pt-8 text-center sm:pt-14">
              <Robot tone="indigo" className="h-36 w-36 sm:h-44 sm:w-44" />
              <h2 className="mt-4 text-2xl font-bold text-foreground md:text-3xl">
                {assistant ? assistant.name : "Como posso ajudar hoje?"}
              </h2>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                {assistant ? `Converse com ${assistant.name}.` : "Escolha a IA no topo e escreva, fale ou anexe uma foto ou arquivo."}
              </p>
            </div>
          )}
          {thread.messages.map((m, i) => m.role === "user" ? (
            <div key={i} className="ml-auto max-w-[85%] whitespace-pre-wrap glass-cta rounded-[1.4rem] px-4 py-3 text-sm max-md:[overflow-wrap:anywhere]">{m.content}</div>
          ) : (
            <div key={i} className="work-read group space-y-2 rounded-[1.4rem] px-4 py-4 md:px-6">
              <div className="whitespace-pre-wrap text-sm leading-relaxed text-foreground max-md:[overflow-wrap:anywhere]">{m.content}</div>
              <div className="flex items-center gap-2 text-2xs text-muted-foreground">
                <span>{STUDIO_MODELS.find((x) => x.id === m.model)?.label}</span>
                <button type="button" className="-my-2 inline-flex min-h-10 items-center gap-1 px-1 hover:text-foreground md:my-0 md:min-h-0 md:px-0"
                  onClick={() => { navigator.clipboard.writeText(m.content); toast.success("Copiado"); }}>
                  <Copy className="h-3 w-3" /> Copiar
                </button>
              </div>
            </div>
          ))}
          {busy && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Pensando...</div>}
          <div ref={endRef} />
        </div>
      </div>

      <div
        className="mx-auto w-full max-w-3xl pb-[env(safe-area-inset-bottom)] md:pb-0"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files.length) addFiles(Array.from(e.dataTransfer.files)); }}
      >
        {(attachments.length > 0 || reading > 0) && (
          <div className="mb-2 flex flex-wrap gap-2">
            {attachments.map((a) => (
              <span key={a.id} className="inline-flex min-h-10 max-w-full items-center md:min-h-0 md:max-w-[240px] gap-1.5 rounded-full border border-border bg-muted px-3 py-1 text-xs">
                {a.image ? <img src={a.image} alt="" className="h-6 w-6 shrink-0 rounded object-cover" /> : <FileText className="h-3.5 w-3.5 shrink-0 text-primary" />}
                <span className="truncate">{a.name}</span>
                <button type="button" aria-label={`Remover ${a.name}`} className="-mr-2 grid h-9 w-9 shrink-0 place-items-center md:mr-0 md:block md:h-auto md:w-auto" onClick={() => setAttachments((p) => p.filter((x) => x.id !== a.id))}>
                  <X className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
                </button>
              </span>
            ))}
            {reading > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Lendo arquivo...
              </span>
            )}
          </div>
        )}
        <div className="glass flex items-end gap-1 rounded-[1.75rem] p-1.5 md:gap-1.5 md:p-2">
          <input ref={fileRef} type="file" multiple accept={STUDIO_FILE_ACCEPT} className="hidden"
            onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; if (f.length) addFiles(f); }} />
          <Button type="button" variant="ghost" size="icon" className="shrink-0 rounded-full" disabled={busy}
            onClick={() => fileRef.current?.click()} aria-label="Anexar foto ou arquivo" title="Anexar foto ou arquivo">
            <Paperclip className="h-4 w-4" />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" disabled={busy} aria-label="Escolher assistente" title="Escolher assistente"
                className={`h-10 min-w-10 shrink-0 gap-1 rounded-full px-2 md:min-w-0 md:px-2.5 ${assistant ? "bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary" : ""}`}>
                <Bot className="h-4 w-4 shrink-0" />
                <span className={`max-w-[72px] truncate text-xs md:max-w-[120px] ${assistant ? "" : "hidden sm:inline"}`}>{assistant ? assistant.name : "Assistente"}</span>
                <ChevronDown className="h-3 w-3 shrink-0 opacity-60 max-md:hidden" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" side="top" className="w-64 max-w-[calc(100vw-1.5rem)]">
              <DropdownMenuLabel className="text-2xs font-normal text-muted-foreground">Responder como</DropdownMenuLabel>
              <DropdownMenuItem onSelect={() => chooseAssistant(undefined)} className="gap-2">
                <Sparkles className="h-4 w-4 text-muted-foreground" />
                <span className="flex-1">IA livre (sem assistente)</span>
                {!assistant && <Check className="h-4 w-4 text-primary" />}
              </DropdownMenuItem>
              {assistants.length > 0 && <DropdownMenuSeparator />}
              {assistants.map((a) => (
                <DropdownMenuItem key={a.id} onSelect={() => chooseAssistant(a)} className="gap-2">
                  <Bot className="h-4 w-4 text-primary" />
                  <span className="flex-1 truncate">{a.name}</span>
                  {assistant?.id === a.id && <Check className="h-4 w-4 text-primary" />}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => navigate("/studio/assistente/novo")} className="gap-2">
                <Plus className="h-4 w-4" /> Criar assistente
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => navigate("/prompteca")} className="gap-2">
                <Library className="h-4 w-4" /> Explorar a Prompteca
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Textarea ref={inputRef} autoFocus={hasFinePointer()} value={input} maxLength={MAX_STUDIO_CHARS} rows={2}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
            onPaste={(e) => { const f = Array.from(e.clipboardData.files); if (f.length) { e.preventDefault(); addFiles(f); } }}
            placeholder={isMobile ? "Escreva ou fale..." : "Escreva, fale ou anexe uma foto ou arquivo..."} className="min-h-[44px] md:min-h-[52px] max-h-[30dvh] resize-none border-0 px-1.5 text-base md:max-h-[40vh] md:px-3 md:text-sm bg-transparent shadow-none [field-sizing:content] focus-visible:ring-0" />
          <div className="flex shrink-0 items-center gap-1 max-md:[&>button:first-child]:h-10 max-md:[&>button:first-child]:w-10 md:contents">
            <AgentVoiceInput
              onTranscription={(t: string, o?: VoiceDeliveryOptions) => setInput((prev) => applySpoken(prev, t, o?.replace))}
              disabled={busy}
              context="studio"
              compact
            />
          </div>
          <Button size="icon" className="h-11 w-11 shrink-0 rounded-full" onClick={send} disabled={busy || reading > 0 || (!input.trim() && attachments.length === 0)} aria-label="Enviar">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <SendHorizonal className="h-4 w-4" />}
          </Button>
        </div>
      </div>
    </div>
  );
}
