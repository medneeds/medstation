import { type CSSProperties, ReactNode, Suspense, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { FolderOpen, Sparkles } from "lucide-react";
import { SidebarProvider, SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { Search } from "lucide-react";
import { SearchDialog } from "@/components/SearchDialog";
import NotificationBell from "@/components/NotificationBell";
import { HeaderUserMenu } from "@/components/HeaderUserMenu";
import { HeaderThemeToggle } from "@/components/HeaderThemeToggle";
import { SupportChat } from "@/components/SupportChat";
import { GlassBackdrop } from "@/components/glass/GlassBackdrop";
import { BottomNav, TopNav } from "@/components/shell/MainNav";
import { LogoLine, LogoMark } from "@/components/LogoMark";
import { ASSISTANT_SEGMENTS, hubTone, showsBottomNav, toneOf } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { AnnouncementsBanner } from "@/components/AnnouncementsBanner";
import { BlackInAppOffer } from "@/components/BlackInAppOffer";
import { TrialCountdownBanner } from "@/components/TrialCountdownBanner";
import { LegacyTrialInviteDialog } from "@/components/LegacyTrialInviteDialog";
import { NpsWidget } from "@/components/NpsWidget";
import { AssistantPromoEngine } from "@/components/AssistantPromoEngine";
import { ConciergeInternal } from "@/components/ConciergeInternal";
import { AccessContentGate, TrialWelcomeDialog } from "@/components/AccessExperienceGate";
import { FirstAccessGate } from "@/components/FirstAccessGate";
import { AssistantHeaderSlotProvider } from "@/components/AssistantHeaderSlot";
import { OPEN_CONCIERGE_EVENT } from "@/components/chat/ChatMobileMenu";


/** Placeholder discreto exibido enquanto o chunk da página carrega. */
function PageFallback() {
  return (
    <div className="w-full animate-pulse space-y-4 py-2" aria-hidden="true">
      <div className="h-8 w-56 rounded-lg bg-muted/60" />
      <div className="h-4 w-80 max-w-full rounded bg-muted/40" />
      <div className="h-64 w-full rounded-2xl bg-muted/30" />
    </div>
  );
}

/** Marca no cabeçalho. Com o menu lateral aberto ela já está lá, então sai daqui e dá espaço às áreas. */
function HeaderBrand() {
  const { open, isMobile } = useSidebar();
  if (open && !isMobile) return null;
  return (
    <Link to="/dashboard" className="flex shrink-0 items-center gap-2 rounded-full pr-2 text-lg font-bold tracking-tight" aria-label="MedStation, início">
      <LogoMark className="h-9 w-9" />
      <span className="max-[360px]:hidden lg:max-xl:hidden">MedStation</span>
    </Link>
  );
}

/** "Modo Escuta" vira "Escuta" no telefone, para caber inteiro ao lado da marca. */
const shortOnPhone = (name: string) =>
  name.startsWith("Modo ") ? <><span className="max-sm:hidden">Modo </span>{name.slice(5)}</> : name;

/** Nas telas de trabalho a marca fica como marca d'água: traço discreto, sempre visível, e leva ao Início. */
function HeaderWatermark({ named }: { named?: boolean }) {
  const { open, isMobile } = useSidebar();
  if (open && !isMobile) return null;
  return (
    <Link to="/dashboard" aria-label="MedStation, início" title="MedStation, início"
      className="flex h-11 shrink-0 items-center gap-2 rounded-full px-1 text-foreground opacity-60 transition-opacity hover:opacity-100 focus-visible:opacity-100">
      <LogoLine className="h-5 w-[1.6rem]" />
      {named && <span className="hidden text-base font-semibold tracking-tight min-[1440px]:inline">MedStation</span>}
    </Link>
  );
}

interface DashboardLayoutProps {
  children: ReactNode;
}

const ROUTE_LABELS: Record<string, string> = {
  dashboard: "Início",
  assistentes: "Assistentes",
  modos: "Modos",
  registros: "Meus registros",
  prompteca: "Prompteca",
  studio: "Studio",
  clinicus: "Clínicus",
  examinus: "Examinus",
  gasometrus: "Gasometrus",
  scorius: "Scorius",
  numerus: "Numerus",
  prescriptus: "Prescriptus",
  atestus: "Atestus",
  protocolus: "Protocolus",
  orientus: "Orientus",
  codexus: "CODexus",
  mediscuss: "Mediscuss",
  legalis: "Legalis",

  settings: "Perfil",
  pricing: "Assinatura",
  patients: "Pacientes",
  cases: "Casos clínicos",
  prescricoes: "Prescrições",
  notes: "Notas",
  consultorio: "Modo Escuta",
  rotina: "Modo Rotineiro",
  operador: "Modo Operador",
};

function getCrumb(pathname: string) {
  const seg = pathname.split("/").filter(Boolean)[0] || "dashboard";
  return ROUTE_LABELS[seg] || seg.charAt(0).toUpperCase() + seg.slice(1);
}

export function DashboardLayout(props: DashboardLayoutProps) {
  return (
    <FirstAccessGate>
      <DashboardLayoutInner {...props} />
    </FirstAccessGate>
  );
}

function DashboardLayoutInner({ children }: DashboardLayoutProps) {
  const { pathname, search } = useLocation();

  const crumb = getCrumb(pathname);
  const [searchOpen, setSearchOpen] = useState(false);
  const [conciergeOpen, setConciergeOpen] = useState(false);
  const [assistantHeaderTarget, setAssistantHeaderTarget] = useState<HTMLDivElement | null>(null);
  const isAssistant =
    [...ASSISTANT_SEGMENTS, "operador"].includes(pathname.split("/").filter(Boolean)[0] || "");
  const tone = toneOf(pathname);
  /** Telas de entrada: marca, menu central e cabeçalho solto. As internas usam o cabeçalho compacto. */
  const hub = hubTone(pathname) !== null;
  const bottomNav = showsBottomNav(pathname);
  const inStudio = pathname.startsWith("/studio");
  const isEmbed =
    typeof window !== "undefined" &&
    new URLSearchParams(search || window.location.search).get("embed") === "1";

  if (isEmbed) {
    return (
      <main className="min-h-screen w-full bg-background overflow-x-hidden p-3 md:p-4">
        <AccessContentGate><Suspense fallback={<PageFallback />}>{children}</Suspense></AccessContentGate>
      </main>
    );
  }

  // Pré-carrega os chunks dos assistentes no tempo ocioso, para que a troca
  // entre eles seja instantânea (sem espera de download).
  useEffect(() => {
    const prefetch = () => {
      import("@/pages/Clinicus");
      import("@/pages/Examinus");
      import("@/pages/Prescriptus");
      import("@/pages/Gasometrus");
      import("@/pages/Protocolus");
      import("@/pages/Orientus");
      import("@/pages/Atestus");
      import("@/pages/Mediscuss");
      import("@/pages/Legalis");
      import("@/pages/Codexus");
    };
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(prefetch);
    else setTimeout(prefetch, 1500);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((o) => !o);
      }
    };
    const onConcierge = () => setConciergeOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_CONCIERGE_EVENT, onConcierge);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_CONCIERGE_EVENT, onConcierge);
    };
  }, []);

  return (
    <AssistantHeaderSlotProvider target={assistantHeaderTarget}>
      {/* Menu completo em gaveta; no Studio do computador já abre, porque é onde ficam as conversas. */}
      <SidebarProvider key={inStudio ? "studio" : "app"} defaultOpen={inStudio} style={{ "--sidebar-width": "17.5rem" } as CSSProperties}>
        <GlassBackdrop tone={tone} />
        <div data-tone={tone} className="app-shell relative flex min-h-screen w-full">
          <AppSidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <header className={cn(
              "sticky top-0 flex h-14 items-center gap-2 px-3 md:px-5",
              isAssistant ? "z-40" : "z-20",
              "glass-scope glass-header",
              hub && "lg:top-3 lg:mt-3 lg:px-8",
            )}>
              <div className={cn("flex min-w-0 items-center gap-2", (hub || !isAssistant) && "flex-1 basis-0", isAssistant && "flex-1")}>
                <SidebarTrigger aria-label="Abrir o menu completo" title="Menu completo"
                  className="glass h-11 w-11 shrink-0 rounded-full hover:bg-transparent" />
                {hub ? (
                  <HeaderBrand />
                ) : (
                  <>
                    <HeaderWatermark named={!isAssistant} />
                    {isAssistant && <TopNav glass compact />}
                    {!isAssistant && <span className="truncate text-base font-semibold tracking-tight text-foreground">{shortOnPhone(crumb)}</span>}
                  </>
                )}
                <div
                  ref={setAssistantHeaderTarget}
                  className={isAssistant ? "flex min-w-0 flex-1 items-center" : "hidden"}
                />
              </div>

              {!isAssistant && <TopNav glass />}

              <div className={cn("flex shrink-0 items-center justify-end gap-1.5 md:gap-2", !isAssistant && "lg:flex-1 lg:basis-0")}>
                {hub && (
                  <Link to="/registros" aria-label="Meus registros" title="Meus registros" className="glass hidden h-11 w-11 shrink-0 place-items-center rounded-full xl:grid">
                    <FolderOpen className="h-[18px] w-[18px]" />
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  aria-label="Buscar casos, notas e assistentes"
                  title="Buscar (Ctrl+K)"
                  className={cn("h-11 w-11 shrink-0 place-items-center rounded-full", "glass", isAssistant ? "hidden xl:grid" : "grid")}
                >
                  <Search className="h-[18px] w-[18px]" />
                </button>
                {/* Celular nos assistentes: ajuda e tema ficam no menu "⋯" do chat */}
                <button
                  type="button"
                  onClick={() => setConciergeOpen(true)}
                  aria-label="Abrir o Copiloto MedStation"
                  title="Copiloto"
                  className={cn("h-11 w-11 shrink-0 place-items-center rounded-full", "glass hidden md:grid")}
                >
                  <Sparkles className="h-[18px] w-[18px]" />
                </button>
                <span className="hidden md:contents">
                  <HeaderThemeToggle className="glass h-11 w-11 rounded-full border-0 md:h-11 md:w-11" />
                </span>
                <div className="glass shrink-0 rounded-full [&_button]:h-11 [&_button]:w-11 [&_button]:rounded-full"><NotificationBell /></div>
                <HeaderUserMenu glass />
              </div>
            </header>

            <main className={cn(
              "glass-scope flex-1 overflow-x-clip p-4 md:p-6 lg:p-8",
              !hub && "glass-work",
              bottomNav && "max-lg:pb-28",
            )}>
              <AnnouncementsBanner />
              <BlackInAppOffer fallback={<TrialCountdownBanner />} />
              <AccessContentGate><Suspense fallback={<PageFallback />}>{children}</Suspense></AccessContentGate>
            </main>
          </div>
        </div>
        {bottomNav && <BottomNav />}
      </SidebarProvider>
      <TrialWelcomeDialog />
      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
      <SupportChat />
      <NpsWidget />
      <AssistantPromoEngine />
      <ConciergeInternal open={conciergeOpen} onOpenChange={setConciergeOpen} />
      <LegacyTrialInviteDialog />
    </AssistantHeaderSlotProvider>
  );
}
