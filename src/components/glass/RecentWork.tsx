import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Workflow, type LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ALL_ASSISTANTS } from "@/lib/discoveryPaths";
import { relativeTime } from "@/lib/relativeTime";

type Row = { id: string; agent_type: string; name: string; updated_at: string };

const TOOLS = new Map<string, { title: string; url: string; icon: LucideIcon }>([
  ...ALL_ASSISTANTS.map((a) => [a.slug, a] as const),
  ["operador", { title: "Modo Operador", url: "/operador", icon: Workflow }] as const,
]);

/** Últimas conversas. Mostra só o nome da conversa, nunca o conteúdo: a tela pode estar num computador do hospital. */
export function RecentWork() {
  const [rows, setRows] = useState<Row[]>([]);

  useEffect(() => {
    let active = true;
    void (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      const { data } = await supabase.from("conversations").select("id, agent_type, name, updated_at")
        .eq("user_id", session.user.id).order("updated_at", { ascending: false }).limit(12);
      if (active) setRows(((data ?? []) as Row[]).filter((r) => TOOLS.has(r.agent_type)).slice(0, 4));
    })();
    return () => { active = false; };
  }, []);

  if (!rows.length) return null;
  return (
    <section aria-labelledby="continuar" className="space-y-3">
      <h2 id="continuar" className="text-xl md:text-2xl">Continue de onde parou</h2>
      <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4 md:gap-4">
        {rows.map((r) => {
          const tool = TOOLS.get(r.agent_type)!;
          return (
            <Link key={r.id} to={tool.url} state={{ openConversation: r.id }} className="glass glass-lift flex min-w-0 items-center gap-3 rounded-[1.35rem] p-3">
              <span className="glass-orb h-11 w-11 rounded-[0.85rem]"><tool.icon className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" /></span>
              <span className="min-w-0">
                <span className="block truncate font-semibold leading-tight">{r.name}</span>
                <span className="glass-muted block truncate text-sm">{tool.title}, {relativeTime(r.updated_at)}</span>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
