import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useSearchParams } from "react-router-dom";
import {
  Activity, Archive, BedDouble, BookOpen, Bot, Calculator, Compass, FileCheck, FileCog, FileText, FlaskConical, FolderHeart, FolderOpen,
  LayoutGrid, Library, ListChecks, MessageSquare, MessagesSquare, Mic, NotebookPen, Pill, Play, Plus, Scale, Sigma, Sparkles, Stethoscope,
  Sun, UserRoundCheck, UsersRound, Wind, Workflow, type LucideIcon,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SideGroup, SideOrb, SideTile, sideRow } from "@/components/shell/SideParts";
import { StudioSidebarSection } from "@/components/studio/StudioSidebarSection";
import { useAssistantRank } from "@/hooks/useAssistantRank";
import { useModeRank } from "@/hooks/useModeRank";
import { WARD_CHANGE } from "@/hooks/useWard";
import { sortByRank } from "@/lib/assistantRank";
import { sideMenuOf, type GlassTone, type SideMenu } from "@/lib/navigation";
import { PROMPTECA_CATEGORIES } from "@/lib/prompteca";
import { cn } from "@/lib/utils";

interface Item { title: string; url: string; icon: LucideIcon }

const ASSISTANTS: Item[] = [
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
type ModeId = "consultorio" | "rotina" | "operador";
const MODES: (Item & { id: ModeId; tone: GlassTone; items: Item[] })[] = [
  { id: "consultorio", title: "Modo Escuta", url: "/consultorio", icon: Mic, tone: "azul", items: [
    { title: "Novo atendimento", url: "/consultorio", icon: Play },
    { title: "Histórico", url: "/consultorio/historico", icon: FolderOpen },
  ] },
  { id: "rotina", title: "Modo Rotineiro", url: "/rotina", icon: Sun, tone: "verde", items: [
    { title: "Mapa de leitos", url: "/rotina", icon: BedDouble },
    { title: "Round", url: "/rotina/round", icon: UsersRound },
    { title: "Arquivo de altas", url: "/rotina/arquivo", icon: Archive },
  ] },
  { id: "operador", title: "Modo Operador", url: "/operador", icon: Workflow, tone: "ambar", items: [
    { title: "Central livre", url: "/operador", icon: Sparkles },
    { title: "Converter documento", url: "/operador/converter", icon: FileCog },
    { title: "Organizar exames", url: "/operador/exames", icon: ListChecks },
  ] },
];
const RECORDS: Item[] = [
  { title: "Meus Pacientes", url: "/patients", icon: UsersRound },
  { title: "Cofre Inteligente", url: "/notes", icon: NotebookPen },
  { title: "Minhas Prescrições", url: "/prescricoes", icon: Pill },
  { title: "Minhas Requisições", url: "/exames", icon: FlaskConical },
  { title: "Casos clínicos", url: "/cases", icon: FolderHeart },
  { title: "Documentos", url: "/documentos", icon: FileText },
];
const CREATE: Item[] = [
  { title: "Nova receita", url: "/prescricoes/nova", icon: Plus },
  { title: "Nova requisição", url: "/exames/novo", icon: Plus },
];

const Row = ({ item, end = false, tone }: { item: Item; end?: boolean; tone?: GlassTone }) => (
  <NavLink to={item.url} end={end} className={({ isActive }) => sideRow(isActive)}><SideOrb icon={item.icon} tone={tone} /> <span className="min-w-0 flex-1 truncate">{item.title}</span></NavLink>
);

/** Lista curta de trabalhos recentes: só o nome, nunca o conteúdo. */
interface Recent { id: string; title: string; to: string; state?: unknown }
function useRecent(key: string, load: (userId: string) => Promise<Recent[]>): Recent[] {
  const [rows, setRows] = useState<{ key: string; list: Recent[] }>({ key: "", list: [] });
  useEffect(() => {
    let active = true;
    void (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const list = session ? await load(session.user.id) : [];
      if (active) setRows({ key, list });
    })();
    return () => { active = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return rows.key === key ? rows.list : [];
}
function RecentList({ title, rows, icon: Icon }: { title: string; rows: Recent[]; icon: LucideIcon }) {
  if (!rows.length) return null;
  return (
    <SideGroup title={title}>
      {rows.map((r) => <Link key={r.id} to={r.to} state={r.state} className={cn(sideRow(false), "pl-3.5")}><Icon className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="truncate">{r.title}</span></Link>)}
    </SideGroup>
  );
}
const talksOf = (agent: string, url: string) => async (userId: string): Promise<Recent[]> => {
  const { data } = await supabase.from("conversations").select("id,name").eq("user_id", userId).eq("agent_type", agent).order("updated_at", { ascending: false }).limit(8);
  return (data ?? []).map((c) => ({ id: c.id, title: c.name, to: url, state: { openConversation: c.id } }));
};

function Tiles({ limit }: { limit?: number }) {
  const rank = useAssistantRank();
  const top = new Set(rank.slice(0, 3).map((id) => `/${id}`));
  const list = sortByRank(ASSISTANTS, rank).slice(0, limit);
  return <div className="grid grid-cols-3 gap-1">{list.map((a) => <SideTile key={a.url} {...a} highlight={top.has(a.url)} />)}</div>;
}

function AssistantsMenu() {
  const seg = useLocation().pathname.split("/")[1];
  const here = ASSISTANTS.find((a) => a.url === `/${seg}`);
  const talks = useRecent(`talk:${seg}`, here ? talksOf(seg, here.url) : async () => []);
  return <><SideGroup title="Assistentes" note="mais usados primeiro"><Tiles /></SideGroup>{here && <RecentList title={`Conversas no ${here.title}`} rows={talks} icon={MessageSquare} />}</>;
}

function ModesMenu() {
  const rank = useModeRank();
  return <>{sortByRank(MODES, rank).map((m) => <SideGroup key={m.id} title={m.title}>{m.items.map((i) => <Row key={i.url} item={i} end tone={m.tone} />)}</SideGroup>)}</>;
}

/** Leitos ocupados, para abrir o paciente direto do menu. */
function useBeds() {
  const [units, setUnits] = useState<{ id: string; name: string; beds: { id: string; bed: string; name: string }[] }[]>([]);
  useEffect(() => {
    let active = true;
    const load = async () => {
      const [u, b, a] = await Promise.all([
        supabase.from("ward_units").select("id,name").order("sort_order"), supabase.from("ward_beds").select("id,unit_id,label").order("sort_order"),
        supabase.from("ward_admissions").select("id,bed_id,patient_name").eq("status", "active"),
      ]);
      if (!active || u.error || b.error || a.error) return;
      const byBed = new Map((a.data ?? []).map((x) => [x.bed_id, x]));
      setUnits((u.data ?? []).map((x) => ({ id: x.id, name: x.name, beds: (b.data ?? []).filter((y) => y.unit_id === x.id && byBed.has(y.id)).map((y) => ({ id: byBed.get(y.id)!.id, bed: y.label, name: byBed.get(y.id)!.patient_name })) })).filter((x) => x.beds.length));
    };
    void load();
    window.addEventListener(WARD_CHANGE, load);
    return () => { active = false; window.removeEventListener(WARD_CHANGE, load); };
  }, []);
  return units;
}
function BedsList() {
  return <>{useBeds().map((u) => (
    <SideGroup key={u.id} title={u.name}>
      {u.beds.map((b) => <Link key={b.id} to={`/rotina?leito=${b.id}`} className={sideRow(false)}><span className="side-orb grid h-8 min-w-8 shrink-0 place-items-center rounded-full px-1 text-xs font-bold">{b.bed}</span><span className="truncate">{b.name}</span></Link>)}
    </SideGroup>
  ))}</>;
}

function ModeMenu({ id }: { id: ModeId }) {
  const mode = MODES.find((m) => m.id === id)!;
  const recent = useRecent(`mode:${id}`, id === "operador" ? talksOf("operador", "/operador") : id === "consultorio" ? async (userId) => {
    const { data } = await supabase.from("cases").select("id,title").eq("user_id", userId).order("updated_at", { ascending: false }).limit(8);
    return (data ?? []).map((c) => ({ id: c.id, title: c.title, to: `/cases/${c.id}` }));
  } : async () => []);
  return (
    <>
      <SideGroup title={mode.title}>{mode.items.map((i) => <Row key={i.url} item={i} end={i.url !== "/rotina/round"} />)}</SideGroup>
      {id === "rotina" ? <BedsList /> : <RecentList title={id === "operador" ? "Conversas" : "Últimos atendimentos"} rows={recent} icon={id === "operador" ? MessageSquare : FileText} />}
      <SideGroup title="Outros modos">{MODES.filter((m) => m.id !== id).map((m) => <Row key={m.id} item={m} tone={m.tone} />)}</SideGroup>
    </>
  );
}

function PromptecaMenu() {
  const [params] = useSearchParams();
  const kind = params.get("tipo") ?? "", topic = params.get("tema") ?? "";
  const to = (tipo: string, tema: string) => { const p = new URLSearchParams(); if (tipo) p.set("tipo", tipo); if (tema) p.set("tema", tema); return `/prompteca${p.size ? `?${p}` : ""}`; };
  const kinds: [string, string, LucideIcon][] = [["", "Todos", LayoutGrid], ["prompt", "Prompts", FileText], ["assistant", "Assistentes", Bot], ["mine", "Meus publicados", UserRoundCheck]];
  return (
    <>
      <Link to="/prompteca?publicar=" className="glass-cta flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold"><Plus className="h-[18px] w-[18px]" aria-hidden="true" /> Publicar</Link>
      <SideGroup title="Mostrar">{kinds.map(([k, label, icon]) => <Link key={k} to={to(k, topic)} aria-current={kind === k ? "true" : undefined} className={cn(sideRow(false), kind === k && "side-current")}><SideOrb icon={icon} /> {label}</Link>)}</SideGroup>
      <SideGroup title="Temas">{PROMPTECA_CATEGORIES.map((c) => <Link key={c.id} to={to(kind, topic === c.id ? "" : c.id)} aria-current={topic === c.id ? "true" : undefined} className={cn(sideRow(false), "pl-4", topic === c.id && "side-current")}>{c.label}</Link>)}</SideGroup>
    </>
  );
}

function RecordsMenu() {
  return <><SideGroup title="Acervo clínico">{RECORDS.map((i) => <Row key={i.url} item={i} />)}</SideGroup><SideGroup title="Criar">{CREATE.map((i) => <Row key={i.url} item={i} end />)}</SideGroup></>;
}

/** Início e conta: um resumo do que o médico mais usa. */
function HomeMenu() {
  const rank = useModeRank();
  return (
    <>
      <SideGroup title="Seus assistentes"><Tiles limit={6} /></SideGroup>
      <SideGroup title="Modos">{sortByRank(MODES, rank).map((m) => <Row key={m.id} item={m} tone={m.tone} />)}</SideGroup>
      <SideGroup title="Acervo">{RECORDS.slice(0, 4).map((i) => <Row key={i.url} item={i} />)}<Row item={{ title: "Prompteca", url: "/prompteca", icon: Library }} tone="agua" /></SideGroup>
    </>
  );
}

const MENUS: Record<SideMenu, ReactNode> = {
  inicio: <HomeMenu />, assistentes: <AssistantsMenu />, modos: <ModesMenu />, consultorio: <ModeMenu id="consultorio" />, rotina: <ModeMenu id="rotina" />, operador: <ModeMenu id="operador" />,
  acervo: <RecordsMenu />, prompteca: <PromptecaMenu />, studio: <StudioSidebarSection />,
};

/** O miolo do menu lateral muda com a área aberta: cada tela mostra as próprias ferramentas. */
export function SideMenuBody() {
  const menu = sideMenuOf(useLocation().pathname);
  return <div key={menu} className="flex flex-col gap-4 motion-safe:animate-fade-in">{MENUS[menu]}</div>;
}
