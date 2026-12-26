import { useEffect, useRef } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { Gift, LifeBuoy, LogOut, PanelLeftClose, PlayCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SUPPORT_CHAT_EVENT } from "@/components/SupportChat";
import { LogoMark } from "@/components/LogoMark";
import { Wordmark } from "@/components/Wordmark";
import { Sidebar, SidebarContent, useSidebar } from "@/components/ui/sidebar";
import { SideMenuBody } from "@/components/shell/SideMenus";
import { sideRow } from "@/components/shell/SideParts";
import { toneOf } from "@/lib/navigation";
import { cn } from "@/lib/utils";

/** Menu lateral: marca e botão de recolher fixos; o miolo acompanha a área aberta (shell/SideMenus.tsx). */
export function AppSidebar() {
  const { isMobile, open, openMobile, setOpenMobile, toggleSidebar } = useSidebar();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  // No telefone a gaveta cobre a tela: escolher um destino a fecha.
  useEffect(() => { if (isMobile) setOpenMobile(false); }, [pathname, search, isMobile, setOpenMobile]);
  // Ao abrir o menu, o item da tela atual já aparece, sem precisar rolar.
  const listRef = useRef<HTMLDivElement>(null);
  const shown = isMobile ? openMobile : open;
  useEffect(() => {
    if (!shown) return;
    const id = requestAnimationFrame(() => listRef.current?.querySelector("[aria-current=page]")?.scrollIntoView({ block: "nearest" }));
    return () => cancelAnimationFrame(id);
  }, [shown, pathname]);
  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/auth");
  };

  return (
    <Sidebar collapsible="offcanvas" className="glass-drawer z-[45] border-0 group-data-[side=left]:border-r-0 md:p-3 md:pr-0">
      {/* A cor acompanha a área aberta (src/lib/navigation.ts): azul no Studio, água na Prompteca e nos assistentes... */}
      <div data-tone={toneOf(pathname)} className="glass-scope side-skin flex h-full min-h-0 w-full flex-col overflow-hidden md:rounded-[1.75rem]">
        <div className="flex items-center gap-3 pb-2 pl-4 pr-3 pt-3">
          <LogoMark className="h-9 w-9 shrink-0" />
          <span className="min-w-0 flex-1"><Wordmark className="h-[1.2rem]" /></span>
          <button type="button" onClick={toggleSidebar} aria-label="Fechar o menu" title="Fechar o menu" className="side-row grid h-11 w-11 place-items-center rounded-full">
            <PanelLeftClose className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>
        <SidebarContent ref={listRef} className="side-scroll gap-4 px-3 pb-5 pt-2">
          <SideMenuBody />
        </SidebarContent>

        <div className="side-foot space-y-0.5 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
          <NavLink to="/tutoriais" className={({ isActive }) => sideRow(isActive)}>
            <PlayCircle className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            <span className="flex-1">Tutoriais</span>
          </NavLink>
          <NavLink to="/indicar" className={({ isActive }) => sideRow(isActive)}>
            <Gift className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            <span className="flex-1">Indicar e ganhar</span>
            <span className="text-xs font-medium opacity-80">+30 dias</span>
          </NavLink>
          <div className="grid grid-cols-2 gap-1">
            <button type="button" className={sideRow(false)} onClick={() => window.dispatchEvent(new CustomEvent(SUPPORT_CHAT_EVENT))}>
              <LifeBuoy className="h-[18px] w-[18px] shrink-0" aria-hidden="true" /> Suporte
            </button>
            <button type="button" className={cn(sideRow(false), "text-destructive")} onClick={handleLogout}>
              <LogOut className="h-[18px] w-[18px] shrink-0" aria-hidden="true" /> Sair
            </button>
          </div>
        </div>
      </div>
    </Sidebar>
  );
}
