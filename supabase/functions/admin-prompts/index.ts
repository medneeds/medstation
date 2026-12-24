// Central de prompts do painel: só leitura e só admin (o papel suporte não entra).
// O texto é montado aqui no servidor, com o mesmo código dos assistentes, e nunca vai no pacote do site.
// A regra de acesso fica em handler.ts (testada com admin, suporte, usuário comum e falhas).
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { makePromptsHandler } from "./handler.ts";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);

serve(makePromptsHandler({
  async getUserId(token) {
    const { data, error } = await admin.auth.getUser(token);
    return error || !data.user ? null : data.user.id;
  },
  async isAdmin(userId) {
    const { data, error } = await admin.rpc("has_role", { _user_id: userId, _role: "admin" });
    return !error && data === true;
  },
  async audit(row) {
    const { error } = await admin.from("audit_log").insert(row);
    if (error) console.error("[admin-prompts] audit_log", error.message);
  },
}));
