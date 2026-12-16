import { Link, useLocation } from "react-router-dom";
import { NAV_AREAS, areaOf, type NavArea } from "@/lib/navigation";
import { useSidebar } from "@/components/ui/sidebar";
import { setStudioEnabled } from "@/lib/studio";
import { cn } from "@/lib/utils";

/** Entrar no Studio pelo menu já liga o Studio, como a chave do menu lateral. */
const onGo = (area: NavArea) => () => { if (area.id === "studio") setStudioEnabled(true); };

/** Menu do computador. Nas telas de trabalho fica só com ícones, para sobrar espaço ao cabeçalho do assistente. */
export function TopNav({ compact = false, glass = false, tight = false }: { compact?: boolean; glass?: boolean; tight?: boolean }) {
  const active = areaOf(useLocation().pathname);
  const { open } = useSidebar(); // com a gaveta aberta, telas menores mostram só os ícones
  return (
    <nav aria-label="Áreas da MedStation"
      className={cn("flex items-center gap-0.5 rounded-full p-1", glass ? "glass glass-scope" : "border border-border bg-card", compact ? "hidden xl:flex" : "hidden lg:flex")}>
      {NAV_AREAS.map((a) => {
        const on = a.id === active;
        return (
          <Link key={a.id} to={a.url} onClick={onGo(a)} aria-current={on ? "page" : undefined}
            aria-label={a.label} title={compact || open || tight ? a.label : undefined}
            className={cn("flex items-center gap-2 rounded-full text-sm font-semibold transition-colors", compact ? "h-9 w-9 justify-center" : "h-10 px-3.5 xl:px-4",
              on ? "glass-cta" : glass ? "hover:bg-[color:var(--glass-fill-in)]" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
            <a.icon className="h-[17px] w-[17px] shrink-0" aria-hidden="true" />
            {!compact && <span className={cn(open ? "max-[1439px]:hidden" : tight && "max-xl:hidden")}>{a.label}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

/** Barra inferior do telefone e do tablet. */
export function BottomNav() {
  const active = areaOf(useLocation().pathname);
  return (
    <nav aria-label="Áreas da MedStation"
      className="glass-scope fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden print:hidden">
      <div className="glass mx-auto grid max-w-md grid-cols-[1fr_1.3fr_1fr_1.25fr_1fr] rounded-[2rem] p-1 [background:var(--glass-fill-solid)]">
        {NAV_AREAS.map((a) => {
          const on = a.id === active;
          return (
            <Link key={a.id} to={a.url} onClick={onGo(a)} aria-current={on ? "page" : undefined}
              className={cn("flex h-[3.4rem] min-w-0 flex-col items-center justify-center gap-0.5 rounded-[1.7rem] text-[0.7rem] font-semibold tracking-tight", on && "glass-cta")}>
              <a.icon className="h-[21px] w-[21px]" strokeWidth={1.9} aria-hidden="true" />
              {a.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
