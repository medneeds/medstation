// Central de prompts do painel: só leitura e só admin (o papel suporte não entra).
// O texto é montado aqui no servidor, com o mesmo código dos assistentes, e nunca vai no pacote do site.
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { answer, parsePromptsRequest } from "./api.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);

  try {
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false } },
    );

    const auth = req.headers.get("Authorization");
    if (!auth) return json({ error: "Sem autorização" }, 401);
    const { data: u, error: uErr } = await admin.auth.getUser(auth.replace("Bearer ", ""));
    if (uErr || !u.user) return json({ error: "Sessão inválida" }, 401);

    const { data: isAdmin } = await admin.rpc("has_role", { _user_id: u.user.id, _role: "admin" });
    if (!isAdmin) return json({ error: "Apenas administradores" }, 403);

    const parsed = parsePromptsRequest(await req.json().catch(() => null));
    if (!parsed) return json({ error: "Pedido inválido" }, 400);

    // Registra quem abriu a central e o que buscou (não registra cada clique).
    if (parsed.action === "list" || parsed.action === "search") {
      await admin.from("audit_log").insert({
        admin_id: u.user.id,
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
});
