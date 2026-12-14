// CORS das edge functions, sem depender do subpath "@supabase/supabase-js/cors"
// (só existe nas versões novas; no runtime self-hosted o "@2" pode cair na 2.57.2,
// que não tem esse arquivo, e a função nem inicia — device-check caiu assim em 14/12).
export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": [
    "authorization", "x-client-info", "apikey", "content-type", "x-retry-count",
    "traceparent", "tracestate", "baggage",
    "x-supabase-client-platform", "x-supabase-client-platform-version",
    "x-supabase-client-runtime", "x-supabase-client-runtime-version",
  ].join(", "),
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
};
