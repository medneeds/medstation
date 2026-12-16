import { Columns2, Replace } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAssistantRank } from "@/hooks/useAssistantRank";
import { sortByRank } from "@/lib/assistantRank";
import { STAGE_TOOLS } from "@/lib/assistantStage";

/** Escolhe o segundo assistente da tela dividida; já dividida, troca o do outro lado. */
export function SplitMenu({ self, peer, onPick }: { self: string; peer?: string; onPick: (slug: string) => void }) {
  const rank = useAssistantRank();
  const label = peer ? "Trocar o assistente ao lado" : "Abrir outro assistente ao lado";
  const Icon = peer ? Replace : Columns2;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="side-row grid h-9 w-9 shrink-0 place-items-center rounded-full" aria-label={label} title={label}>
        <Icon className="h-4 w-4" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="z-[80] max-h-[70vh] w-64 overflow-y-auto">
        <DropdownMenuLabel className="text-xs font-semibold text-muted-foreground">{label}</DropdownMenuLabel>
        {sortByRank(STAGE_TOOLS, rank).filter((t) => t.slug !== self && t.slug !== peer).map((t) => (
          <DropdownMenuItem key={t.slug} onSelect={() => onPick(t.slug)} className="min-h-10 gap-3">
            <t.icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" /> {t.title}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
