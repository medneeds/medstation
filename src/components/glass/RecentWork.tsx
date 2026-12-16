import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { History, Workflow, type LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ALL_ASSISTANTS } from "@/lib/discoveryPaths";
import { relativeTime } from "@/lib/relativeTime";

type Row = { id: string; agent_type: string; name: string; updated_at: string };

const TOOLS = new Map<string, { title: string; url: string; icon: LucideIcon }>([
  ...ALL_ASSISTANTS.map((a) => [a.slug, a] as const),
  ["operador", { title: "Modo Operador", url: "/operador", icon: Workflow }] as const,
]);

/** A última conversa, em uma linha. Mostra só o nome, nunca o conteúdo: a tela pode estar num computador do hospital. */
export function RecentWork() {
  const [last, setLast] = useState<Row | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      const { data } = await supabase.from("conversations").select("id, agent_type, name, updated_at")
        .eq("user_id", session.user.id).order("updated_at", { ascending: false }).limit(12);
      if (active) setLast(((data ?? []) as Row[]).find((r) => TOOLS.has(r.agent_type)) ?? null);
    })();
    return () => { active = false; };
  }, []);

  const tool = last && TOOLS.get(last.agent_type);
  // A altura fica reservada: a tela não pula quando a conversa chega.
  return (
    <div className="mt-4 flex h-11 justify-center md:mt-5">
      {last && tool && (
        <Link to={tool.url} state={{ openConversation: last.id }} title={`${tool.title}, ${relativeTime(last.updated_at)}`}
          className="side-row inline-flex h-11 min-w-0 max-w-full items-center gap-2 rounded-full px-4 text-sm">
          <History className="h-4 w-4 shrink-0 opacity-80" aria-hidden="true" />
          <span className="glass-muted shrink-0">Continuar</span>
          <span className="truncate font-semibold">{last.name}</span>
        </Link>
      )}
    </div>
  );
}
