import { type ReactNode } from "react";
import { History } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AgentGreeting, AgentSuggestion } from "@/lib/agentIntro";
import { cn } from "@/lib/utils";

/**
 * Abertura da conversa de qualquer assistente: apresentação à esquerda, sugestões em cartões à direita.
 * Cabe sempre inteira, sem rolagem: largura e altura vêm da própria área da conversa (.chat-area), não da tela,
 * porque o menu lateral, a tela dividida e a Estação de trabalho mudam o espaço.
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
          <p className="glass-muted agent-intro-text max-w-[46ch] text-pretty">{greeting.subtitle}</p>
          {onContinue && (
            <Button onClick={onContinue} variant="outline" className="agent-intro-resume px-5">
              <History aria-hidden="true" /> Continuar última conversa
            </Button>
          )}
        </div>
        {suggestions.length > 0 && (
          <ul className="agent-intro-cards" aria-label="Sugestões para começar">
            {suggestions.map(({ icon: Icon, text, label }) => (
              <li key={text} className="min-w-0">
                <button type="button" onClick={() => onPick(text)}
                  className="glass glass-lift agent-intro-card flex h-full w-full text-left">
                  <span className="glass-orb agent-intro-orb shrink-0" aria-hidden="true"><Icon strokeWidth={1.9} /></span>
                  <span className="agent-intro-label min-w-0 text-pretty font-semibold">{label ?? text}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
