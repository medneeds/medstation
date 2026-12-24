// Central de prompts do painel (admin-prompts): o que cada assistente recebe, montado pelo mesmo
// código que atende os médicos. Só leitura. Sem Deno nem rede, para o vitest conferir.
//
// Duas camadas:
// - "montado": texto exato, chamando as funções que o servidor usa (chat, Modo Escuta, Round),
//   com uma data fixa de exemplo e marcadores ⟦...⟧ onde entram dados do atendimento;
// - "no código" (source-prompts.generated.ts): todo texto longo das funções do servidor, com
//   arquivo e linha, para o que é montado dentro do próprio handler.
import { buildAgentSystemPrompt, PROMPT_SHIELD_PREAMBLE, type AgentPromptInput } from "../agent-chat/system-prompt.ts";
import { PROFESSOR_STYLES } from "../agent-chat/professor.ts";
import { OPERADOR_ACTION_IDS } from "../agent-chat/operador.ts";
import { MEDISCUSS_SPECIALTY_FOCUS } from "../agent-chat/mediscuss.ts";
import { selectAgentModel } from "../agent-chat/model-routing.ts";
import { utiReferenceDate } from "../agent-chat/uti-evolucao.ts";
import { CLINICAL_CONTEXTS, documentPromptFor, liveContextHint, type ClinicalContext } from "../structure-anamnesis/clinical-context.ts";
import { prescriptionPromptFor } from "../structure-anamnesis/prescription.ts";
import { SPEAKERS_PROMPT } from "../structure-anamnesis/speakers.ts";
import { ROUND_CARD_PROMPT } from "../round-structure/card.ts";
import { CHAT_IMAGE_RULES } from "../_shared/chat-images.ts";
import { CLINICAL_MODEL, FAST_MODEL } from "../_shared/ai-models.ts";

/** Data fixa dos exemplos (o servidor usa a data do dia). */
export const SAMPLE_INSTANT = new Date("2026-12-24T15:00:00Z");
export const SAMPLE_TODAY = SAMPLE_INSTANT.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
export const SAMPLE_UTI_DATE = utiReferenceDate(SAMPLE_INSTANT);
/** Onde entra o caso aberto pelo médico (no chat, vazio quando não há caso). */
export const CONTEXT_MARK = "⟦contexto do caso aberto, quando houver⟧";
export const QUESTION_MARK = "⟦última mensagem do médico⟧";

export type PromptGroup = "assistentes" | "escuta" | "rotina" | "chat";

export interface PromptVariant {
  id: string;
  label: string;
  /** Escolhas do pedido que dão este texto (as mesmas do corpo do pedido do chat). */
  input?: Partial<AgentPromptInput>;
}

export interface PromptEntry {
  id: string;
  group: PromptGroup;
  title: string;
  summary: string;
  files: string[];
  variants: PromptVariant[];
  /** Modelo pedido para a variação (o real pode ser o de reserva: ver Uso de IA). */
  modelFor: (variantId: string) => string;
  render: (variantId: string) => string;
}

// Rótulos iguais aos do app (src/components/AgentChat.tsx); um teste confere os valores.
export const CLINICUS_TEMPLATES: Array<[string, string]> = [
  ["consultorio", "Consultório"],
  ["psf", "PSF · Medicina de Família"],
  ["soap", "Modelo SOAP"],
  ["enfermaria", "Enfermaria / Clínica Médica"],
  ["emergencia_inicial", "Emergência · Avaliação Inicial"],
  ["emergencia_completa", "Emergência · Admissão Completa"],
  ["emergencia_admissao_v2", "Admissão Emergência 2.0"],
  ["emergencia_evolucao", "Emergência · Evolução diária (Intensivus)"],
  ["uti_admissao", "UTI · Admissão (Paciente Crítico)"],
  ["uti_evolucao", "UTI · Evolução / Plantão"],
  ["uti_evolucao_v2", "UTI · Evolução (Modelo Institucional)"],
  ["desfecho_alta", "Desfecho · Sumário de Alta"],
  ["desfecho_obito", "Desfecho · Óbito"],
];
export const REPORT_PURPOSES: Array<[string, string]> = [
  ["geral", "geral"],
  ["justificar_exame", "justificar exame"],
  ["justificar_internacao", "justificar internação"],
  ["justificar_medicacao", "justificar medicação"],
  ["convenio_pericia", "convênio ou perícia"],
  ["encaminhamento", "encaminhamento"],
];
export const HANDOFF_TARGETS: Array<[string, string]> = [
  ["auto", "sem especialidade"], ["clinica_medica", "Clínica Médica"], ["cardiologia", "Cardiologia"],
  ["neurologia", "Neurologia"], ["neurocirurgia", "Neurocirurgia"], ["cirurgia", "Cirurgia Geral"],
  ["infectologia", "Infectologia"], ["nefrologia", "Nefrologia"], ["hematologia", "Hematologia"],
  ["ortopedia", "Ortopedia"], ["uti", "UTI"], ["plantao", "plantão seguinte"],
];
export const MEDISCUSS_MODES: Array<[string, string]> = [
  ["parecer_curto", "Parecer curto"], ["parecer_completo", "Parecer completo"], ["discussao", "Discussão clínica"],
  ["internacao", "Internação"], ["uti", "UTI"], ["transferencia", "Transferência / Regulação"], ["evolucao", "Evolução p/ discussão"],
];
export const LEGALIS_MODES: Array<[string, string]> = [
  ["consulta_etica", "Consulta ética (CFM)"], ["blindagem", "Blindagem de registro"],
  ["defesa", "Defesa argumentativa"], ["documento", "Documento de proteção"],
];
export const LEGALIS_SCENARIOS: Array<[string, string]> = [
  ["emergencia", "Emergência"], ["uti", "UTI"], ["enfermaria", "Enfermaria"],
  ["consultorio", "Consultório"], ["telemedicina", "Telemedicina"], ["plantao", "Plantão / Regulação"],
];
export const LEGALIS_TOPICS: Array<[string, string]> = [
  ["responsabilidade", "Responsabilidade civil"], ["etico_profissional", "Ético-profissional (CRM)"],
  ["sigilo", "Sigilo e LGPD"], ["consentimento", "Consentimento / Recusa"], ["menor_incapaz", "Menor / Incapaz"],
  ["fim_de_vida", "Fim de vida"], ["prontuario", "Prontuário e atestados"], ["relacao_institucional", "Relação institucional"],
];
export const OPERADOR_LABELS: Record<string, string> = {
  livre: "Livre", converter: "Converter texto", soap: "SOAP", transferencia: "Transferência", resumo: "Resumo",
  anonimizar: "Anonimizar", familia: "Conversa com a família", interconsulta: "Interconsulta", exames: "Exames",
  vaga: "Pedido de vaga", alto_custo: "Alto custo", auditoria: "Auditoria", qual_assistente: "Qual assistente usar",
};
export const ESCUTA_CONTEXT_LABELS: Record<ClinicalContext, string> = {
  consultorio: "Consultório",
  emergencia_rapida: "PS · avaliação rápida",
  emergencia_admissao: "PS · admissão",
  emergencia_admissao_v2: "Admissão 2.0",
  emergencia_evolucao: "Evolução (Intensivus)",
  enfermaria: "Enfermaria",
  psf: "PSF",
  soap: "SOAP",
};

const AGENT_FILES = ["supabase/functions/agent-chat/system-prompt.ts", "supabase/functions/agent-chat/index.ts"];

interface AgentSpec {
  agentType: string;
  title: string;
  summary: string;
  files?: string[];
  variants: PromptVariant[];
}

const base: PromptVariant = { id: "padrao", label: "Conversa (padrão)" };

const AGENTS: AgentSpec[] = [
  {
    agentType: "clinicus",
    title: "Clínicus",
    summary: "Documentos clínicos: modelos de anamnese e evolução, relatórios, passagem de caso, sugestões e Professor.",
    files: ["supabase/functions/_shared/admissao-emergencia-v2.ts", "supabase/functions/_shared/intensivus-evolucao.ts", "supabase/functions/agent-chat/uti-evolucao.ts", "supabase/functions/_shared/primary-care-notes.ts", "supabase/functions/agent-chat/professor.ts", "supabase/functions/_shared/exam-lines.ts"],
    variants: [
      base,
      ...CLINICUS_TEMPLATES.map(([id, label]) => ({ id: `modelo:${id}`, label: `Modelo · ${label}`, input: { directAHEMode: true, aheTemplate: id } })),
      { id: "modelo:v1", label: "Modelo · legado v1 (prompt base em modo modelo)", input: { directAHEMode: true, aheTemplate: "v1" } },
      ...REPORT_PURPOSES.map(([id, label]) => ({ id: `relatorio:${id}`, label: `Relatório médico · ${label}`, input: { reportMode: true, reportType: "relatorio_medico", reportPurpose: id } })),
      ...HANDOFF_TARGETS.map(([id, label]) => ({ id: `passagem:${id}`, label: `Passagem de caso · ${label}`, input: { reportMode: true, reportType: "passagem_caso", reportSpecialty: id } })),
      { id: "relatorio_internacao", label: "Relatório de internação", input: { reportMode: true, reportType: "relatorio_administrativo_internacao" } },
      { id: "sugestoes", label: "Sugestões para o caso", input: { caseSuggestMode: true } },
      ...PROFESSOR_STYLES.map((s) => ({ id: `professor:${s.value}`, label: `Professor · ${s.label}`, input: { professorMode: true, professorStyle: s.value } })),
    ],
  },
  {
    agentType: "examinus",
    title: "Examinus",
    summary: "Extração e organização de exames, com as opções de formatação do app.",
    variants: [
      base,
      { id: "sugerir", label: "Sugerir exames", input: { examSuggestMode: true } },
      { id: "so_alterados", label: "Só alterados", input: { onlyAltered: true } },
      { id: "compacto", label: "Hemograma compacto", input: { compactMode: true } },
      { id: "sem_horario", label: "Sem horário", input: { includeTime: false } },
      { id: "pipe", label: "Separador \" | \"", input: { usePipeSeparator: true } },
      { id: "impressao", label: "Com impressão clínica", input: { clinicalImpression: true } },
    ],
  },
  {
    agentType: "prescriptus",
    title: "Prescriptus",
    summary: "Prescrição e farmacologia: discussão, receita, prescrição por caso e bula inteligente.",
    files: ["supabase/functions/agent-chat/receita.ts", "supabase/functions/_shared/ai-prescription-notice.ts"],
    variants: [
      base,
      { id: "receita", label: "Modo Receita", input: { receitaActive: true } },
      { id: "caso", label: "Prescrição por caso", input: { casoTerapeuticoMode: true } },
      { id: "bula", label: "Bula inteligente (B.I.)", input: { bulaInteligenteMode: true } },
    ],
  },
  {
    agentType: "mediscuss",
    title: "Mediscuss",
    summary: "Discussão clínica, pareceres e solicitações; regras de fidelidade sempre no fim.",
    files: ["supabase/functions/agent-chat/mediscuss.ts"],
    variants: [
      base,
      ...MEDISCUSS_MODES.map(([id, label]) => ({ id: `modo:${id}`, label: `Modo · ${label}`, input: { mediscussMode: id } })),
      ...Object.entries(MEDISCUSS_SPECIALTY_FOCUS).map(([id, v]) => ({ id: `esp:${id}`, label: `Especialidade · ${v.label}`, input: { mediscussSpecialty: id } })),
    ],
  },
  {
    agentType: "codexus",
    title: "Codexus",
    summary: "Codificação (CID-10, TUSS) e, no modo D.A., dias de afastamento.",
    files: ["supabase/functions/agent-chat/codexus-afastamento.ts"],
    variants: [
      base,
      { id: "cr", label: "C.R. (CID rápido)", input: { quickCIDMode: true } },
      { id: "da", label: "D.A. (dias e afastamento)", input: { afastamentoMode: true } },
    ],
  },
  {
    agentType: "legalis",
    title: "Legalis",
    summary: "Proteção jurídica e ética: modos, cenários e temas escolhidos pelo médico.",
    variants: [
      base,
      ...LEGALIS_MODES.map(([id, label]) => ({ id: `modo:${id}`, label: `Modo · ${label}`, input: { legalisMode: id } })),
      ...LEGALIS_SCENARIOS.map(([id, label]) => ({ id: `cenario:${id}`, label: `Cenário · ${label}`, input: { legalisScenario: id } })),
      ...LEGALIS_TOPICS.map(([id, label]) => ({ id: `tema:${id}`, label: `Tema · ${label}`, input: { legalisTopic: id } })),
    ],
  },
  {
    agentType: "operador",
    title: "Operador",
    summary: "Modo Operador: ações validadas sobre o texto do médico.",
    files: ["supabase/functions/agent-chat/operador.ts"],
    variants: OPERADOR_ACTION_IDS.map((id) => ({ id: `acao:${id}`, label: OPERADOR_LABELS[id] ?? id, input: { operadorAction: id } })),
  },
  {
    agentType: "gasometrus",
    title: "Gasometrus",
    summary: "Análise de gasometria.",
    variants: [base, { id: "pipe", label: "Separador \" | \"", input: { usePipeSeparator: true } }, { id: "li", label: "L.I. (leitura sistemática)", input: { directLIMode: true } }],
  },
  { agentType: "scorius", title: "Scorius", summary: "Escores e escalas clínicas.", variants: [base] },
  { agentType: "numerus", title: "Numerus", summary: "Cálculos e doses.", variants: [base] },
  { agentType: "atestus", title: "Atestus", summary: "Atestados.", variants: [base] },
  { agentType: "protocolus", title: "Protocolus", summary: "Protocolos e diretrizes.", variants: [base] },
  { agentType: "orientus", title: "Orientus", summary: "Orientações ao paciente.", variants: [base] },
];

/** Entrada do chat montada para uma variação (a mesma que index.ts passaria com essas escolhas). */
export function agentInputFor(agentType: string, variant: PromptVariant): AgentPromptInput {
  return {
    agentType,
    contextData: CONTEXT_MARK,
    messages: [{ role: "user", content: QUESTION_MARK }],
    receitaActive: false,
    today: SAMPLE_TODAY,
    utiRefDate: SAMPLE_UTI_DATE,
    ...(variant.input ?? {}),
  };
}

function variantOf(entry: { variants: PromptVariant[] }, id: string): PromptVariant {
  return entry.variants.find((v) => v.id === id) ?? entry.variants[0];
}

const agentEntries: PromptEntry[] = AGENTS.map((a) => ({
  id: `agente:${a.agentType}`,
  group: "assistentes",
  title: a.title,
  summary: a.summary,
  files: [...AGENT_FILES, ...(a.files ?? [])],
  variants: a.variants,
  modelFor: (variantId) => {
    const i = agentInputFor(a.agentType, variantOf(a, variantId));
    return selectAgentModel({ agentType: a.agentType, directAHEMode: i.directAHEMode, aheTemplate: i.aheTemplate, operadorAction: i.operadorAction, afastamentoMode: i.afastamentoMode }).model;
  },
  render: (variantId) => buildAgentSystemPrompt(agentInputFor(a.agentType, variantOf(a, variantId))),
}));

const escutaVariants: PromptVariant[] = CLINICAL_CONTEXTS.map((c) => ({ id: c, label: ESCUTA_CONTEXT_LABELS[c] }));
const asContext = (id: string) => (CLINICAL_CONTEXTS as readonly string[]).includes(id) ? id as ClinicalContext : "consultorio";
const todayLine = `\n\nDATA DE HOJE (Brasília): ${SAMPLE_TODAY}.`;
const specialtyLine = "\n\n⟦ESPECIALIDADE DO ATENDIMENTO, quando o médico escolhe uma⟧";

const otherEntries: PromptEntry[] = [
  {
    id: "chat:blindagem",
    group: "chat",
    title: "Blindagem (antes de todo prompt do chat)",
    summary: "Regras contra extração de instruções, postas antes do prompt de qualquer assistente do chat.",
    files: ["supabase/functions/agent-chat/system-prompt.ts"],
    variants: [{ id: "padrao", label: "Texto" }],
    modelFor: () => "o do assistente",
    render: () => PROMPT_SHIELD_PREAMBLE,
  },
  {
    id: "chat:imagens",
    group: "chat",
    title: "Imagens anexadas",
    summary: "Acrescentado ao prompt quando o médico manda fotos no chat ou no Studio.",
    files: ["supabase/functions/_shared/chat-images.ts"],
    variants: [{ id: "padrao", label: "Texto" }],
    modelFor: () => "o do assistente",
    render: () => CHAT_IMAGE_RULES,
  },
  {
    id: "escuta:documento",
    group: "escuta",
    title: "Documento final",
    summary: "Nota do Modo Escuta ao terminar a consulta, por contexto.",
    files: ["supabase/functions/structure-anamnesis/clinical-context.ts", "supabase/functions/structure-anamnesis/index.ts"],
    variants: escutaVariants,
    modelFor: () => CLINICAL_MODEL,
    render: (id) => documentPromptFor(asContext(id), SAMPLE_TODAY) + todayLine + specialtyLine,
  },
  {
    id: "escuta:prescricao",
    group: "escuta",
    title: "Prescrição",
    summary: "Proposta do Prescriptus gerada junto com o documento, por contexto (com a seção DIETA nos hospitalares).",
    files: ["supabase/functions/structure-anamnesis/prescription.ts", "supabase/functions/_shared/diet-standard.ts", "supabase/functions/structure-anamnesis/index.ts"],
    variants: escutaVariants,
    modelFor: () => CLINICAL_MODEL,
    render: (id) => prescriptionPromptFor(asContext(id)) + todayLine + specialtyLine,
  },
  {
    id: "escuta:ao-vivo",
    group: "escuta",
    title: "Dica de contexto dos campos ao vivo",
    summary: "Trecho por contexto que entra no prompt da estruturação ao vivo (o restante desse prompt está em \"No código\", structure-anamnesis/index.ts).",
    files: ["supabase/functions/structure-anamnesis/clinical-context.ts"],
    variants: escutaVariants,
    modelFor: () => FAST_MODEL,
    render: (id) => liveContextHint(asContext(id)) || "(sem dica para este contexto)",
  },
  {
    id: "escuta:falantes",
    group: "escuta",
    title: "Quem falou (Médico / Paciente / Acompanhante)",
    summary: "Rotula a transcrição revisada; recusada se mudar números.",
    files: ["supabase/functions/structure-anamnesis/speakers.ts"],
    variants: [{ id: "padrao", label: "Texto" }],
    modelFor: () => CLINICAL_MODEL,
    render: () => SPEAKERS_PROMPT,
  },
  {
    id: "rotina:round",
    group: "rotina",
    title: "Round · cartões por paciente",
    summary: "Organiza a gravação do round em um cartão por paciente (a mensagem com os pacientes é montada por buildCardPrompt).",
    files: ["supabase/functions/round-structure/card.ts", "supabase/functions/round-structure/index.ts"],
    variants: [{ id: "padrao", label: "Texto" }],
    modelFor: () => FAST_MODEL,
    render: () => ROUND_CARD_PROMPT,
  },
];

export const PROMPT_ENTRIES: PromptEntry[] = [...agentEntries, ...otherEntries];

export function findEntry(id: string): PromptEntry | undefined {
  return PROMPT_ENTRIES.find((e) => e.id === id);
}

export const GROUP_LABELS: Record<PromptGroup, string> = {
  assistentes: "Assistentes",
  chat: "Partes comuns do chat",
  escuta: "Modo Escuta",
  rotina: "Rotina",
};
