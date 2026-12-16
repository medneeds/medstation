import { Check, ChevronDown, Hospital, Laptop } from "lucide-react";
import { Switch } from "@/components/ui/switch";

interface SharedComputerToggleProps {
  checked: boolean;
  onCheckedChange: (value: boolean) => void;
}

const SHARED_POINTS = [
  "Sai sozinho ao fechar o navegador",
  "Só pede o código de novo após 6 horas sem uso",
  "Não guarda este computador na sua conta",
];

const PERSONAL_POINTS = [
  "Continua conectado ao fechar o navegador",
  "Só pede o código de novo após 24 horas sem uso",
  "Use só no seu computador ou celular",
];

/**
 * Escolha do tipo de computador no login. Compartilhado é o padrão;
 * desligar significa que o médico está num aparelho de uso pessoal.
 */
export function SharedComputerToggle({ checked, onCheckedChange }: SharedComputerToggleProps) {
  const Icon = checked ? Hospital : Laptop;
  const points = checked ? SHARED_POINTS : PERSONAL_POINTS;

  return (
    <div className="glass-in rounded-[1.35rem] p-3">
      <div className="flex items-center gap-3">
        <span aria-hidden className="glass-orb h-11 w-11 rounded-[0.85rem]">
          <Icon className="h-5 w-5" strokeWidth={1.9} />
        </span>
        <label htmlFor="shared-computer" className="min-w-0 flex-1 cursor-pointer select-none">
          <span className="block font-semibold leading-tight">Computador compartilhado</span>
          <span className="glass-muted mt-0.5 block text-[0.85rem] leading-snug">
            {checked ? "Hospital ou plantão: sai sozinho ao fechar" : "Desligado: este aparelho é de uso pessoal"}
          </span>
        </label>
        <Switch
          id="shared-computer"
          checked={checked}
          onCheckedChange={onCheckedChange}
          aria-describedby="shared-computer-rules"
          className="data-[state=unchecked]:bg-foreground/25"
        />
      </div>

      <details className="group mt-1.5 text-[0.85rem]">
        <summary className="flex cursor-pointer list-none items-center gap-1 rounded-lg py-1 pl-14 font-medium underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
          O que muda <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <ul id="shared-computer-rules" className="mt-1 space-y-1.5 px-1 pb-1" aria-live="polite">
          {[
            ...points,
            ...(checked ? ["Desligue só se este aparelho for seu"] : []),
            "Com Google, não pedimos código",
            "Em qualquer opção, saímos após 30 min sem uso",
          ].map((point) => (
            <li key={point} className="flex items-start gap-2 leading-snug">
              <Check className="mt-px h-4 w-4 shrink-0" aria-hidden />
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
