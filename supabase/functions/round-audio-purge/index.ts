// Apaga o áudio dos rounds que passaram do prazo (30 dias). Transcrição e cartões ficam.
// Chamada só pelo agendador do banco, com a chave de serviço.
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!key || req.headers.get("Authorization") !== `Bearer ${key}`) return json({ error: "Não autorizado" }, 401);
  const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", key, { auth: { persistSession: false } });
  const { data, error } = await admin.from("ward_round_sessions").select("id,audio_paths")
    .is("audio_purged_at", null).lt("audio_expires_at", new Date().toISOString()).limit(200);
  if (error) { console.error("[ROUND-PURGE]", error.message); return json({ error: "Falha na consulta" }, 500); }
  let done = 0, failed = 0;
  for (const s of data ?? []) {
    const paths = (s.audio_paths ?? []) as string[];
    if (paths.length) {
      const { error: rm } = await admin.storage.from("round-audio").remove(paths);
      if (rm) { failed++; console.error("[ROUND-PURGE] não apagou um round:", rm.message); continue; }
    }
    const { error: up } = await admin.from("ward_round_sessions").update({ audio_paths: [], audio_purged_at: new Date().toISOString() }).eq("id", s.id);
    if (up) failed++; else done++;
  }
  return json({ done, failed });
});
