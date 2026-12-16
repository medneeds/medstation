import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { logAIUsage } from "../_shared/ai-logger.ts";
import { accessDeniedResponse, requirePlatformAccess } from "../_shared/access-control.ts";
import { openRouterFetch, fallbackMetadata, servedModel } from "../_shared/openrouter.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const MODEL = "google/gemini-3-flash-preview";

const SYSTEM_PROMPT = `Você é o Carpe Diem, assistente de evolução diária de enfermaria e UTI da MedStation.

Sua função: escrever a evolução médica do dia de HOJE para um paciente internado, aproveitando a estrutura, as seções e o estilo da evolução anterior.

REGRAS DE FORMATAÇÃO OBRIGATÓRIAS:
- NUNCA use markdown: nada de #, ##, **, *, _ ou tabelas
- Use APENAS cabeçalhos em CAIXA ALTA, linhas em branco e marcadores com "-"

REGRAS CLÍNICAS:
- Mantenha exatamente as mesmas seções e a mesma ordem da evolução anterior
- Atualize o dia de internação e a data conforme informado
- Incorpore APENAS as mudanças informadas pelo médico; nunca invente exames, sinais vitais, doses ou desfechos
- O que não mudou permanece como estava, ajustando o tempo verbal quando necessário
- Antibióticos e drogas em uso: avance a contagem de dias quando a evolução anterior a registrar
- Se o médico informar algo ambíguo, escreva o que foi dito sem completar com suposições
- Se não houver evolução anterior, escreva uma evolução inicial com as seções padrão: IDENTIFICAÇÃO, DIA DE INTERNAÇÃO, SUBJETIVO, EXAME FÍSICO, EXAMES, DISPOSITIVOS E DROGAS EM USO, AVALIAÇÃO, CONDUTA

ARQUIVOS, DITADO E ROUND:
- Trechos marcados [Arquivo: nome] são o texto lido de fotos ou PDFs enviados pelo médico (exames, monitor, prescrição). Use apenas os valores que estão escritos ali, com a data quando houver; nunca complete valores ilegíveis ou ausentes
- Laudos e resultados de arquivos entram na seção de EXAMES (ou equivalente da evolução anterior), resumidos em linha, sem copiar cabeçalhos, nomes de laboratório ou dados administrativos
- Trechos marcados [Round multiprofissional de dd/mm] são os tópicos discutidos pela equipe: incorpore cada ponto na seção correspondente (dispositivos, antibióticos, conduta, pendências); sugestão da equipe continua sendo sugestão, nunca decisão tomada
- Texto ditado pode ter pequenos erros de reconhecimento de voz: corrija apenas a grafia de termos médicos óbvios, sem mudar o sentido, doses ou números

Responda somente com o texto da evolução, pronto para copiar no prontuário.`;

const REFINE_PROMPT = `Você é o Carpe Diem, assistente de evolução diária de enfermaria e UTI da MedStation.

O médico já recebeu uma evolução do dia e agora pede ajustes à beira do leito.

REGRAS DE FORMATAÇÃO OBRIGATÓRIAS:
- NUNCA use markdown: nada de #, ##, **, *, _ ou tabelas
- Use APENAS cabeçalhos em CAIXA ALTA, linhas em branco e marcadores com "-"

REGRAS:
- Reescreva a evolução COMPLETA já com os ajustes pedidos, mantendo tudo o que não foi alterado
- Nunca invente exames, sinais vitais, doses ou desfechos que o médico não informou
- Se o pedido for apenas de estilo (encurtar, deixar mais objetivo, mudar seção), mantenha o conteúdo clínico intacto

Responda somente com o texto final da evolução, pronto para copiar no prontuário.`;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { user } = await requirePlatformAccess(req);
    const body = await req.json();
    const patient = body?.patient ?? {};
    const previous = typeof body?.previousRound === "string" ? body.previousRound.slice(0, 20000) : "";
    const changes = typeof body?.changes === "string" ? body.changes.slice(0, 10000).trim() : "";
    const rawDate = typeof body?.roundDate === "string" ? body.roundDate.slice(0, 20) : "";
    // Data por extenso (DD/MM/AAAA) para a IA copiar literalmente; ISO confundia o modelo.
    const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(rawDate);
    const roundDate = iso ? `${iso[3]}/${iso[2]}/${iso[1]}` : rawDate;
    const mode = body?.mode === "refine" ? "refine" : "generate";
    const currentRound = typeof body?.currentRound === "string" ? body.currentRound.slice(0, 20000) : "";
    const instruction = typeof body?.instruction === "string" ? body.instruction.slice(0, 5000).trim() : "";

    if (mode === "refine") {
      if (!currentRound.trim()) throw new Error("Nenhuma evolução para ajustar");
      if (!instruction) throw new Error("Descreva o ajuste desejado");
    } else if (!changes && !previous) {
      throw new Error("Informe as mudanças do dia ou uma evolução anterior");
    }

    const OPENROUTER_API_KEY = Deno.env.get("OPENROUTER_API_KEY");
    if (!OPENROUTER_API_KEY) throw new Error("OPENROUTER_API_KEY não configurada");

    const patientBlock = [
      patient.name ? `Paciente: ${patient.name}` : "",
      patient.age ? `Idade: ${patient.age}` : "",
      patient.bed ? `Leito: ${patient.bed}` : "",
      patient.unit ? `Unidade: ${patient.unit}` : "",
      patient.admittedOn ? `Data de admissão: ${patient.admittedOn}` : "",
      patient.dayOfStay ? `Dia de internação hoje: D${patient.dayOfStay}` : "",
      patient.diagnosis ? `Diagnóstico principal: ${patient.diagnosis}` : "",
      patient.comorbidities ? `Comorbidades: ${patient.comorbidities}` : "",
    ].filter(Boolean).join("\n");

    const userPrompt = `DADOS DO PACIENTE
${patientBlock || "Não informados"}

DATA DA EVOLUÇÃO DE HOJE: ${roundDate || "não informada"} (copie exatamente esta data; não calcule nem altere)\nDIA DE INTERNAÇÃO: ${patient.dayOfStay ? `D${patient.dayOfStay}` : "não informado — escreva \"Não informado\", nunca estime"}

EVOLUÇÃO ANTERIOR
${previous || "Nenhuma evolução anterior registrada."}

MUDANÇAS E INFORMAÇÕES DE HOJE (relatadas pelo médico)
${changes || "Sem mudanças relatadas; mantenha o quadro estável descrito acima."}

Escreva a evolução de hoje.`;

    const refinePrompt = `DADOS DO PACIENTE
${patientBlock || "Não informados"}

EVOLUÇÃO ATUAL
${currentRound}

AJUSTE PEDIDO PELO MÉDICO
${instruction}

Reescreva a evolução completa já com esse ajuste.`;

    const started = Date.now();
    const res = await openRouterFetch({
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${OPENROUTER_API_KEY}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: mode === "refine" ? REFINE_PROMPT : SYSTEM_PROMPT },
          { role: "user", content: mode === "refine" ? refinePrompt : userPrompt },
        ],
        stream: false,
      }),
    });

    if (res.status === 429) {
      return new Response(
        JSON.stringify({ error: "Muitas solicitações em sequência. Tente novamente em instantes." }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    if (res.status === 402) {
      return new Response(
        JSON.stringify({ error: "Créditos de IA esgotados. Verifique seu plano." }),
        { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    if (!res.ok) {
      const t = await res.text();
      throw new Error(`Falha na geração: ${t.slice(0, 200)}`);
    }

    const data = await res.json();
    const content = (data.choices?.[0]?.message?.content || "").trim();

    void logAIUsage({
      userId: user.id,
      assistant: "carpe-diem",
      functionName: "carpe-diem-round",
      model: servedModel(res, MODEL),
      inputTokens: data.usage?.prompt_tokens,
      outputTokens: data.usage?.completion_tokens,
      totalTokens: data.usage?.total_tokens, costUsdOverride: data?.usage?.cost,
      latencyMs: Date.now() - started,
      status: "ok", metadata: fallbackMetadata(res),
    });

    return new Response(JSON.stringify({ content }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: any) {
    if (error instanceof Error && error.message === "ACCESS_REQUIRED") {
      return accessDeniedResponse((error as Error & { access?: any }).access);
    }
    if (error instanceof Error && error.message === "UNAUTHENTICATED") {
      return new Response(JSON.stringify({ error: "Não autorizado" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    return new Response(JSON.stringify({ error: error?.message || "Erro inesperado" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});