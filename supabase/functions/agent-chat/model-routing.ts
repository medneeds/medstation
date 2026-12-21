// Escolha da IA por assistente (OpenRouter chat/completions). O forte e o clínico cobrem um ao
// outro e só depois caem para o rápido, automaticamente em falha de saldo/limite (ver _shared/openrouter.ts).
import { OPERADOR_FAST_ACTIONS, isOperadorAction } from "./operador.ts";
import { isUtiEvolucaoTemplate } from "./uti-evolucao.ts";
import { isPrimaryCareTemplate } from "../_shared/primary-care-notes.ts";

import { CLINICAL_MODEL, FAST_MODEL, STRONG_MODEL } from "../_shared/ai-models.ts";

export const FAST_AGENT_MODEL = FAST_MODEL;
export const STRONG_AGENT_MODEL = STRONG_MODEL;

export interface AgentModelRequest {
  agentType: string;
  directAHEMode?: boolean;
  aheTemplate?: string;
  operadorAction?: string;
  afastamentoMode?: boolean;
}

export function selectAgentModel({ agentType, directAHEMode, aheTemplate, operadorAction, afastamentoMode }: AgentModelRequest): {
  model: string;
} {
  // Mediscuss: na comparação de dez/2026 a IA clínica foi tão fiel quanto a forte, por cerca de 1/6 do custo.
  if (agentType === "mediscuss") return { model: CLINICAL_MODEL };
  // Admissão Emergência 2.0 e Enfermaria (mesmo modelo desde 22/12/2026): texto clínico com plano baseado em evidência (mesma IA do Mediscuss e do Modo Escuta).
  if (agentType === "clinicus" && (aheTemplate === "emergencia_admissao_v2" || aheTemplate === "enfermaria")) return { model: CLINICAL_MODEL };
  // Evoluções de UTI (plantão e institucional): fidelidade aos dados vem antes da velocidade.
  const utiEvolucao = agentType === "clinicus" && Boolean(directAHEMode)
    && (isUtiEvolucaoTemplate(aheTemplate) || aheTemplate === "emergencia_evolucao"); // + Intensivus (evolução na emergência)
  // PSF (Medicina de Família): modelo rico em regras de fidelidade.
  const psf = agentType === "clinicus" && Boolean(directAHEMode) && aheTemplate === "psf";
  // Modo Operador: ações que reescrevem documento clínico pedem a mesma fidelidade.
  const operadorDocument = agentType === "operador"
    && isOperadorAction(operadorAction)
    && !OPERADOR_FAST_ACTIONS.includes(operadorAction);
  // CODexus D.A.: CID e dias de afastamento vão para o atestado; mesma fidelidade.
  const codexusAfastamento = agentType === "codexus" && afastamentoMode === true;
  const strong = utiEvolucao || psf || operadorDocument || codexusAfastamento;
  return strong
    ? { model: STRONG_AGENT_MODEL }
    : { model: FAST_AGENT_MODEL };
}
