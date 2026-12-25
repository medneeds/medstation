import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { isClinicalPilotStatus, type ClinicalPilotStatus } from "@/lib/clinicalPilotAccess";

/** Só visibilidade: a studio-chat confere de novo login, piloto e liberação a cada chamada.
 * Uma consulta compartilhada entre a tela, o menu e o laboratório; nunca reaproveitada entre contas. */
export function useClinicalPilotAccess(userId: string | null) {
  const query = useQuery({
    queryKey: ["studio-clinical-lab", "access", userId],
    enabled: !!userId,
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    queryFn: async (): Promise<ClinicalPilotStatus | null> => {
      const { data: before } = await supabase.auth.getSession();
      if (!userId || before.session?.user.id !== userId) return null;
      try {
        const { data, error } = await supabase.functions.invoke("studio-chat", { body: { pilot: "status" } });
        const { data: after } = await supabase.auth.getSession();
        return !error && after.session?.user.id === userId && isClinicalPilotStatus(data) ? data : null;
      } catch { return null; }
    },
  });
  const status = !!userId && query.isSuccess && !query.isFetching ? query.data ?? null : null;
  return { checking: !userId || query.isFetching, allowed: !!status, status };
}
