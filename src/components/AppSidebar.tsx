import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Activity, Archive, BedDouble, BookOpen, Calculator, ChevronDown, Compass, FileCheck, FileCog, FileText, FlaskConical,
  FolderOpen, Gift, Home, LifeBuoy, ListChecks, LogOut, MessagesSquare, Mic, NotebookPen, PanelLeftClose, Pill, Play, Scale, Sigma,
  Sparkles, Stethoscope, Sun, UsersRound, Wind, Workflow, type LucideIcon,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SUPPORT_CHAT_EVENT } from "@/components/SupportChat";
import { LogoMark } from "@/components/LogoMark";
import { Wordmark } from "@/components/Wordmark";
import { Sidebar, SidebarContent, useSidebar } from "@/components/ui/sidebar";
import { SideGroup, SideOrb, SideTile, sideRow } from "@/components/shell/SideParts";
import { StudioSidebarSection } from "@/components/studio/StudioSidebarSection";
import { Switch } from "@/components/ui/switch";
import { useAssistantRank } from "@/hooks/useAssistantRank";
import { sortByRank } from "@/lib/assistantRank";
import { toneOf, type GlassTone } from "@/lib/navigation";
import { setStudioEnabled, useStudioStore } from "@/lib/studio";
import { cn } from "@/lib/utils";

const MODULES_KEY = "ms_sidebar_closed_modules";

const homeModule = { title: "Início", url: "/dashboard", icon: Home };

const agentModules = [
  { title: "Clínicus", url: "/clinicus", icon: Stethoscope },
  { title: "Examinus", url: "/examinus", icon: Activity },
  { title: "Gasometrus", url: "/gasometrus", icon: Wind },
  { title: "Scorius", url: "/scorius", icon: Calculator },
  { title: "Numerus", url: "/numerus", icon: Sigma },
  { title: "Prescriptus", url: "/prescriptus", icon: Pill },
  { title: "Atestus", url: "/atestus", icon: FileCheck },
  { title: "Protocolus", url: "/protocolus", icon: BookOpen },
  { title: "Orientus", url: "/orientus", icon: Compass },
  { title: "CODexus", url: "/codexus", icon: FileText },
  { title: "Mediscuss", url: "/mediscuss", icon: MessagesSquare },
  { title: "Legalis", url: "/legalis", icon: Scale },

];

const consultorioModule = { title: "Modo Escuta", url: "/consultorio", icon: Mic };

const consultorioSubItems = [
  { title: "Novo atendimento", url: "/consultorio", icon: Play },
  { title: "Histórico", url: "/consultorio/historico", icon: FolderOpen },
];

const rotinaModule = { title: "Modo Rotineiro", url: "/rotina", icon: Sun };

const rotinaSubItems = [
  { title: "Mapa de leitos", url: "/rotina", icon: BedDouble },
  { title: "Arquivo de altas", url: "/rotina/arquivo", icon: Archive },
];

const operadorModule = { title: "Modo Operador", url: "/operador", icon: Workflow };

const operadorSubItems = [
  { title: "Central livre", url: "/operador", icon: Sparkles },
  { title: "Converter documento", url: "/operador/converter", icon: FileCog },
  { title: "Organizar exames", url: "/operador/exames", icon: ListChecks },
];

const recordsModules = [
  { title: "Meus Pacientes", url: "/patients", icon: UsersRound, hint: "Casos e histórico" },
  { title: "Cofre Inteligente", url: "/notes", icon: NotebookPen, hint: "Notas e arquivos" },
  { title: "Minhas Prescrições", url: "/prescricoes", icon: Pill, hint: "Simples e controle especial" },
  { title: "Minhas Requisições", url: "/exames", icon: FlaskConical, hint: "Pedidos de exame" },
];

interface SubItem { title: string; url: string; icon: LucideIcon }

/** Um modo de trabalho: cabeçalho que abre e fecha, com a cor da própria área no ícone. */
function ModeBlock({ title, icon, tone, items, open, onToggle, pathname }: {
  title: string; icon: LucideIcon; tone: GlassTone; items: SubItem[]; open: boolean; onToggle: () => void; pathname: string;
}) {
  return (
    <div>
      <button type="button" onClick={onToggle} aria-expanded={open} className={cn(sideRow(false), "w-full font-semibold")}>
        <SideOrb icon={icon} tone={tone} />
        <span className="flex-1 text-left">{title}</span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 opacity-70 transition-transform", !open && "-rotate-90")} aria-hidden="true" />
      </button>
      {open && (
        <div className="side-branch ml-[1.6rem] space-y-0.5 py-0.5 pl-3">
          {items.map((sub) => (
            <NavLink key={sub.url} to={sub.url} end className={cn(sideRow(pathname === sub.url), "min-h-9 text-[0.85rem]")}>
              <sub.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="flex-1">{sub.title}</span>
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}

export function AppSidebar() {
  const { isMobile, open, openMobile, setOpenMobile, toggleSidebar } = useSidebar();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const studio = useStudioStore();
  const rank = useAssistantRank();
  const agents = sortByRank(agentModules, rank);
  const used = new Set(rank.slice(0, 3).map((id) => `/${id}`));
  const ranked = agents.some((a) => used.has(a.url));
  // No telefone a gaveta cobre a tela: escolher um destino a fecha.
  useEffect(() => { if (isMobile) setOpenMobile(false); }, [pathname, isMobile, setOpenMobile]);
  // Ao abrir o menu, o item da tela atual já aparece, sem precisar rolar.
  const listRef = useRef<HTMLDivElement>(null);
  const shown = isMobile ? openMobile : open;
  useEffect(() => {
    if (!shown) return;
    const id = requestAnimationFrame(() => listRef.current?.querySelector("[aria-current=page]")?.scrollIntoView({ block: "nearest" }));
    return () => cancelAnimationFrame(id);
  }, [shown, pathname]);
  // Conversas do Studio só aparecem dentro dele; nas outras telas o menu mostra todas as ferramentas.
  const studioMode = studio.enabled && /^\/(studio|prompteca)(\/|$)/.test(pathname);
  const [closed, setClosed] = useState<Record<string, boolean>>(() => {
    try { return JSON.parse(localStorage.getItem(MODULES_KEY) || "{}"); } catch { return {}; }
  });
  const toggle = (key: string) => () => setClosed((prev) => {
    const next = { ...prev, [key]: !prev[key] };
    try { localStorage.setItem(MODULES_KEY, JSON.stringify(next)); } catch { /* ignore */ }
    return next;
  });

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/auth");
  };

  return (
    <Sidebar collapsible="offcanvas" className="glass-drawer z-30 border-0 group-data-[side=left]:border-r-0 md:p-3 md:pr-0">
      {/* A cor acompanha a área aberta (src/lib/navigation.ts): azul no Studio, água na Prompteca e nos assistentes... */}
      <div data-tone={toneOf(pathname)} className="glass-scope side-skin flex h-full min-h-0 w-full flex-col overflow-hidden md:rounded-[1.75rem]">
        <div className="flex items-center gap-3 pb-2 pl-4 pr-3 pt-3">
          <LogoMark className="h-9 w-9 shrink-0" />
          <span className="min-w-0 flex-1"><Wordmark className="h-[1.2rem]" /></span>
          <button type="button" onClick={toggleSidebar} aria-label="Fechar o menu" title="Fechar o menu" className="side-row grid h-11 w-11 place-items-center rounded-full">
            <PanelLeftClose className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>
        <div className="px-3 pb-2">
          <div className="glass-in flex min-h-11 items-center justify-between gap-2 rounded-full pl-4 pr-3">
            <label htmlFor="studio-toggle" className="flex flex-1 cursor-pointer items-center gap-2 text-sm font-semibold">
              <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" /> Studio
              <span className="text-xs font-medium text-muted-foreground">Beta</span>
            </label>
            <Switch id="studio-toggle" checked={studioMode}
              onCheckedChange={(on) => { setStudioEnabled(on); navigate(on ? "/studio" : "/dashboard"); }} />
          </div>
        </div>

        <SidebarContent ref={listRef} className="side-scroll gap-4 px-3 pb-5 pt-2">
          {studioMode ? <StudioSidebarSection /> : (
            <>
              <NavLink to={homeModule.url} className={({ isActive }) => cn(sideRow(isActive), "shrink-0")}>
                <SideOrb icon={homeModule.icon} /> {homeModule.title}
              </NavLink>

              <SideGroup title="Assistentes" note={ranked ? "mais usados primeiro" : undefined} open={!closed.assistentes} onToggle={toggle("assistentes")}>
                <div className="grid grid-cols-3 gap-1">
                  {agents.map((item) => <SideTile key={item.url} {...item} highlight={used.has(item.url)} />)}
                </div>
              </SideGroup>

              <SideGroup title="Modos de trabalho">
                <ModeBlock {...consultorioModule} tone="azul" items={consultorioSubItems} pathname={pathname} open={!closed.escuta} onToggle={toggle("escuta")} />
                <ModeBlock {...rotinaModule} tone="verde" items={rotinaSubItems} pathname={pathname} open={!closed.rotina} onToggle={toggle("rotina")} />
                <ModeBlock {...operadorModule} tone="ambar" items={operadorSubItems} pathname={pathname} open={!closed.operador} onToggle={toggle("operador")} />
              </SideGroup>

              <SideGroup title="Acervo clínico" note="Beta">
                {recordsModules.map((item) => (
                  <NavLink key={item.url} to={item.url} className={({ isActive }) => cn(sideRow(isActive), "py-1.5")}>
                    <SideOrb icon={item.icon} />
                    <span className="flex min-w-0 flex-1 flex-col leading-tight">
                      <span>{item.title}</span>
                      <span className="truncate text-xs font-normal opacity-80">{item.hint}</span>
                    </span>
                  </NavLink>
                ))}
              </SideGroup>
            </>
          )}
        </SidebarContent>

        <div className="side-foot space-y-0.5 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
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
