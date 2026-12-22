import { useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { Bot, FlaskConical, Library, MessageSquare, Pencil, Plus, Trash2 } from "lucide-react";
import { SideGroup, SideOrb, sideRow } from "@/components/shell/SideParts";
import { toast } from "sonner";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { useClinicalPilotAccess } from "@/hooks/useClinicalPilotAccess";
import { createThread, deleteThread, timelineGroup, useStudioStore, type StudioAssistant, type StudioThread } from "@/lib/studio";
import { cn } from "@/lib/utils";

/** Botão de apoio na linha: no toque fica sempre visível; com mouse, aparece ao passar ou focar. */
const rowAction = "grid h-10 w-10 md:h-9 md:w-9 shrink-0 place-items-center rounded-full opacity-80 transition-opacity md:opacity-0 md:focus-visible:opacity-100 md:group-hover:opacity-100";

/** Menu do Studio: nova conversa, assistentes do médico e conversas por data. */
export function StudioSidebarSection() {
  const { threads, assistants, userId } = useStudioStore();
  const { allowed: labAllowed } = useClinicalPilotAccess(userId);
  const navigate = useNavigate();
  const [doomed, setDoomed] = useState<StudioThread | null>(null);
  const location = useLocation();
  const labActive = location.pathname.startsWith("/studio") && new URLSearchParams(location.search).get("lab") === "1";
  const startEditing = (a?: StudioAssistant) => navigate(a ? `/studio/assistente/${a.id}` : "/studio/assistente/novo");
  const open = (a?: StudioAssistant) => navigate(`/studio/${createThread(a).id}`);

  const groups = ["Hoje", "Ontem", "Últimos 7 dias", "Anteriores"]
    .map((g) => ({ g, items: threads.filter((t) => timelineGroup(t.updatedAt) === g) }))
    .filter((x) => x.items.length);

  return (
    <>
      <div className="shrink-0 space-y-1">
        <button type="button" onClick={() => open()} className="glass-cta flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold">
          <Plus className="h-[18px] w-[18px]" aria-hidden="true" /> Nova conversa
        </button>
        <NavLink to="/prompteca" className={({ isActive }) => cn(sideRow(false), isActive && "side-current")}>
          <SideOrb icon={Library} tone="agua" /> Prompteca
        </NavLink>
        {labAllowed && (
          <NavLink to="/studio?lab=1" className={cn(sideRow(false), labActive && "side-current")} aria-current={labActive ? "page" : undefined}>
            <SideOrb icon={FlaskConical} tone="agua" /> Clinical Lab
          </NavLink>
        )}
      </div>

      <SideGroup title="Meus assistentes" action={assistants.length > 0 && (
        <button type="button" aria-label="Criar assistente" title="Criar assistente" className="side-row grid h-10 w-10 place-items-center rounded-full md:h-9 md:w-9" onClick={() => startEditing()}>
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      )}>
        {assistants.length === 0 && (
          <button type="button" className={cn(sideRow(false), "w-full")} onClick={() => startEditing()}>
            <SideOrb icon={Plus} /> Criar assistente
          </button>
        )}
        {assistants.map((a) => (
          <div key={a.id} className={cn(sideRow(false), "group pr-1")}>
            <button type="button" className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left" onClick={() => open(a)}>
              <SideOrb icon={Bot} /><span className="truncate">{a.name}</span>
            </button>
            <button type="button" aria-label={`Editar ${a.name}`} className={rowAction} onClick={() => startEditing(a)}><Pencil className="h-4 w-4" /></button>
          </div>
        ))}
      </SideGroup>

      <SideGroup title="Conversas">
        {groups.length === 0 && <p className="px-2.5 text-sm text-muted-foreground">Nenhuma conversa ainda.</p>}
        {groups.map(({ g, items }) => (
          <div key={g} className="pb-2">
            <p className="px-2.5 py-1 text-xs text-muted-foreground">{g}</p>
            {items.map((t) => (
              <div key={t.id} className="group relative">
                <NavLink to={`/studio/${t.id}`} className={({ isActive }) => cn(sideRow(false), "pl-3.5 pr-10", isActive && "side-current")}>
                  <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="truncate">{t.title}</span>
                </NavLink>
                <button type="button" aria-label={`Excluir conversa ${t.title}`} className={cn(rowAction, "absolute right-1 top-1/2 -translate-y-1/2 hover:text-destructive")}
                  onClick={() => setDoomed(t)}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        ))}
      </SideGroup>

      <ConfirmDelete open={!!doomed} onOpenChange={(o) => { if (!o) setDoomed(null); }} title="Excluir esta conversa?"
        description={<>"{doomed?.title}" sai do seu histórico em todos os aparelhos. Não dá para desfazer.</>}
        onConfirm={async () => {
          if (!doomed) return;
          const here = location.pathname.endsWith(doomed.id);
          const done = await deleteThread(doomed.id);
          if (here) navigate("/studio");
          if (done) toast.success("Conversa excluída.");
          else toast.warning("Conversa excluída neste aparelho. Termino de apagar da sua conta quando a conexão voltar.");
        }} />
    </>
  );
}
