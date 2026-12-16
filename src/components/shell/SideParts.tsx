import { type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { ChevronDown, type LucideIcon } from "lucide-react";
import type { GlassTone } from "@/lib/navigation";
import { cn } from "@/lib/utils";

/** Linha do menu lateral. Ativa: a mesma pílula cheia do menu do topo. */
export const sideRow = (active: boolean) =>
  cn("side-row flex min-h-11 items-center gap-3 rounded-full px-2.5 text-sm font-medium transition-colors", active && "glass-cta font-semibold");

/** Ícone em vidro. Com `tone`, usa a cor de outra área (ex.: Modo Escuta é sempre azul). */
export function SideOrb({ icon: Icon, tone }: { icon: LucideIcon; tone?: GlassTone }) {
  return (
    <span data-tone={tone} className="side-orb grid h-8 w-8 shrink-0 place-items-center rounded-full" aria-hidden="true">
      <Icon className="h-[17px] w-[17px]" strokeWidth={1.9} />
    </span>
  );
}

/** Assistente em bloco, como na tela Assistentes: os doze cabem à vista. `highlight` marca os três mais usados. */
export function SideTile({ title, url, icon, highlight }: { title: string; url: string; icon: LucideIcon; highlight?: boolean }) {
  return (
    <NavLink to={url} className={({ isActive }) => cn("side-row flex min-h-[4.4rem] min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl text-xs font-medium tracking-tight transition-colors", isActive ? "glass-cta font-semibold" : highlight && "glass-in")}>
      <SideOrb icon={icon} /> {title}
    </NavLink>
  );
}

/** Grupo com título; com `onToggle`, o título abre e fecha a lista. */
export function SideGroup({ title, note, open = true, onToggle, action, children }: {
  title: string; note?: string; open?: boolean; onToggle?: () => void; action?: ReactNode; children: ReactNode;
}) {
  const label = <>{title}{note && <span className="font-medium opacity-80">{note}</span>}</>;
  return (
    <section className="shrink-0">
      <div className="flex items-center justify-between pl-2.5 pr-1">
        {onToggle ? (
          <button type="button" onClick={onToggle} aria-expanded={open} className="flex min-h-9 flex-1 items-center justify-between gap-2 pr-1.5 text-xs font-semibold text-muted-foreground">
            <span className="flex items-center gap-2">{label}</span>
            <ChevronDown className={cn("h-4 w-4 transition-transform", !open && "-rotate-90")} aria-hidden="true" />
          </button>
        ) : <h2 className="flex min-h-9 items-center gap-2 text-xs !font-semibold !tracking-normal text-muted-foreground">{label}</h2>}
        {action}
      </div>
      {open && <div className="space-y-0.5">{children}</div>}
    </section>
  );
}
