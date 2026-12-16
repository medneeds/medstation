import { lazy, memo, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType, type KeyboardEvent, type LazyExoticComponent, type PointerEvent, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { AssistantPaneProvider } from "@/components/AssistantHeaderSlot";
import { splitWith, stageSlug, stageTool, touchOpen, visibleSlugs, type Split } from "@/lib/assistantStage";
import { cn } from "@/lib/utils";

const page = (load: () => Promise<{ default: ComponentType }>) =>
  lazy(() => load().then((m) => ({ default: memo(m.default) as unknown as ComponentType })));

const PAGES: Record<string, LazyExoticComponent<ComponentType>> = {
  clinicus: page(() => import("@/pages/Clinicus")),
  examinus: page(() => import("@/pages/Examinus")),
  scorius: page(() => import("@/pages/Scorius")),
  numerus: page(() => import("@/pages/Numerus")),
  prescriptus: page(() => import("@/pages/Prescriptus")),
  codexus: page(() => import("@/pages/Codexus")),
  gasometrus: page(() => import("@/pages/Gasometrus")),
  atestus: page(() => import("@/pages/Atestus")),
  protocolus: page(() => import("@/pages/Protocolus")),
  orientus: page(() => import("@/pages/Orientus")),
  mediscuss: page(() => import("@/pages/Mediscuss")),
  legalis: page(() => import("@/pages/Legalis")),
  operador: page(() => import("@/pages/Operador")),
};

const SPLIT_KEY = "ms_split";
const readSplit = (): Split | null => {
  try {
    const v = JSON.parse(sessionStorage.getItem(SPLIT_KEY) || "null");
    return Array.isArray(v) && v.length === 2 && v[0] !== v[1] && v.every((s) => stageTool(s)) ? (v as Split) : null;
  } catch { return null; }
};

const WIDE = "(min-width: 1024px)";
function useWide() {
  const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches);
  useEffect(() => {
    const mq = window.matchMedia(WIDE);
    const on = () => setWide(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return wide;
}

function Pane({ slug, side, active, current, split, peer, title, tools, openBeside, onClose, children }: {
  slug: string; side: 0 | 1; active: boolean; current: boolean; split: boolean; peer?: string;
  title: HTMLElement | null; tools: HTMLElement | null; openBeside?: (slug: string) => void; onClose: () => void; children: ReactNode;
}) {
  const [ownTitle, setOwnTitle] = useState<HTMLElement | null>(null);
  const [ownTools, setOwnTools] = useState<HTMLElement | null>(null);
  const value = useMemo(() => ({
    active, current, split, peer: peer ? stageTool(peer) : undefined, openBeside,
    title: !active ? null : split ? ownTitle : title,
    tools: !active ? null : split ? ownTools : tools,
  }), [active, current, split, peer, openBeside, ownTitle, ownTools, title, tools]);
  const name = stageTool(slug)?.title ?? slug;

  return (
    <section aria-label={name} hidden={!active} style={split ? { order: side * 2 } : undefined}
      className={cn("stage-pane relative min-h-0 min-w-0 flex-col", active ? "flex" : "hidden", split && "stage-split glass-split")}>
      <div className={cn("shrink-0 items-center gap-2 px-3 pt-2.5", split ? "flex" : "hidden")}>
        <div ref={setOwnTitle} className="flex min-w-0 flex-1 items-center" />
        <div ref={setOwnTools} className="flex shrink-0 items-center" />
        <button type="button" onClick={onClose} aria-label={`Fechar ${name}`} title={`Fechar ${name}`} className="side-row grid h-9 w-9 shrink-0 place-items-center rounded-full">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="min-h-0 flex-1">
        <AssistantPaneProvider value={value}>{children}</AssistantPaneProvider>
      </div>
    </section>
  );
}

/**
 * Palco dos assistentes. Fica montado no layout: ao trocar de tela, cada assistente só é escondido, e volta
 * com a conversa, o rascunho, os modos e a rolagem como estavam (uma resposta em andamento continua chegando).
 * Também mostra dois deles lado a lado no computador.
 */
export function AssistantStage({ title, tools, onVisible }: { title: HTMLElement | null; tools: HTMLElement | null; onVisible?: (slugs: string[]) => void }) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const wide = useWide();
  const current = stageSlug(pathname);
  const [split, setSplitState] = useState<Split | null>(readSplit);
  const setSplit = useCallback((next: Split | null) => {
    setSplitState(next);
    try { if (next) sessionStorage.setItem(SPLIT_KEY, JSON.stringify(next)); else sessionStorage.removeItem(SPLIT_KEY); } catch { /* ignore */ }
  }, []);

  const visible = visibleSlugs(current, split, wide);
  const visibleKey = visible.join("+");
  const [opened, setOpened] = useState<string[]>(visible);
  if (visible.length) {
    const next = touchOpen(opened, visible);
    if (next !== opened) setOpened(next);
  }
  useLayoutEffect(() => { onVisible?.(visibleKey ? visibleKey.split("+") : []); }, [visibleKey, onVisible]);

  // Abrir a partir de um caso pede um assistente novo, ligado àquele caso.
  const caseId = new URLSearchParams(search).get("caseId");
  const [cases, setCases] = useState<Record<string, string>>({});
  if (current && caseId && cases[current] !== caseId) setCases({ ...cases, [current]: caseId });

  const isSplit = visible.length === 2;
  const openBeside = useCallback((slug: string) => {
    if (current) setSplit(splitWith(current, split, slug));
  }, [current, split, setSplit]);
  const close = (slug: string) => {
    const other = split?.find((s) => s !== slug);
    setSplit(null);
    if (slug === current && other) navigate(stageTool(other)!.url);
  };

  // Divisória: arrastar ou usar as setas.
  const boxRef = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState(50);
  const clamp = (n: number) => Math.min(68, Math.max(32, n));
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId) || !boxRef.current) return;
    const box = boxRef.current.getBoundingClientRect();
    setRatio(clamp(((e.clientX - box.left) / box.width) * 100));
  };
  const keys = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); setRatio((r) => clamp(r + (e.key === "ArrowLeft" ? -4 : 4))); }
  };

  if (!opened.length) return null;
  return (
    <div ref={boxRef} hidden={!current} className={cn("assistant-stage min-h-[20rem] flex-1 basis-0", current ? "grid" : "hidden", isSplit && "gap-0 p-3 pt-1")}
      style={isSplit ? { gridTemplateColumns: `minmax(0,${ratio}fr) 0.875rem minmax(0,${100 - ratio}fr)` } : { gridTemplateColumns: "minmax(0,1fr)" }}>
      {[...opened].sort().map((slug) => {
        const Page = PAGES[slug];
        const active = visible.includes(slug);
        return (
          <Pane key={`${slug}:${cases[slug] ?? ""}`} slug={slug} side={split?.[1] === slug ? 1 : 0} active={active} current={slug === current}
            split={active && isSplit} peer={isSplit ? visible.find((s) => s !== slug) : undefined}
            title={title} tools={tools} openBeside={wide ? openBeside : undefined} onClose={() => close(slug)}>
            <Suspense fallback={<div className="grid h-full place-items-center text-sm text-muted-foreground">Abrindo...</div>}><Page /></Suspense>
          </Pane>
        );
      })}
      {isSplit && (
        <div role="separator" aria-orientation="vertical" aria-label="Ajustar a largura dos dois assistentes" aria-valuenow={Math.round(ratio)} aria-valuemin={32} aria-valuemax={68}
          tabIndex={0} style={{ order: 1 }} className="stage-divider group grid cursor-col-resize touch-none place-items-center"
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={drag} onKeyDown={keys} onDoubleClick={() => setRatio(50)}>
          <span className="h-12 w-1 rounded-full bg-current opacity-30 transition-opacity group-hover:opacity-80" />
        </div>
      )}
    </div>
  );
}
