// Escolha da IA por assistente (OpenRouter chat/completions). O forte cai para o
// rápido automaticamente em falha de saldo/limite (ver _shared/openrouter.ts).
import { OPERADOR_FAST_ACTIONS, isOperadorAction } from "./operador.ts";
import { isUtiEvolucaoTemplate } from "./uti-evolucao.ts";
import { isPrimaryCareTemplate } from "../_shared/primary-care-notes.ts";

import { FAST_MODEL, STRONG_MODEL } from "../_shared/ai-models.ts";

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
  // Evoluções de UTI (plantão e institucional): fidelidade aos dados vem antes da velocidade.
  const utiEvolucao = agentType === "clinicus" && Boolean(directAHEMode) && isUtiEvolucaoTemplate(aheTemplate);
  // PSF (Medicina de Família): modelo rico em regras de fidelidade; mesma IA do Modo Escuta.
  const psf = agentType === "clinicus" && Boolean(directAHEMode) && aheTemplate === "psf";
  // Mediscuss: a IA mais forte zerou quase todos os dados inventados na auditoria de out/2026.
  // Modo Operador: ações que reescrevem documento clínico pedem a mesma fidelidade.
  const operadorDocument = agentType === "operador"
    && isOperadorAction(operadorAction)
    && !OPERADOR_FAST_ACTIONS.includes(operadorAction);
  // CODexus D.A.: CID e dias de afastamento vão para o atestado; mesma fidelidade.
  const codexusAfastamento = agentType === "codexus" && afastamentoMode === true;
  const strong = utiEvolucao || psf || agentType === "mediscuss" || operadorDocument || codexusAfastamento;
  return strong
    ? { model: STRONG_AGENT_MODEL }
    : { model: FAST_AGENT_MODEL };
}
