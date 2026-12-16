import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, LifeBuoy, Loader2, RefreshCw, RotateCcw, SendHorizontal, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { trackEvent } from "@/lib/analytics";
import { SUPPORT_CHAT_EVENT } from "@/components/SupportChat";
import {
  COPILOT_SUGGESTIONS,
  claimCopilotAsk,
  resetCopilot,
  retryCopilotMessage,
  sendCopilotMessage,
  useCopilot,
  type CopilotFeature,
} from "@/lib/copilot";

interface CopilotChatProps {
  /** "hero": campo de vidro na tela inicial; "card": aberto no topo do painel; "panel": dentro do painel lateral */
  variant: "hero" | "card" | "panel";
  /** Chamado depois de navegar por um botão (o painel lateral se fecha). */
  onNavigate?: () => void;
  /** Pergunta enviada de fora (ex.: "Tirar dúvida" no guia). */
  ask?: { text: string; nonce: number };
  className?: string;
}

/**
 * Copiloto MedStation: tira dúvidas de uso e leva ao assistente certo com um toque.
 * A mesma conversa aparece no card do painel e no painel lateral.
 */
export function CopilotChat({ variant, onNavigate, ask, className }: CopilotChatProps) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { messages, loading } = useCopilot();
  const [draft, setDraft] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const hasConversation = messages.length > 0;

  // Mantém a última mensagem visível dentro da própria caixa do chat.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, loading]);

  useEffect(() => {
    if (!ask || !ask.text.trim() || !claimCopilotAsk(ask.nonce)) return;
    void send(ask.text, "guia");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask?.nonce]);

  const send = async (text: string, source: string) => {
    const clean = text.trim();
    if (!clean || loading) return;
    setDraft("");
    trackEvent("help_copilot_question_sent", { source, origin: variant });
    await sendCopilotMessage(clean, { pathname });
  };

  const retry = (messageId: string) => {
    trackEvent("help_copilot_question_sent", { source: "tentar_de_novo", origin: variant });
    void retryCopilotMessage(messageId, { pathname });
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void send(draft, "digitado");
  };

  const open = (feature: CopilotFeature) => {
    trackEvent("help_copilot_action_clicked", {
      feature: feature.id,
      destination: feature.route ?? feature.opens ?? "",
      origin: variant,
    });
    if (feature.opens === "support") {
      window.dispatchEvent(new CustomEvent(SUPPORT_CHAT_EVENT));
    } else if (feature.route) {
      navigate(feature.route);
    }
    onNavigate?.();
  };

  const isCard = variant === "card";
  const isHero = variant === "hero";

  return (
    <section
      aria-label="Copiloto MedStation"
      className={cn(
        "flex flex-col",
        isCard && "rounded-2xl border border-primary/25 bg-card shadow-sm overflow-hidden",
        variant === "panel" && "h-full",
        className,
      )}
    >
      <header className={cn("flex items-start gap-3", isHero && !hasConversation && "sr-only", isHero && hasConversation && "glass rounded-t-[1.7rem] !px-5 !pb-2 !pt-4", isCard ? "px-4 pt-4 md:px-5 md:pt-5" : "px-1 pb-2")}>
        <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base md:text-lg font-semibold tracking-tight">Copiloto MedStation</h2>
          <p className={cn("text-xs md:text-sm text-muted-foreground", isHero && "hidden")}>
            Seu guia na plataforma: pergunte onde fica, como usar ou qual assistente resolve sua tarefa, e eu te levo até lá.
          </p>
        </div>
        {hasConversation && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={resetCopilot}
            disabled={loading}
            className="h-11 w-11 shrink-0 p-0 md:h-8 md:w-8"
            aria-label="Começar nova conversa com o Copiloto"
            title="Nova conversa"
          >
            <RotateCcw className="h-4 w-4" />
          </Button>
        )}
      </header>

      <div
        ref={listRef}
        className={cn(
          "space-y-3 overflow-y-auto",
          isHero && (hasConversation ? "glass max-h-[45vh] rounded-b-[1.7rem] px-5 pb-4 pt-2 md:max-h-80 [&_.bg-muted]:bg-[color:var(--glass-fill-in)] [&_.bg-muted]:text-inherit" : "order-last mt-3.5 overflow-visible"),
          isCard && "max-h-[45vh] md:max-h-80 px-4 md:px-5 pt-3",
          variant === "panel" && "flex-1 min-h-0 px-1",
          !hasConversation && isCard && "pt-1",
        )}
        aria-busy={loading}
      >
        {!hasConversation && (
          <div className="flex flex-wrap gap-2" aria-label="Sugestões de perguntas" role="group">
            {COPILOT_SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void send(s, "sugestao")}
                disabled={loading}
                className={cn("min-h-11 rounded-full px-3 py-1.5 text-left disabled:opacity-50", isHero
                  ? "glass px-4 text-sm font-medium max-sm:[&:nth-child(n+3)]:hidden"
                  : "border border-border bg-background text-xs text-foreground hover:border-primary/50 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-9 md:text-sm")}
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {messages.map((m) =>
          m.role === "user" ? (
            <div key={m.id} className="flex justify-end">
              <p className="max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-sm text-primary-foreground whitespace-pre-wrap break-words">
                {m.content}
              </p>
            </div>
          ) : (
            <div key={m.id} className="space-y-2" aria-live="polite">
              <p
                className={cn(
                  "max-w-[92%] rounded-2xl rounded-bl-sm px-3 py-2 text-sm whitespace-pre-wrap break-words",
                  m.error ? "bg-destructive/10 text-destructive" : "bg-muted text-foreground",
                )}
              >
                {m.content}
              </p>
              {((m.actions && m.actions.length > 0) || m.retryText) && (
                <div className="flex flex-wrap gap-2" role="group" aria-label="Atalhos sugeridos pelo Copiloto">
                  {m.retryText && (
                    <Button
                      type="button"
                      size="sm"
                      variant="default"
                      onClick={() => retry(m.id)}
                      disabled={loading}
                      className="min-h-11 md:min-h-9 gap-1.5"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      Tentar de novo
                    </Button>
                  )}
                  {m.actions?.map((f, i) => (
                    <Button
                      key={f.id}
                      type="button"
                      size="sm"
                      variant={i === 0 && !m.retryText ? "default" : "outline"}
                      onClick={() => open(f)}
                      className="min-h-11 md:min-h-9 max-w-full gap-1.5 whitespace-normal text-left"
                      title={f.where}
                    >
                      {f.opens === "support" ? (
                        <>
                          <LifeBuoy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          Falar com o suporte
                        </>
                      ) : (
                        <>
                          Abrir {f.name}
                          <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        </>
                      )}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          ),
        )}

        {loading && (
          <p className="flex items-center gap-2 text-xs text-muted-foreground" role="status">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            Copiloto pensando...
          </p>
        )}
      </div>

      <form onSubmit={onSubmit} className={cn("flex items-center gap-2", isHero && "glass rounded-full p-1.5 pl-5", isHero && hasConversation && "mt-3", isCard && "p-4 md:p-5", variant === "panel" && "pt-3")}>
        <label htmlFor={`copilot-input-${variant}`} className="sr-only">
          Sua dúvida para o Copiloto
        </label>
        <Input
          id={`copilot-input-${variant}`}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={isHero ? "O que você precisa agora?" : "Ex.: como transformo a consulta gravada em anamnese?"}
          maxLength={1500}
          disabled={loading}
          autoComplete="off"
          className={cn("h-11 text-base md:text-sm", isHero && "h-12 border-0 bg-transparent px-0 text-[1.05rem] shadow-none placeholder:text-[hsl(var(--glass-muted))] focus-visible:ring-0 focus-visible:ring-offset-0 md:text-lg [&:focus-visible]:outline-none")}
        />
        <Button
          type="submit"
          disabled={loading || !draft.trim()}
          className={cn("h-11 w-11 shrink-0 p-0", isHero && "glass-cta h-12 w-12 rounded-full disabled:opacity-60")}
          aria-label="Enviar pergunta ao Copiloto"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <SendHorizontal className="h-4 w-4" />}
        </Button>
      </form>
      {(isCard || isHero) && (
        <p className={isHero ? "glass-muted order-last mt-3 px-1 text-[0.82rem] leading-snug" : "-mt-2 px-4 pb-4 text-[11px] text-muted-foreground md:px-5"}>
          Para dúvidas de uso da plataforma, não para conduta clínica. Não envie dados de pacientes aqui.
        </p>
      )}
    </section>
  );
}
