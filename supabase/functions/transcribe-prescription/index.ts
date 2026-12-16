import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { logAIUsage } from "../_shared/ai-logger.ts";
import { estimateAudioSecondsFromBytes } from "../_shared/auth-helpers.ts";
import { accessDeniedResponse, requirePlatformAccess } from "../_shared/access-control.ts";
import { openRouterFetch, fallbackMetadata, servedModel } from "../_shared/openrouter.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function processBase64Chunks(base64String: string, chunkSize = 32768) {
  const chunks: Uint8Array[] = [];
  let position = 0;

  while (position < base64String.length) {
    const chunk = base64String.slice(position, position + chunkSize);
    const binaryChunk = atob(chunk);
    const bytes = new Uint8Array(binaryChunk.length);
    for (let i = 0; i < binaryChunk.length; i++) bytes[i] = binaryChunk.charCodeAt(i);
    chunks.push(bytes);
    position += chunkSize;
  }

  const totalLength = chunks.reduce((acc, chunk) => acc + chunk.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const { user } = await requirePlatformAccess(req);
    const userId = user.id;
    const { audio } = await req.json();

    if (!audio) throw new Error('Áudio não fornecido');

    console.log('Processando áudio de prescrição...');

    const ELEVENLABS_API_KEY = Deno.env.get('ELEVENLABS_API_KEY');
    const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
    const OPENROUTER_API_KEY = Deno.env.get('OPENROUTER_API_KEY');
    if (!ELEVENLABS_API_KEY && !OPENAI_API_KEY) throw new Error('Serviço de transcrição não configurado');
    if (!OPENROUTER_API_KEY) throw new Error('OPENROUTER_API_KEY não configurada');

    const binaryAudio = processBase64Chunks(audio);
    const audioSeconds = estimateAudioSecondsFromBytes(binaryAudio.byteLength);

    let transcribedText = '';

    // --- Primário: ElevenLabs scribe_v2 (créditos disponíveis) ---
    if (ELEVENLABS_API_KEY) {
      const sttStart = Date.now();
      try {
        const fd = new FormData();
        fd.append('file', new Blob([binaryAudio], { type: 'audio/webm' }), 'prescription.webm');
        fd.append('model_id', 'scribe_v2');
        const resp = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
          method: 'POST', headers: { 'xi-api-key': ELEVENLABS_API_KEY }, body: fd,
        });
        if (resp.ok) {
          const data = await resp.json();
          transcribedText = (data.text ?? '').trim();
          void logAIUsage({
            userId, assistant: 'prescriptus', functionName: 'transcribe-prescription',
            model: 'elevenlabs/scribe_v2', audioSeconds, latencyMs: Date.now() - sttStart, status: 'ok',
          });
        } else {
          const err = await resp.text();
          console.error('ElevenLabs STT error, fallback OpenAI:', resp.status, err.slice(0, 200));
          void logAIUsage({
            userId, assistant: 'prescriptus', functionName: 'transcribe-prescription',
            model: 'elevenlabs/scribe_v2', audioSeconds, latencyMs: Date.now() - sttStart,
            status: 'error', metadata: { error: err.slice(0, 200) },
          });
        }
      } catch (e) {
        console.error('ElevenLabs STT threw, fallback OpenAI:', e);
      }
    }

    // --- Fallback: OpenAI Whisper ---
    if (!transcribedText && OPENAI_API_KEY) {
      const formData = new FormData();
      const blob = new Blob([binaryAudio], { type: 'audio/webm' });
      formData.append('file', blob, 'prescription.webm');
      formData.append('model', 'whisper-1');
      formData.append('language', 'pt');
      formData.append('response_format', 'json');

      console.log('Transcrevendo áudio com Whisper (fallback)...');
      const sttStart = Date.now();
      const transcriptionResponse = await fetch('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${OPENAI_API_KEY}` },
        body: formData,
      });

      if (!transcriptionResponse.ok) {
        const error = await transcriptionResponse.text();
        console.error('Erro na transcrição:', error);
        void logAIUsage({
          userId, assistant: 'prescriptus', functionName: 'transcribe-prescription',
          model: 'openai/whisper-1', audioSeconds, latencyMs: Date.now() - sttStart, status: 'error',
        });
        throw new Error('Erro ao transcrever áudio.');
      }

      const transcription = await transcriptionResponse.json();
      transcribedText = transcription.text;
      void logAIUsage({
        userId, assistant: 'prescriptus', functionName: 'transcribe-prescription',
        model: 'openai/whisper-1', audioSeconds, latencyMs: Date.now() - sttStart, status: 'ok',
      });
    }

    if (!transcribedText || transcribedText.trim().length === 0) {
      throw new Error('Não foi possível transcrever o áudio. Tente gravar novamente com melhor qualidade.');
    }

    const extractionStart = Date.now();
    const extractionResponse = await openRouterFetch({
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-3-flash-preview',
        messages: [
          {
            role: 'system',
            content: `Você é um assistente médico especializado em extrair informações estruturadas de prescrições ditadas por médicos brasileiros.

INSTRUÇÕES IMPORTANTES:
- Analise cuidadosamente o texto transcrito
- Extraia APENAS informações claramente mencionadas
- Para medicamentos, separe claramente: nome, dosagem, frequência, duração
- Se algo não for mencionado, use null
- Seja preciso com dosagens e frequências
- Mantenha a formatação médica correta

Exemplos de extração:
- "Amoxicilina 500mg de 8 em 8 horas por 7 dias" → nome: "Amoxicilina", dosagem: "500mg", frequência: "8 em 8 horas", duração: "7 dias"
- "Dipirona 1 grama 4 vezes ao dia se dor" → nome: "Dipirona", dosagem: "1g", frequência: "4x ao dia", duração: "uso conforme necessário", instructions: "se dor"`
          },
          {
            role: 'user',
            content: `Extraia as informações estruturadas da seguinte prescrição médica ditada:\n\n"${transcribedText}"\n\nExtraia todos os dados mencionados incluindo: paciente (se mencionado), diagnóstico, CID (se mencionado), medicamentos completos, observações e validade.`
          }
        ],
        tools: [{
          type: 'function',
          function: {
            name: 'extract_prescription_data',
            description: 'Extrai dados estruturados de uma prescrição médica ditada em português',
            parameters: {
              type: 'object',
              properties: {
                patient_name: { type: 'string', description: 'Nome do paciente se mencionado na prescrição' },
                diagnosis: { type: 'string', description: 'Diagnóstico médico ou hipótese diagnóstica' },
                cid_code: { type: 'string', description: 'Código CID-10 se mencionado (ex: J00, I10, E11.9)' },
                medications: {
                  type: 'array',
                  description: 'Lista completa de medicamentos prescritos',
                  items: {
                    type: 'object',
                    properties: {
                      name: { type: 'string', description: 'Nome completo do medicamento' },
                      dosage: { type: 'string', description: 'Dosagem unitária' },
                      frequency: { type: 'string', description: 'Frequência de uso' },
                      duration: { type: 'string', description: 'Duração do tratamento' },
                      instructions: { type: 'string', description: 'Instruções adicionais' }
                    },
                    required: ['name', 'dosage', 'frequency', 'duration'],
                    additionalProperties: false
                  }
                },
                observations: { type: 'string', description: 'Observações gerais, recomendações ou orientações ao paciente' },
                validity_days: { type: 'number', description: 'Validade da receita em dias (padrão: 30 se não mencionado)' }
              },
              required: ['diagnosis', 'medications'],
              additionalProperties: false
            }
          }
        }],
        tool_choice: { type: 'function', function: { name: 'extract_prescription_data' } }
      }),
    });

    if (!extractionResponse.ok) {
      const error = await extractionResponse.text();
      console.error('Erro na extração IA:', error);
      void logAIUsage({
        userId, assistant: 'prescriptus', functionName: 'transcribe-prescription:extract',
        model: servedModel(extractionResponse, 'google/gemini-3-flash-preview'), latencyMs: Date.now() - extractionStart, status: 'error', metadata: fallbackMetadata(extractionResponse),
      });
      if (extractionResponse.status === 429) throw new Error('Limite de uso da IA atingido. Tente novamente em alguns instantes.');
      if (extractionResponse.status === 402) throw new Error('Créditos da IA esgotados.');
      throw new Error(`Erro ao processar com IA: ${error}`);
    }

    const extractionResult = await extractionResponse.json();
    void logAIUsage({
      userId, assistant: 'prescriptus', functionName: 'transcribe-prescription:extract',
      model: servedModel(extractionResponse, 'google/gemini-3-flash-preview'),
      inputTokens: extractionResult.usage?.prompt_tokens ?? 0,
      outputTokens: extractionResult.usage?.completion_tokens ?? 0,
      totalTokens: extractionResult.usage?.total_tokens ?? 0, costUsdOverride: extractionResult?.usage?.cost,
      latencyMs: Date.now() - extractionStart, status: 'ok', metadata: fallbackMetadata(extractionResponse),
    });

    const toolCall = extractionResult.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall?.function?.arguments) {
      throw new Error('Não foi possível extrair dados estruturados. A IA não retornou o formato esperado.');
    }

    let prescriptionData;
    try {
      prescriptionData = JSON.parse(toolCall.function.arguments);
    } catch {
      throw new Error('Erro ao processar resposta da IA');
    }

    if (!prescriptionData.diagnosis || !prescriptionData.medications || prescriptionData.medications.length === 0) {
      throw new Error('A transcrição não contém informações suficientes. Certifique-se de mencionar diagnóstico e medicamentos.');
    }

    if (!prescriptionData.validity_days) prescriptionData.validity_days = 30;

    return new Response(
      JSON.stringify({ success: true, transcription: transcribedText, data: prescriptionData }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    if (error instanceof Error && error.message === 'ACCESS_REQUIRED') {
      return accessDeniedResponse((error as Error & { access?: any }).access);
    }
    if (error instanceof Error && error.message === 'UNAUTHENTICATED') {
      return new Response(JSON.stringify({ success: false, error: 'Não autorizado' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    console.error('Erro no processamento:', error);
    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : 'Erro desconhecido ao processar áudio' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
