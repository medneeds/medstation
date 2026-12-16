import { type ReactNode } from "react";
import { History } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AgentGreeting, AgentSuggestion } from "@/lib/agentIntro";
import { cn } from "@/lib/utils";

/**
 * Abertura da conversa de qualquer assistente: apresentação à esquerda, sugestões em cartões à direita.
 * A troca para uma coluna depende da largura do próprio chat (.agent-intro), não da tela,
 * porque o menu lateral e a Estação de trabalho estreitam a conversa.
 */
export function AgentIntro({ greeting, icon, suggestions, onPick, onContinue }: {
  greeting: AgentGreeting; icon: ReactNode; suggestions: AgentSuggestion[]; onPick: (text: string) => void; onContinue?: () => void;
}) {
  return (
    <div className="agent-intro mx-auto w-full max-w-5xl px-1 md:px-2">
      <div className={cn("agent-intro-grid", suggestions.length === 0 && "agent-intro-solo")}>
        <div className="min-w-0">
          <span className="glass-orb agent-intro-icon" aria-hidden="true">{icon}</span>
          <h2 className="agent-intro-title text-balance font-bold tracking-tight">{greeting.title}</h2>
          <p className="glass-muted mt-3 max-w-[46ch] text-pretty text-[0.95rem] leading-relaxed">{greeting.subtitle}</p>
          {onContinue && (
            <Button onClick={onContinue} variant="outline" className="mt-5 h-11 px-5">
              <History aria-hidden="true" /> Continuar última conversa
            </Button>
          )}
        </div>
        {suggestions.length > 0 && (
          <ul className="agent-intro-cards" aria-label="Sugestões para começar">
            {suggestions.map(({ icon: Icon, text, label }) => (
              <li key={text} className="min-w-0">
                <button type="button" onClick={() => onPick(text)}
                  className="glass glass-lift agent-intro-card flex h-full w-full flex-col justify-between gap-3 rounded-[1.5rem] p-4 text-left">
                  <span className="glass-orb h-11 w-11 rounded-2xl" aria-hidden="true"><Icon className="h-5 w-5" strokeWidth={1.9} /></span>
                  <span className="text-pretty text-[0.95rem] font-semibold leading-snug">{label ?? text}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
