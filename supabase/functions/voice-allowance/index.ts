// Saldo de voz da conta: quanto já usou no Modo Escuta e no Round e quanto ainda cabe.
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { accessDeniedResponse, requirePlatformAccess } from "../_shared/access-control.ts";
import { readAllowance } from "../_shared/voice-usage.ts";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const { user, access } = await requirePlatformAccess(req);
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    return json(await readAllowance(admin, user.id, access));
  } catch (e) {
    const m = (e as Error)?.message;
    // deno-lint-ignore no-explicit-any
    if (m === "ACCESS_REQUIRED") return accessDeniedResponse((e as any).access);
    if (m === "UNAUTHENTICATED") return json({ error: "Não autorizado" }, 401);
    console.error("[voice-allowance]", m);
    return json({ error: "Não consegui conferir seu tempo de voz agora." }, 500);
  }
});
