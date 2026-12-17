import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { RANK_WINDOW_DAYS, rankAssistants, type AssistantUse } from "@/lib/assistantRank";

const FRESH_MS = 2 * 60_000;
const LAST_KEY = "ms_mode_rank"; // só a ordem dos modos, para a tela já abrir certa
let cache: { userId: string; rank: string[]; at: number } | null = null;

const readLast = (): string[] => {
  try { const v = JSON.parse(localStorage.getItem(LAST_KEY) || "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; }
};

/**
 * Modos do mais usado ao menos usado por este médico: atendimentos do Modo Escuta, evoluções do Modo Rotineiro
 * e conversas do Modo Operador. Mesmo peso dos assistentes (uso recente vale mais). Busca só datas, nunca conteúdo.
 */
export function useModeRank(): string[] {
  const [rank, setRank] = useState<string[]>(() => cache?.rank ?? readLast());

  useEffect(() => {
    let active = true;
    void (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const userId = session?.user.id;
      if (!userId) return;
      if (cache?.userId !== userId || Date.now() - cache.at > FRESH_MS) {
        const since = new Date(Date.now() - RANK_WINDOW_DAYS * 86_400_000).toISOString();
        const [cases, rounds, talks] = await Promise.all([
          supabase.from("cases").select("updated_at").eq("user_id", userId).gte("updated_at", since).order("updated_at", { ascending: false }).limit(300),
          supabase.from("ward_rounds").select("updated_at").eq("user_id", userId).gte("updated_at", since).order("updated_at", { ascending: false }).limit(300),
          supabase.from("conversations").select("updated_at").eq("user_id", userId).eq("agent_type", "operador").gte("updated_at", since).order("updated_at", { ascending: false }).limit(300),
        ]);
        if (cases.error || rounds.error || talks.error) return; // sem rede: fica a última ordem conhecida
        const as = (agent_type: string, rows: { updated_at: string }[] | null): AssistantUse[] => (rows ?? []).map((r) => ({ agent_type, updated_at: r.updated_at }));
        cache = { userId, at: Date.now(), rank: rankAssistants([...as("consultorio", cases.data), ...as("rotina", rounds.data), ...as("operador", talks.data)]) };
        try { localStorage.setItem(LAST_KEY, JSON.stringify(cache.rank)); } catch { /* ignore */ }
      }
      if (active) setRank(cache.rank);
    })();
    return () => { active = false; };
  }, []);

  return rank;
}
