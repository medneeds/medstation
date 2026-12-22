// Painel "Otimizar para caber" do Clínicus (22/12/2026) e a conferência da versão otimizada.
// Regras puras em src/lib/otimizarTexto.ts.
import { useState, type SVGProps } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DEFAULT_OPTIMIZE_OPTIONS,
  OPTIMIZE_OPTIONS,
  OPTIMIZE_TARGET_CHARS,
  isOptimizePrompt,
  missingValues,
  type OptimizeOptionId,
} from "@/lib/otimizarTexto";
import { cn } from "@/lib/utils";

/** Vassoura (o lucide desta versão não tem): cabo e cerdas. */
export function BroomIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M19 3 12.5 9.5" />
      <path d="M10.2 8.8 15.2 13.8" />
      <path d="M10.2 8.8c-2 1-4.6 1.3-6.2 2.9L9.3 17l3 3c1.6-1.6 1.9-4.2 2.9-6.2" />
      <path d="M6.5 14.5 9 17" />
    </svg>
  );
}

const fmt = (n: number) => n.toLocaleString("pt-BR");

/** Últimas opções usadas pelo médico neste navegador (22/12/2026). */
const OPTIONS_KEY = "ms-otimizar-opcoes";
const VALID_IDS = new Set(OPTIMIZE_OPTIONS.map((o) => o.id));

function readSavedOptions(): OptimizeOptionId[] {
  try {
    const raw = JSON.parse(localStorage.getItem(OPTIONS_KEY) ?? "null");
    if (Array.isArray(raw)) {
      const ids = raw.filter((x): x is OptimizeOptionId => VALID_IDS.has(x));
      if (ids.length) return ids;
    }
  } catch {
    /* sem armazenamento: usa o padrão */
  }
  return DEFAULT_OPTIMIZE_OPTIONS;
}

function saveOptions(ids: OptimizeOptionId[]) {
  try {
    localStorage.setItem(OPTIONS_KEY, JSON.stringify(ids));
  } catch {
    /* ignora */
  }
}

interface PanelProps {
  currentLength: number;
  /** Tamanho com os títulos abreviados (exato, feito no aparelho). */
  titlesPreview: number;
  onApply: (ids: OptimizeOptionId[]) => void;
}

export function OptimizePanel({ currentLength, titlesPreview, onApply }: PanelProps) {
  const [chosen, setChosen] = useState<OptimizeOptionId[]>(readSavedOptions);
  const toggle = (id: OptimizeOptionId) =>
    setChosen((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const over = currentLength > OPTIMIZE_TARGET_CHARS;

  return (
    <div className="p-1">
      <div className="flex items-center gap-2 px-1">
        <BroomIcon className="h-4 w-4 text-red-600" />
        <span className="text-sm font-medium">Otimizar para caber</span>
      </div>
      <p className="px-1 pb-2 pt-0.5 text-[11px] text-muted-foreground">Só abrevia. Nenhum dado clínico é retirado.</p>
      <div className="flex flex-wrap gap-1.5 px-1">
        {OPTIMIZE_OPTIONS.map((o) => {
          const on = chosen.includes(o.id);
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(o.id)}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs transition-colors",
                on ? "border-primary/50 bg-primary/10 text-primary" : "border-border hover:bg-muted",
              )}
            >
              {on && <Check className="h-3 w-3" aria-hidden="true" />}
              {o.label}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex items-end justify-between gap-2 border-t border-border px-1 pt-2">
        <div className="text-[11px] text-muted-foreground leading-tight">
          <div>
            Atual:{" "}
            <span className={cn("text-sm font-medium", over ? "text-red-600" : "text-foreground")}>{fmt(currentLength)}</span> /{" "}
            {fmt(OPTIMIZE_TARGET_CHARS)}
          </div>
          {chosen.includes("titulos") && titlesPreview < currentLength && <div>Só com títulos abreviados: {fmt(titlesPreview)}</div>}
        </div>
        <Button size="sm" className="rounded-full" disabled={chosen.length === 0} onClick={() => {
            saveOptions(chosen);
            onApply(chosen);
          }}>
          Aplicar
        </Button>
      </div>
    </div>
  );
}

interface WarningMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

/**
 * Debaixo de uma resposta que veio de um pedido de otimização: confere se todo número
 * (valor, dose, data) da versão anterior continua no texto otimizado.
 */
export function OptimizeLossWarning({
  messages,
  messageId,
  visible,
}: {
  messages: WarningMessage[];
  messageId: string;
  visible: (content: string) => string;
}) {
  const i = messages.findIndex((m) => m.id === messageId);
  if (i < 2 || messages[i - 1]?.role !== "user" || !isOptimizePrompt(messages[i - 1].content)) return null;
  let j = i - 2;
  while (j >= 0 && messages[j].role !== "assistant") j--;
  if (j < 0) return null;
  const lost = missingValues(visible(messages[j].content), visible(messages[i].content));
  if (lost.length === 0) {
    return (
      <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400">
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
        Conferido: todos os valores da versão anterior estão aqui.
      </p>
    );
  }
  return (
    <div role="alert" className="mt-3 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm leading-relaxed">
      Atenção: esta versão perdeu valores da anterior ({lost.slice(0, 12).join(", ")}
      {lost.length > 12 ? "..." : ""}). Use a versão anterior ou otimize de novo com menos opções.
    </div>
  );
}

/** Contador "x / 4.000" debaixo de cada documento do Clínicus; vermelho quando passa da meta. */
export function CharCounter({ length, onOptimize }: { length: number; onOptimize?: () => void }) {
  const over = length > OPTIMIZE_TARGET_CHARS;
  return (
    <div className="mt-2 flex items-center gap-2 text-xs">
      <span className={cn("tabular-nums", over ? "font-medium text-red-600" : "text-muted-foreground")}>
        {fmt(length)} / {fmt(OPTIMIZE_TARGET_CHARS)} caracteres
      </span>
      {over && onOptimize && (
        <button type="button" onClick={onOptimize} className="inline-flex items-center gap-1 rounded-full border border-red-500/40 px-2 py-0.5 text-red-600 hover:bg-red-500/10">
          <BroomIcon className="h-3 w-3" />
          Otimizar
        </button>
      )}
    </div>
  );
}
