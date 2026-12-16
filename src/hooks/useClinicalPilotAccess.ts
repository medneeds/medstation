import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { isClinicalPilotStatus } from "@/lib/clinicalPilotAccess";

/** Client visibility only; the Edge Function independently verifies JWT, allowlist and catalog.
 * Share one read-only status request across Studio and both sidebar variants; never cache across accounts. */
export function useClinicalPilotAccess(userId: string | null, enabled: boolean) {
  const query = useQuery({
    queryKey: ["studio-clinical-lab", "access", userId],
    enabled: enabled && !!userId,
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      if (!userId) return false;
      const { data: before, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || before.session?.user.id !== userId) return false;
      try {
        const { data, error } = await supabase.functions.invoke("studio-clinical-lab", { body: { pilot: "status" } });
        const { data: after, error: recheckError } = await supabase.auth.getSession();
        return !error && !recheckError && after.session?.user.id === userId && isClinicalPilotStatus(data);
      } catch { return false; }
    },
  });
  return {
    checking: enabled && (!userId || query.isFetching),
    allowed: enabled && !!userId && query.isSuccess && !query.isFetching && query.data === true,
  };
}
