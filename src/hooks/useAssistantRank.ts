import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { RANK_WINDOW_DAYS, rankAssistants } from "@/lib/assistantRank";

const FRESH_MS = 2 * 60_000;
// O menu é remontado a cada tela: guardar aqui evita nova busca e blocos trocando de lugar a cada clique.
let cache: { userId: string; rank: string[]; at: number } | null = null;

/** Assistentes mais usados pelo médico desta conta, em qualquer aparelho. Vazio enquanto não há uso. */
export function useAssistantRank(): string[] {
  const [rank, setRank] = useState<string[]>(() => cache?.rank ?? []);

  useEffect(() => {
    let active = true;
    void (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const userId = session?.user.id;
      if (!userId) { cache = null; if (active) setRank([]); return; }
      if (cache?.userId !== userId || Date.now() - cache.at > FRESH_MS) {
        const since = new Date(Date.now() - RANK_WINDOW_DAYS * 86_400_000).toISOString();
        const { data, error } = await supabase.from("conversations").select("agent_type, updated_at")
          .eq("user_id", userId).gte("updated_at", since).order("updated_at", { ascending: false }).limit(500);
        // Sem rede, mantém a última ordem conhecida desta conta.
        if (error) { if (active && cache?.userId !== userId) setRank([]); return; }
        cache = { userId, rank: rankAssistants(data ?? []), at: Date.now() };
      }
      if (active) setRank(cache.rank);
    })();
    return () => { active = false; };
  }, []);

  return rank;
}
