// Regra de acesso da Central de prompts, sem dependência do Deno: index.ts injeta o Supabase real e
// os testes injetam dublês. Só o papel admin passa; qualquer falha ao conferir o papel nega o acesso.
import { answer, parsePromptsRequest } from "./api.ts";

export interface PromptsDeps {
  /** Usuário do token, ou null se o token for inválido. */
  getUserId(token: string): Promise<string | null>;
  /** true só quando o banco confirma o papel admin. */
  isAdmin(userId: string): Promise<boolean>;
  audit(row: { admin_id: string; action: string; target_user_id: null; metadata: Record<string, unknown> }): Promise<void>;
}

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

export function makePromptsHandler(deps: PromptsDeps) {
  return async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
    if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);
    try {
      const auth = req.headers.get("Authorization") ?? "";
      const token = auth.replace(/^Bearer\s+/i, "").trim();
      if (!token) return json({ error: "Sem autorização" }, 401);
      const userId = await deps.getUserId(token).catch(() => null);
      if (!userId) return json({ error: "Sessão inválida" }, 401);
      const admin = await deps.isAdmin(userId).catch(() => false);
      if (admin !== true) return json({ error: "Apenas administradores" }, 403);

      const parsed = parsePromptsRequest(await req.json().catch(() => null));
      if (!parsed) return json({ error: "Pedido inválido" }, 400);

      // Registra quem abriu a central e o que buscou (não registra cada clique).
      if (parsed.action === "list" || parsed.action === "search") {
        await deps.audit({
          admin_id: userId,
          action: parsed.action === "list" ? "prompts_view" : "prompts_search",
          target_user_id: null,
          metadata: parsed.action === "search" ? { q: parsed.q } : {},
        });
      }
      const body = answer(parsed);
      return body === null ? json({ error: "Item não encontrado" }, 404) : json(body);
    } catch (e) {
      console.error("[admin-prompts]", e);
      return json({ error: "Erro ao montar a central de prompts" }, 500);
    }
  };
}
