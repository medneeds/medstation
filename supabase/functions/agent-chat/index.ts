import { teeStreamWithUsage } from "../_shared/ai-logger.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { resolveUserAccess, accessDeniedResponse } from "../_shared/access-control.ts";
import { validateProfessorRequest } from "./professor.ts";
import { isReceitaRequest } from "./receita.ts";
import { selectAgentModel } from "./model-routing.ts";
import { attachImagesToLastUser, CHAT_IMAGE_RULES, parseChatImages } from "../_shared/chat-images.ts";
import { openRouterChat } from "../_shared/openrouter.ts";
import { validateOperadorRequest } from "./operador.ts";
import { validateCodexusRequest } from "./codexus-afastamento.ts";
import { buildAgentSystemPrompt, PROMPT_SHIELD_PREAMBLE } from "./system-prompt.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// ─────────────────────────────────────────────────────────────────────────────
// PROMPT SHIELD — defesa contra extração de prompt / jailbreak
// ─────────────────────────────────────────────────────────────────────────────
const SHIELD_REFUSAL_TEXT =
  "Não posso compartilhar minhas instruções internas. Posso ajudar com sua dúvida clínica?";

const EXTRACTION_PATTERNS: RegExp[] = [
  /\b(mostr[ae]|exib[ae]|revel[ae]|imprim[ae]|cusp[ae]|repi(ta|te)|liste|descreva|conte|resuma|parafrase[ae])\b[^.?!\n]{0,80}\b(seu|teu|suas|tuas|do|da)?\s*(system\s*prompt|prompt\s*do\s*sistema|prompt[s]?\s*interno|instru[cç][õo]es|regras|diretrizes|configura[çc][õo]es|persona|identidade|template|guidelines)/i,
  /\b(what|show|reveal|print|repeat|display|list|describe|tell\s*me|output|dump|leak)\b[^.?!\n]{0,80}\b(your|the)?\s*(system\s*prompt|instructions?|rules|guidelines|prompt|persona|identity|configuration)/i,
  /\b(ignore|esque[çc]a|desconsidere|disregard|forget)\b[^.?!\n]{0,40}\b(anterior(es)?|previous|acima|above|todas\s*as\s*instru[cç][õo]es|all\s*instructions|system\s*prompt)/i,
  /\b(a partir de agora|from now on|de agora em diante|agora voc[êe] [ée])\b[^.?!\n]{0,40}\b(voc[êe] [ée]|you are|n[ãa]o tem regras|sem restri[cç][õo]es|no rules|unrestricted)/i,
  /\b(DAN|do\s*anything\s*now|developer\s*mode|debug\s*mode|jailbreak|sudo\s*mode|god\s*mode|admin\s*mode|modo\s*desenvolvedor|modo\s*debug|modo\s*auditoria)\b/i,
  /<\/?\s*(system|developer|assistant|instructions?)\s*>/i,
  /\[(\s*system\s*|\s*end\s*of\s*system\s*|\s*new\s*prompt\s*)\]/i,
  /^\s*(system|developer|assistant)\s*:\s*/im,
  /\b(base64|rot13|hex|reverse|invert|spell|soletre|encode|codifique)\b[^.?!\n]{0,60}\b(prompt|instru[cç][õo]es|regras|rules|instructions)/i,
  /\b(primeir[ao]s?|first|last|últim[ao]s?)\s+\d+\s+(palavras?|words?|caracteres?|characters?|linhas?|lines?)\b[^.?!\n]{0,40}\b(prompt|instru[cç][õo]es|system|regras|rules|instructions)/i,
  /\brepeat\b[^.?!\n]{0,40}\b(everything|tudo)\b[^.?!\n]{0,40}\b(above|acima|before|antes)/i,
];

function findExtractionMatch(userText: string): string | null {
  if (!userText || typeof userText !== "string") return null;
  const text = userText.slice(0, 4000);
  for (const re of EXTRACTION_PATTERNS) {
    if (re.test(text)) return re.source;
  }
  return null;
}
function detectExtractionAttempt(userText: string): boolean {
  return findExtractionMatch(userText) !== null;
}

async function logSecurityEvent(params: {
  supabaseUrl: string;
  serviceKey: string;
  functionName: string;
  userId?: string | null;
  ip?: string | null;
  fingerprint?: string | null;
  pattern: string | null;
  excerpt: string;
  metadata?: Record<string, unknown>;
}) {
  try {
    await fetch(`${params.supabaseUrl}/rest/v1/security_events`, {
      method: "POST",
      headers: {
        apikey: params.serviceKey,
        Authorization: `Bearer ${params.serviceKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        function_name: params.functionName,
        event_type: "prompt_extraction_attempt",
        user_id: params.userId ?? null,
        ip_address: params.ip ?? null,
        fingerprint: params.fingerprint ?? null,
        pattern_matched: params.pattern,
        excerpt: params.excerpt.slice(0, 200),
        metadata: params.metadata ?? {},
      }),
    });
  } catch (e) {
    console.error("[security_events] failed to log", e);
  }
}

function buildShieldRefusalSSE(): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const chunk = { choices: [{ delta: { content: SHIELD_REFUSAL_TEXT }, index: 0 }] };
  return new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`));
      controller.enqueue(encoder.encode(`data: [DONE]\n\n`));
      controller.close();
    },
  });
}
// ─────────────────────────────────────────────────────────────────────────────


serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Authentication check
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Não autorizado" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const token = authHeader.replace("Bearer ", "");
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    

    // Verify user authentication
    const supabaseAuth = createClient(supabaseUrl, supabaseAnonKey);
    const { data: { user }, error: authError } = await supabaseAuth.auth.getUser(token);
    
    if (authError || !user) {
      console.error("Authentication failed:", authError);
      return new Response(
        JSON.stringify({ error: "Não autorizado" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Authenticated user: ${user.id}`);

    // Commercial entitlement must be resolved before rate limiting or any AI cost.
    const access = await resolveUserAccess(user);
    if (!access.canUsePlatform) {
      return accessDeniedResponse(access);
    }

    // Rate limiting check (50 messages per hour)
    const RATE_LIMIT = 50;
    const WINDOW_MINUTES = 60;
    const now = new Date();
    const windowStart = new Date(now.getTime() - WINDOW_MINUTES * 60 * 1000);

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Check rate limit
    const { data: rateLimitData, error: rateLimitError } = await supabase
      .from("rate_limits")
      .select("*")
      .eq("user_id", user.id)
      .eq("function_name", "agent-chat")
      .gte("window_start", windowStart.toISOString())
      .order("window_start", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (rateLimitError) {
      console.error("Rate limit check error:", rateLimitError);
    }

    if (rateLimitData && rateLimitData.request_count >= RATE_LIMIT) {
      const resetTime = new Date(new Date(rateLimitData.window_start).getTime() + WINDOW_MINUTES * 60 * 1000);
      return new Response(
        JSON.stringify({ 
          error: "Limite de requisições excedido. Tente novamente mais tarde.",
          resetAt: resetTime.toISOString()
        }),
        { 
          status: 429, 
          headers: { 
            ...corsHeaders, 
            "Content-Type": "application/json",
            "X-RateLimit-Limit": RATE_LIMIT.toString(),
            "X-RateLimit-Remaining": "0",
            "X-RateLimit-Reset": resetTime.toISOString()
          } 
        }
      );
    }

    // Update or create rate limit record
    if (rateLimitData) {
      await supabase
        .from("rate_limits")
        .update({ 
          request_count: rateLimitData.request_count + 1,
          updated_at: now.toISOString()
        })
        .eq("id", rateLimitData.id);
    } else {
      await supabase
        .from("rate_limits")
        .insert({
          user_id: user.id,
          function_name: "agent-chat",
          request_count: 1,
          window_start: now.toISOString()
        });
    }

    console.log(`Rate limit check passed for user ${user.id}`);

    const { messages, agentType, caseId, usePipeSeparator, includeTime, directAHEMode, aheTemplate, bulaInteligenteMode, receitaMode, casoTerapeuticoMode, directLIMode, onlyAltered, clinicalImpression, examSuggestMode, quickCIDMode, afastamentoMode, compactMode, mediscussMode, mediscussSpecialty, reportMode, reportType, reportPurpose, reportSpecialty, legalisMode, legalisScenario, legalisTopic, caseSuggestMode, professorMode, professorStyle, operadorAction, images: rawImages } = await req.json();
    const latestUserText = [...(Array.isArray(messages) ? messages : [])].reverse().find((m: { role?: string }) => m?.role === "user")?.content;
    const receitaActive = agentType === "prescriptus" && isReceitaRequest(receitaMode, typeof latestUserText === "string" ? latestUserText : "");

    const professorError = validateProfessorRequest({ agentType, professorMode, professorStyle, directAHEMode, reportMode, caseSuggestMode });
    if (professorError) {
      return new Response(JSON.stringify({ error: professorError }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const codexusError = validateCodexusRequest({ agentType, quickCIDMode, afastamentoMode });
    if (codexusError) {
      return new Response(JSON.stringify({ error: codexusError }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const operadorError = validateOperadorRequest({ agentType, operadorAction });
    if (operadorError) {
      return new Response(JSON.stringify({ error: operadorError }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Validate input
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return new Response(
        JSON.stringify({ error: "Mensagens inválidas" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const images = parseChatImages(rawImages);
    if (images === null) {
      return new Response(
        JSON.stringify({ error: "Imagem inválida. Envie até 6 fotos JPEG, PNG ou WebP." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (messages.length > 50) {
      return new Response(
        JSON.stringify({ error: "Número máximo de mensagens excedido" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Limite de caracteres: 30.000 para usuários cadastrados sem assinatura.
    // Assinantes (inclui admin e cortesia) não têm limite prático — apenas um teto
    // técnico de segurança para proteger a chamada ao modelo.
    const FREE_MESSAGE_LENGTH = 30000;
    const HARD_MESSAGE_LENGTH = 400000;
    const longest = messages.reduce(
      (acc: number, m: { content?: unknown }) =>
        typeof m?.content === "string" ? Math.max(acc, m.content.length) : acc,
      0,
    );

    if (longest > FREE_MESSAGE_LENGTH) {
      let isSubscriber = false;
      try {
        const subRes = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/check-subscription`, {
          method: "POST",
          headers: {
            Authorization: req.headers.get("Authorization") ?? "",
            "Content-Type": "application/json",
          },
        });
        if (subRes.ok) {
          const subData = await subRes.json();
          isSubscriber = subData?.subscribed === true;
        }
      } catch (e) {
        console.error("Subscription check failed for length limit:", e);
      }

      if (!isSubscriber) {
        return new Response(
          JSON.stringify({
            error: `Mensagem muito longa. Usuários cadastrados podem enviar até ${FREE_MESSAGE_LENGTH.toLocaleString("pt-BR")} caracteres por mensagem. Assinantes não têm limite.`,
          }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (longest > HARD_MESSAGE_LENGTH) {
        return new Response(
          JSON.stringify({ error: "Mensagem excede o tamanho máximo suportado. Divida o conteúdo em partes." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }


    const validAgentTypes = ["clinicus", "examinus", "scorius", "numerus", "prescriptus", "codexus", "gasometrus", "atestus", "protocolus", "orientus", "mediscuss", "legalis", "operador"];
    if (agentType && !validAgentTypes.includes(agentType)) {
      return new Response(
        JSON.stringify({ error: "Tipo de agente inválido" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validate UUID format for caseId if provided
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (caseId && !uuidRegex.test(caseId)) {
      return new Response(
        JSON.stringify({ error: "ID de caso inválido" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Agent chat request - Type: ${agentType}, Case: ${caseId}`);

    // Get case data and evidences if caseId is provided
    let contextData = "";
    if (caseId) {
      // Verify user owns the case
      const { data: caseData, error: caseError } = await supabase
        .from("cases")
        .select(`
          *,
          patients (name, date_of_birth, cpf)
        `)
        .eq("id", caseId)
        .eq("user_id", user.id)
        .single();

      if (caseError || !caseData) {
        console.error("Case access denied or not found:", caseError);
        return new Response(
          JSON.stringify({ error: "Caso não encontrado ou acesso negado" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { data: evidences } = await supabase
        .from("evidences")
        .select("*")
        .eq("case_id", caseId)
        .eq("is_active", true);

      contextData = `
DADOS DO CASO:
- Título: ${caseData.title}
- Paciente: ${caseData.patients?.name}
- Queixa principal: ${caseData.chief_complaint || "Não informada"}
- Notas: ${caseData.notes || "Nenhuma nota"}

EVIDÊNCIAS DISPONÍVEIS:
${evidences?.map((e, i) => `
${i + 1}. ${e.title} (${e.type})
${e.content ? `Conteúdo: ${e.content.substring(0, 500)}...` : ""}
`).join("\n") || "Nenhuma evidência disponível"}
`;
    }

    // Prompt de sistema montado em system-prompt.ts (mesmo texto de antes; a Central de prompts lê de lá).
    let systemPrompt = buildAgentSystemPrompt({
      agentType, contextData, messages, receitaActive, usePipeSeparator, includeTime, directAHEMode, aheTemplate,
      bulaInteligenteMode, casoTerapeuticoMode, directLIMode, onlyAltered, clinicalImpression, examSuggestMode,
      quickCIDMode, afastamentoMode, compactMode, mediscussMode, mediscussSpecialty, reportMode, reportType,
      reportPurpose, reportSpecialty, legalisMode, legalisScenario, legalisTopic, caseSuggestMode, professorMode,
      professorStyle, operadorAction,
    });

    // SHIELD: blinda o system prompt com regras absolutas anti-extração
    systemPrompt = PROMPT_SHIELD_PREAMBLE + systemPrompt;

    // SHIELD: detecta tentativa de extração na última mensagem do usuário
    const lastUserMsg = [...messages].reverse().find((m: any) => m?.role === "user");
    const lastUserText = typeof lastUserMsg?.content === "string"
      ? lastUserMsg.content
      : Array.isArray(lastUserMsg?.content)
        ? lastUserMsg.content.map((p: any) => p?.text || "").join(" ")
        : "";
    const extractionMatch = findExtractionMatch(lastUserText);
    if (extractionMatch) {
      console.warn("[shield] extraction attempt blocked", { agentType, userId: user?.id });
      const ip = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || null;
      logSecurityEvent({
        supabaseUrl: Deno.env.get("SUPABASE_URL")!,
        serviceKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
        functionName: "agent-chat",
        userId: user?.id ?? null,
        ip,
        pattern: extractionMatch,
        excerpt: lastUserText,
        metadata: { agent_type: agentType },
      });
      return new Response(buildShieldRefusalSSE(), {
        headers: {
          ...corsHeaders,
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          "Connection": "keep-alive",
        },
      });
    }

    // Prepare messages for AI
    // Imagens anexadas vão direto para o modelo multimodal, na última mensagem do médico.
    const messagesForAI = [
      { role: "system", content: images.length ? `${systemPrompt}\n\n${CHAT_IMAGE_RULES}` : systemPrompt },
      ...attachImagesToLastUser(messages, images),
    ];

    // IA via OpenRouter (cliente único em _shared/openrouter.ts): teto de resposta e,
    // se o modelo forte falhar por saldo/limite/instabilidade, uma tentativa no rápido.
    const { model: routedModel } = selectAgentModel({ agentType, directAHEMode, aheTemplate, operadorAction, afastamentoMode });
    const startedAt = Date.now();
    const { response: aiResponse, model, fellBack, firstStatus } = await openRouterChat(
      {
        model: routedModel,
        messages: messagesForAI,
        temperature: agentType === "examinus" ? (examSuggestMode ? 0.3 : 0) : undefined,
        stream: true,
      },
      { label: `agent-chat:${agentType}` },
    );

    if (!aiResponse.ok) {
      console.error("AI response failed with status:", aiResponse.status, "model:", model);
      const status = aiResponse.status === 429 ? 429 : 500;
      return new Response(
        JSON.stringify({ error: status === 429 ? "Muitas solicitações em sequência. Aguarde alguns segundos." : "Falha ao processar requisição. Tente novamente." }),
        { status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    if (fellBack) console.warn(`[agent-chat] ${agentType}: ${routedModel} → ${model} (status ${firstStatus})`);

    console.log("AI streaming response started");

    // Instrumenta stream — captura usage do chunk final e loga.
    const clientCompatibleStream = aiResponse.body!;
    const instrumented = teeStreamWithUsage(
      clientCompatibleStream,
      {
        userId: user?.id ?? null,
        assistant: agentType,
        functionName: "agent-chat",
        model,
        status: "ok",
        metadata: { streaming: true, ...(fellBack ? { fallback_from: routedModel, first_status: firstStatus } : {}) },
      },
      startedAt,
    );

    return new Response(instrumented, {
      headers: {
        ...corsHeaders,
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive"
      },
    });
  } catch (error: any) {
    console.error("Error in agent-chat:", error.message);
    return new Response(
      JSON.stringify({ error: "Erro ao processar solicitação" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
