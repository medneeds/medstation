import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { logAIUsage } from "../_shared/ai-logger.ts";
import { accessDeniedResponse, requirePlatformAccess } from "../_shared/access-control.ts";
import { cleanPrescription, prescriptionPromptFor } from "./prescription.ts";
import { acceptLabeledTranscript, SPEAKERS_PROMPT } from "./speakers.ts";
import { cleanDocument, documentPromptFor, liveContextHint, parseClinicalContext, readResponsesText } from "./clinical-context.ts";
import { splitDataAlert } from "../_shared/admissao-emergencia-v2.ts";
import { CLINICAL_MODEL, fallbackMetadata, openRouterChat, servedModel } from '../_shared/openrouter.ts';
import { openRouterFetch } from "../_shared/openrouter.ts";

const DOCUMENT_MODEL = CLINICAL_MODEL;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { user } = await requirePlatformAccess(req);
    const { transcription, mode, specialty, context, liveHint } = await req.json();
    const clinicalContext = parseClinicalContext(context);

    const specialtyRaw = typeof specialty === 'string' ? specialty.slice(0, 60).trim() : '';
    const isAutoSpecialty = !specialtyRaw || specialtyRaw === 'auto';
    const specialtyBlock = isAutoSpecialty
      ? `\n\nESPECIALIDADE: modo automático. Identifique pela transcrição a especialidade médica mais provável do atendimento e ajuste a terminologia, a revisão de sistemas e o exame físico a essa especialidade. Não force achados: se o caso for inespecífico, trate como clínica médica geral.`
      : `\n\nESPECIALIDADE: ${specialtyRaw}. Estruture o registro com a terminologia, os itens de revisão de sistemas e os pontos de exame físico relevantes para esta especialidade, sem inventar dados não mencionados.`;

    if (!transcription) {
      throw new Error('Transcrição não fornecida');
    }

    const OPENROUTER_API_KEY = Deno.env.get('OPENROUTER_API_KEY');
    if (!OPENROUTER_API_KEY) {
      throw new Error('OPENROUTER_API_KEY não configurada');
    }

    if (typeof transcription === 'string' && transcription.length > 200_000) {
      return new Response(JSON.stringify({ error: 'Consulta longa demais para estruturar de uma vez.' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (mode === 'document') {
      const today = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
      const system = documentPromptFor(clinicalContext, today)
        + `\n\nDATA DE HOJE (Brasília): ${today}.`
        + (isAutoSpecialty ? '' : `\n\nESPECIALIDADE DO ATENDIMENTO: ${specialtyRaw}.`);
      const started = Date.now();
      const { response: dres, model: dmodel } = await openRouterChat({
          model: DOCUMENT_MODEL,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: `Transcrição da consulta (Médico / Paciente / Acompanhante):\n\n${transcription}` },
          ],
        }, { label: "structure-anamnesis:document" });
      if (!dres.ok) {
        console.error('Document error:', dres.status, await dres.text());
        void logAIUsage({ userId: user.id, assistant: 'consultorio', functionName: 'structure-anamnesis:document', model: servedModel(dres, DOCUMENT_MODEL), latencyMs: Date.now() - started, status: 'error', metadata: fallbackMetadata(dres) });
        const status = dres.status === 429 || dres.status === 402 ? dres.status : 500;
        const msg = status === 429 ? 'Limite de requisições excedido. Tente novamente em alguns segundos.' : status === 402 ? 'Créditos de IA esgotados.' : 'Não foi possível montar o documento agora.';
        return new Response(JSON.stringify({ error: msg }), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      const ddata = await dres.json();
      void logAIUsage({
        userId: user.id, assistant: 'consultorio', functionName: 'structure-anamnesis:document', model: servedModel(dres, dmodel),
        inputTokens: ddata.usage?.prompt_tokens, outputTokens: ddata.usage?.completion_tokens, totalTokens: ddata.usage?.total_tokens, costUsdOverride: ddata?.usage?.cost,
        latencyMs: Date.now() - started, status: 'ok', metadata: fallbackMetadata(dres),
      });
      // Admissão Emergência 2.0: o alerta de dados pobres volta separado, para virar uma segunda mensagem.
      const { document: rawDoc, alert } = splitDataAlert(ddata.choices?.[0]?.message?.content ?? '');
      const document = cleanDocument(rawDoc);
      return new Response(JSON.stringify({ document, context: clinicalContext, ...(alert ? { alert: cleanDocument(alert) } : {}) }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    if (mode === 'speakers') {
      const original = String(transcription);
      // consultas muito longas: mantém o texto sem rótulos (a resposta não caberia inteira)
      if (original.length > 40_000) {
        return new Response(JSON.stringify({ labeled: null }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      const hint = typeof liveHint === 'string' && liveHint.trim() ? liveHint.slice(0, 40_000) : '';
      const started = Date.now();
      const lres = await openRouterFetch({
        method: 'POST',
        headers: { 'Authorization': `Bearer ${OPENROUTER_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'google/gemini-3-flash-preview',
          messages: [
            { role: 'system', content: SPEAKERS_PROMPT },
            { role: 'user', content: (hint ? `REFERÊNCIA AO VIVO (rótulos podem ter erros, texto menos preciso):\n${hint}\n\n` : '') + `TRANSCRIÇÃO REVISADA PARA ROTULAR:\n${original}` },
          ],
        }),
      });
      if (!lres.ok) {
        console.error('Speakers error:', lres.status, await lres.text());
        void logAIUsage({ userId: user.id, assistant: 'consultorio', functionName: 'structure-anamnesis:speakers', model: servedModel(lres, 'google/gemini-3-flash-preview'), latencyMs: Date.now() - started, status: 'error', metadata: fallbackMetadata(lres) });
        return new Response(JSON.stringify({ labeled: null }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      const ldata = await lres.json();
      void logAIUsage({
        userId: user.id, assistant: 'consultorio', functionName: 'structure-anamnesis:speakers', model: servedModel(lres, 'google/gemini-3-flash-preview'),
        inputTokens: ldata.usage?.prompt_tokens, outputTokens: ldata.usage?.completion_tokens, totalTokens: ldata.usage?.total_tokens, costUsdOverride: ldata?.usage?.cost,
        latencyMs: Date.now() - started, status: 'ok', metadata: fallbackMetadata(lres),
      });
      const labeled = acceptLabeledTranscript(original, ldata.choices?.[0]?.message?.content || '');
      return new Response(JSON.stringify({ labeled }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    if (mode === 'prescription') {
      const today = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
      const system = prescriptionPromptFor(clinicalContext) + `\n\nDATA DE HOJE (Brasília): ${today}.`
        + (isAutoSpecialty ? '' : `\n\nESPECIALIDADE DO ATENDIMENTO: ${specialtyRaw}.`);
      const started = Date.now();
      const { response: pres, model: pmodel } = await openRouterChat({
          model: DOCUMENT_MODEL,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: `Transcrição da consulta (Médico / Paciente / Acompanhante):\n\n${transcription}` },
          ],
        }, { label: "structure-anamnesis:prescription" });
      if (!pres.ok) {
        console.error('Prescription error:', pres.status, await pres.text());
        void logAIUsage({ userId: user.id, assistant: 'prescriptus', functionName: 'structure-anamnesis:prescription', model: servedModel(pres, DOCUMENT_MODEL), latencyMs: Date.now() - started, status: 'error', metadata: fallbackMetadata(pres) });
        const status = pres.status === 429 || pres.status === 402 ? pres.status : 500;
        const msg = status === 429 ? 'Limite de requisições excedido. Tente novamente em alguns segundos.' : status === 402 ? 'Créditos de IA esgotados.' : 'Não foi possível sugerir a prescrição agora.';
        return new Response(JSON.stringify({ error: msg }), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      const pdata = await pres.json();
      void logAIUsage({
        userId: user.id, assistant: 'prescriptus', functionName: 'structure-anamnesis:prescription', model: servedModel(pres, pmodel),
        inputTokens: pdata.usage?.prompt_tokens, outputTokens: pdata.usage?.completion_tokens, totalTokens: pdata.usage?.total_tokens, costUsdOverride: pdata?.usage?.cost,
        latencyMs: Date.now() - started, status: 'ok', metadata: fallbackMetadata(pres),
      });
      const prescription = cleanPrescription(pdata.choices?.[0]?.message?.content ?? '');
      return new Response(JSON.stringify({ prescription, context: clinicalContext }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    if (mode === 'summary') {
      const summaryPrompt = `Você é um médico experiente resumindo uma consulta para o prontuário.

REGRAS DE FORMATAÇÃO OBRIGATÓRIAS:
- NUNCA use markdown: nada de #, ##, **, *, _ ou tabelas
- Use APENAS cabeçalhos em CAIXA ALTA, linhas em branco e marcadores com "-"

REGRAS CLÍNICAS:
- Use somente o que foi dito na consulta; não invente nem infira dados
- Preserve negativas relevantes (nega alergias, nega HAS)
- Linguagem técnica de prontuário, objetiva

ESTRUTURA DO RESUMO:

SÍNTESE DO CASO
- 2 a 4 linhas com o quadro central

PONTOS-CHAVE
- marcadores com os achados mais relevantes

PENDÊNCIAS E ALERTAS
- o que ficou em aberto, sinais de alarme, informações faltantes

PRÓXIMOS PASSOS
- conduta e seguimento mencionados; se não houver, escreva "Não registrado na consulta"`;

      const sres = await openRouterFetch({
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'google/gemini-3-flash-preview',
          messages: [
            { role: 'system', content: summaryPrompt + (typeof specialty === 'string' && specialty && specialty !== 'auto' ? `\n\nESPECIALIDADE DO ATENDIMENTO: ${specialty.slice(0, 60)}` : '') },
            { role: 'user', content: `Transcrição da consulta:\n\n${transcription}` },
          ],
        }),
      });

      if (!sres.ok) {
        const errText = await sres.text();
        console.error('AI summary error:', errText);
        if (sres.status === 429) {
          return new Response(
            JSON.stringify({ error: 'Limite de requisições excedido. Tente novamente em alguns segundos.' }),
            { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        if (sres.status === 402) {
          return new Response(
            JSON.stringify({ error: 'Créditos de IA esgotados.' }),
            { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        throw new Error(`Erro no resumo: ${sres.status}`);
      }

      const sdata = await sres.json();
      void logAIUsage({
        userId: user.id,
        assistant: 'consultorio',
        functionName: 'structure-anamnesis:summary',
        model: servedModel(sres, 'google/gemini-3-flash-preview'),
        inputTokens: sdata.usage?.prompt_tokens,
        outputTokens: sdata.usage?.completion_tokens,
        totalTokens: sdata.usage?.total_tokens, costUsdOverride: sdata?.usage?.cost,
        status: 'ok', metadata: fallbackMetadata(sres),
      });

      const summary = (sdata.choices?.[0]?.message?.content || '').trim();
      return new Response(
        JSON.stringify({ summary }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const systemPrompt = `Você é um assistente médico especializado em estruturação de anamneses.

Analise a transcrição da consulta médica e organize em seções clínicas padronizadas.

REGRAS IMPORTANTES:
1. Extraia APENAS informações explicitamente mencionadas - NÃO infira dados
2. Mantenha a linguagem técnica apropriada para prontuário médico
3. Se uma seção não tiver dados mencionados, deixe em branco (string vazia)
4. Preserve dados negativos importantes (ex: "nega HAS", "nega alergias")
5. Para medicamentos, inclua dose e posologia se mencionadas
6. Use termos médicos adequados (ex: "epigastralgia" ao invés de "dor na barriga")
7. Seja conciso mas completo

SEÇÕES PARA ESTRUTURAR:
- chiefComplaint: Queixa principal (sintoma principal e duração)
- historyPresentIllness: História da doença atual (caracterização do quadro)
- pastMedicalHistory: História patológica pregressa (doenças, cirurgias, internações)
- familyHistory: História familiar
- medications: Medicamentos em uso
- allergies: Alergias conhecidas
- socialHistory: Hábitos de vida (tabagismo, etilismo, atividade física)
- reviewOfSystems: Revisão de sistemas
- physicalExam: Exame físico (se mencionado)
- diagnosticHypotheses: Hipóteses diagnósticas (se mencionadas)
- plan: Conduta proposta (se mencionada)
- detectedSpecialty: Especialidade médica do atendimento (nome curto em português)${specialtyBlock}${liveContextHint(clinicalContext)}`;

    const response = await openRouterFetch({
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-3-flash-preview',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Transcrição da consulta:\n\n${transcription}` }
        ],
        tools: [
          {
            type: 'function',
            function: {
              name: 'structure_anamnesis',
              description: 'Estrutura a anamnese em seções clínicas padronizadas',
              parameters: {
                type: 'object',
                properties: {
                  chiefComplaint: { type: 'string', description: 'Queixa principal com duração' },
                  historyPresentIllness: { type: 'string', description: 'História da doença atual detalhada' },
                  pastMedicalHistory: { type: 'string', description: 'Antecedentes patológicos' },
                  familyHistory: { type: 'string', description: 'História familiar' },
                  medications: { type: 'string', description: 'Medicamentos em uso com doses' },
                  allergies: { type: 'string', description: 'Alergias conhecidas' },
                  socialHistory: { type: 'string', description: 'Hábitos de vida' },
                  reviewOfSystems: { type: 'string', description: 'Revisão de sistemas' },
                  physicalExam: { type: 'string', description: 'Achados do exame físico' },
                  diagnosticHypotheses: { type: 'string', description: 'Hipóteses diagnósticas' },
                  plan: { type: 'string', description: 'Conduta proposta' },
                  detectedSpecialty: { type: 'string', description: 'Especialidade médica identificada ou informada (nome curto em português)' },
                },
                required: ['chiefComplaint'],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: 'function', function: { name: 'structure_anamnesis' } },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI error:', errorText);
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Limite de requisições excedido. Tente novamente em alguns segundos.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: 'Créditos de IA esgotados.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      throw new Error(`Erro na estruturação: ${response.status}`);
    }

    const data = await response.json();
    void logAIUsage({
      userId: user.id,
      assistant: "consultorio",
      functionName: "structure-anamnesis",
      model: servedModel(response, "google/gemini-3-flash-preview"),
      inputTokens: data.usage?.prompt_tokens,
      outputTokens: data.usage?.completion_tokens,
      totalTokens: data.usage?.total_tokens, costUsdOverride: data?.usage?.cost,
      status: "ok", metadata: fallbackMetadata(response),
    });

    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) throw new Error('Resposta inválida da IA');

    const structure = JSON.parse(toolCall.function.arguments);
    return new Response(
      JSON.stringify({ structure }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'ACCESS_REQUIRED') {
      return accessDeniedResponse((error as Error & { access?: any }).access);
    }
    if (error instanceof Error && error.message === 'UNAUTHENTICATED') {
      return new Response(JSON.stringify({ error: 'Não autorizado' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    console.error('Error in structure-anamnesis:', error);
    const errorMessage = error instanceof Error ? error.message : 'Erro desconhecido';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
