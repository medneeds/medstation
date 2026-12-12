// Admin: gera, lista e revoga links individuais da Black reaberta.
// Cada ação fica no audit_log. Regras em ../_shared/offer-pass.ts.
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import {
  clampOfferHours,
  generateOfferPassToken,
  normalizeOfferEmail,
  offerPassExpiry,
  offerPassStatus,
  type OfferPassRow,
} from "../_shared/offer-pass.ts";
import { BLACK_REOPEN_PLAN_SLUG } from "../_shared/one-time-purchase.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", {
      auth: { persistSession: false },
    });
    const jwt = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    const { data: userData } = jwt ? await admin.auth.getUser(jwt) : { data: { user: null } };
    const caller = userData.user;
    if (!caller) return json({ error: "Não autenticado" }, 401);
    const { data: isAdmin } = await admin.rpc("has_role", { _user_id: caller.id, _role: "admin" });
    if (!isAdmin) return json({ error: "Forbidden: admin only" }, 403);

    const body = await req.json().catch(() => ({}));
    const action = body.action ?? "list";

    if (action === "create") {
      const email = normalizeOfferEmail(body.email);
      if (!email) return json({ error: "Informe um e-mail válido." }, 400);
      const hours = clampOfferHours(body.hours);
      const note = typeof body.note === "string" ? body.note.trim().slice(0, 200) || null : null;
      const row = {
        token: generateOfferPassToken(),
        offer: BLACK_REOPEN_PLAN_SLUG,
        email,
        note,
        expires_at: offerPassExpiry(Date.now(), hours),
        created_by: caller.id,
      };
      const { data, error } = await admin.from("offer_passes").insert(row).select("id, token, email, expires_at").single();
      if (error) throw error;
      await admin.from("audit_log").insert({
        admin_id: caller.id,
        action: "offer_pass_created",
        metadata: { pass_id: data.id, email, hours, offer: BLACK_REOPEN_PLAN_SLUG },
      });
      return json({ success: true, pass: data });
    }

    if (action === "revoke") {
      if (typeof body.id !== "string") return json({ error: "id obrigatório" }, 400);
      const { error } = await admin.from("offer_passes")
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", body.id).is("revoked_at", null);
      if (error) throw error;
      await admin.from("audit_log").insert({ admin_id: caller.id, action: "offer_pass_revoked", metadata: { pass_id: body.id } });
      return json({ success: true });
    }

    // list: últimos links com status e se o e-mail já comprou a reabertura.
    const { data: passes, error } = await admin.from("offer_passes")
      .select("id, token, email, note, expires_at, created_at, first_opened_at, last_checkout_at, revoked_at, used_at")
      .order("created_at", { ascending: false }).limit(100);
    if (error) throw error;
    const emails = [...new Set((passes ?? []).map((p) => p.email))];
    const { data: paid } = emails.length
      ? await admin.from("stripe_one_time_purchases").select("email").eq("plan", BLACK_REOPEN_PLAN_SLUG)
        .eq("status", "paid").in("email", emails)
      : { data: [] };
    const buyers = new Set((paid ?? []).map((p: { email: string | null }) => (p.email ?? "").toLowerCase()));
    const now = Date.now();
    return json({
      passes: (passes ?? []).map((p) => ({
        ...p,
        status: buyers.has(p.email) ? "purchased" : offerPassStatus(p as OfferPassRow, now),
      })),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[ADMIN-OFFER-PASS]", message);
    return json({ error: message }, 500);
  }
});
