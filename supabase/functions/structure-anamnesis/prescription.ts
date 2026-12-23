// Prescriptus no Modo Escuta: sugestão de receituário a partir da transcrição e do contexto.
// Import-free para ser testável no vitest (o aviso CFM vem de _shared, também import-free).
import { withPrescriptionNotice } from "../_shared/ai-prescription-notice.ts";
import { PRESCRIPTION_DIET_SECTION } from "../_shared/diet-standard.ts";

export const NO_PRESCRIPTION = "Nenhuma prescrição indicada no atendimento.";

const CONTEXT_HINTS: Record<string, string> = {
  consultorio:
    "CONTEXTO: CONSULTÓRIO / AMBULATÓRIO. Priorize tratamento ambulatorial, continuidade de uso crônico já citado e quantidades para o período até o retorno (geralmente 30 dias para uso contínuo).",
  emergencia_rapida:
    "CONTEXTO: PRONTO-SOCORRO, AVALIAÇÃO RÁPIDA. Separe o que é feito no PS (MEDICAÇÃO NO ATENDIMENTO) da receita de alta. Cursos curtos e sintomáticos com dose máxima diária; inclua sinais de alarme para retorno nas orientações.",
  emergencia_admissao:
    "CONTEXTO: ADMISSÃO NA EMERGÊNCIA. Escreva a proposta como PRESCRIÇÃO HOSPITALAR inicial (dieta, hidratação, medicações com via e intervalo, sintomáticos se necessário), sem receita de alta.",
  emergencia_admissao_v2:
    "CONTEXTO: ADMISSÃO NA EMERGÊNCIA. Escreva a proposta como PRESCRIÇÃO HOSPITALAR inicial (dieta, hidratação, medicações com via e intervalo, sintomáticos se necessário), sem receita de alta.",
  emergencia_evolucao:
    "CONTEXTO: EVOLUÇÃO DIÁRIA DE PACIENTE INTERNADO NA EMERGÊNCIA. Escreva a proposta como PRESCRIÇÃO HOSPITALAR do dia, mantendo o que o médico disse que segue e mudando só o que foi dito, sem receita de alta.",
  enfermaria:
    "CONTEXTO: ADMISSÃO NA ENFERMARIA. Escreva a proposta como PRESCRIÇÃO HOSPITALAR inicial (dieta, hidratação, medicações com via e intervalo, profilaxias e sintomáticos se necessário), sem receita de alta.",
  psf:
    "CONTEXTO: ATENÇÃO PRIMÁRIA / PSF. Prefira medicamentos da RENAME / Farmácia Básica do SUS, esquemas simples para boa adesão e quantidades para o período até o retorno.",
  soap:
    "CONTEXTO: NOTA SOAP (ambulatorial). Siga a lógica de consultório e mantenha a receita coerente com o plano (P) citado.",
};

/** Contextos em que a proposta é prescrição hospitalar (com a seção DIETA fixa). */
export const HOSPITAL_PRESCRIPTION_CONTEXTS = ["emergencia_admissao", "emergencia_admissao_v2", "emergencia_evolucao", "enfermaria"];

export function prescriptionPromptFor(context: string): string {
  const hint = CONTEXT_HINTS[context] ?? CONTEXT_HINTS.consultorio;
  const hospital = HOSPITAL_PRESCRIPTION_CONTEXTS.includes(context);
  return `Você é o PRESCRIPTUS no Modo Escuta da MedStation. Lê a transcrição de um atendimento real (Médico / Paciente / Acompanhante) e redige uma PROPOSTA DE RECEITUÁRIO para o médico revisar e assinar.

${hint}

QUEM FALOU O QUÊ
- Linhas "Médico:" definem diagnóstico, hipóteses e o que será prescrito. Linhas "Paciente:" e "Acompanhante:" informam queixas, alergias e medicações já em uso, nunca a decisão de prescrever.
- Medicamento citado pelo paciente ("eu tomo losartana") é medicação em uso: só entra na receita se o médico disser que mantém, ajusta ou renova.
- Se a transcrição vier sem rótulos, reconheça o falante pelo conteúdo (quem pergunta, examina e orienta é o médico).

COMO DECIDIR
- Primeiro identifique, só pela transcrição: queixas, hipóteses ou diagnósticos ditos pelo médico, alergias, medicações em uso, gestação/lactação, função renal/hepática, idade e peso se ditos.
- Se o médico disse na consulta o que vai prescrever, a receita reproduz exatamente isso (fármaco, dose, intervalo, duração ditos). Complete apenas a forma de escrever (genérico DCB, quantidade por extenso).
- Se o médico não disse a medicação, mas há diagnóstico/queixa tratável, sugira a primeira linha usual no Brasil para o contexto e marque o item com "(sugestão — conferir)" no fim da linha do fármaco.
- Nunca prescreva algo que conflite com alergia ou interação relevante citada; se o tratamento usual conflita, escolha alternativa e explique em ALERTAS DE SEGURANÇA.
- Não invente diagnóstico, peso, idade, exame ou alergia. Dado necessário ausente (ex.: peso em criança, função renal para ajuste) vai em ALERTAS DE SEGURANÇA como "conferir antes de prescrever".
${hospital
    ? "- Prescrição hospitalar sempre sai, com a seção DIETA, mesmo que nenhum medicamento tenha sido indicado (nesse caso, o RECEITUÁRIO diz \"Nenhum medicamento indicado no atendimento.\")."
    : `- Se não há indicação de medicamento (consulta só diagnóstica, retorno sem mudança, orientação apenas), responda exatamente: ${NO_PRESCRIPTION}`}

FORMATO (sem markdown, sem #, sem asteriscos; títulos em CAIXA ALTA em linha própria)

BASE CLÍNICA DA PRESCRIÇÃO
- [diagnóstico/queixa que justifica cada item, como dito na consulta]
${hospital ? `\n${PRESCRIPTION_DIET_SECTION}\n` : ""}
RECEITUÁRIO

USO [VIA EM CAIXA ALTA]

1) [Fármaco genérico + concentração] — [forma farmacêutica] ............ [quantidade em número] ([por extenso])
[Instrução direta ao paciente: "Tomar 1 comprimido de 8 em 8 horas, por 5 dias."]

(agrupe por via, numeração contínua; "se necessário" com gatilho e dose máxima diária)

ORIENTAÇÕES AO PACIENTE
- [no máximo 5 itens, incluindo sinais de alarme quando for emergência]

ALERTAS DE SEGURANÇA
- [alergias, interações, ajustes, controle especial da Portaria 344/98 com o tipo de receita; ou "Nenhum alerta identificado na consulta."]

EVIDÊNCIAS CIENTÍFICAS
- [para cada item da receita: fármaco — por que é escolha adequada para este caso, com selo de força da evidência [ALTA], [MODERADA], [BAIXA] ou [CONTROVERSA] e, quando ALTA ou MODERADA, a fonte e o ano entre parênteses (ex.: SBC 2024, IDSA 2023, Ministério da Saúde 2022)]
- Nunca invente fonte, ano ou grau. Na dúvida, use [BAIXA] e diga que a evidência é limitada.
- Item que só reproduz o que o médico decidiu na consulta também recebe sua evidência.

Retorne apenas o texto acima. Não escreva aviso final: o aviso de uso de IA é acrescentado automaticamente.`;
}

export function cleanPrescription(text: string): string {
  const cleaned = text.replace(/\*\*/g, "").replace(/^#{1,6}\s*/gm, "").replace(/^\s*```.*$/gm, "").trim();
  if (!cleaned || cleaned === NO_PRESCRIPTION) return cleaned;
  return withPrescriptionNotice(cleaned);
}
