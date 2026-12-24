import { Activity, BookOpen, Compass, FileCheck, FileText, FlaskConical, MessagesSquare, Pill, Scale, Sigma, Stethoscope, Wind } from "lucide-react";

// Mesmos assistentes, textos e grupos de src/lib/discoveryPaths.ts e src/pages/Assistentes.tsx.
export const ASSISTANTS = {
  clinicus: { title: "Clínicus", description: "Sua anamnese pronta", icon: Stethoscope },
  examinus: { title: "Examinus", description: "Resuma exames em segundos", icon: FlaskConical },
  atestus: { title: "Atestus", description: "Atestados prontos em um clique", icon: FileCheck },
  orientus: { title: "Orientus", description: "Orientações claras para o paciente", icon: Compass },
  prescriptus: { title: "Prescriptus", description: "Bula inteligente e consulta de medicamentos", icon: Pill },
  gasometrus: { title: "Gasometrus", description: "Leia gasometria na hora", icon: Wind },
  scorius: { title: "Scorius", description: "Calcule scores e risco em segundos", icon: Activity },
  numerus: { title: "Numerus", description: "Calculadoras médicas instantâneas", icon: Sigma },
  codexus: { title: "CODexus", description: "Encontre o CID-10 certo na hora", icon: FileText },
  protocolus: { title: "Protocolus", description: "Protocolos atualizados na hora", icon: BookOpen },
  mediscuss: { title: "Mediscuss", description: "Pareceres, discussões e regulação prontos", icon: MessagesSquare },
  legalis: { title: "Legalis", description: "Proteção jurídica e dúvidas éticas (CFM)", icon: Scale },
} as const;
export type Slug = keyof typeof ASSISTANTS;

export const GROUPS: { label: string; slugs: Slug[] }[] = [
  { label: "Todos", slugs: ["clinicus", "examinus", "atestus", "orientus", "prescriptus", "gasometrus", "scorius", "numerus", "codexus", "protocolus", "mediscuss", "legalis"] },
  { label: "Documentar", slugs: ["clinicus", "examinus", "atestus", "orientus"] },
  { label: "Decidir", slugs: ["prescriptus", "gasometrus", "scorius", "numerus", "codexus", "protocolus"] },
  { label: "Discutir", slugs: ["mediscuss", "legalis"] },
];

// "O que faz" e "como usar", do catálogo do Copiloto (supabase/functions/copilot-chat/catalog.ts).
export const INFO: Partial<Record<Slug, { what: string; how: string[] }>> = {
  clinicus: {
    what: "Transforma dados soltos do atendimento em anamnese, evolução, alta ou relatório prontos para o prontuário. Tem o modo Professor para estudo.",
    how: ["Escolha o contexto (consultório, enfermaria, emergência, UTI)", "Cole ou dite os dados do paciente", "Ative Anamnese ou Relatório e envie", "Revise e copie o texto final"],
  },
  examinus: {
    what: "Organiza e interpreta exames (texto, foto ou PDF), lê ECG e radiografia por imagem e, no modo consultor, sugere quais exames pedir.",
    how: ["Cole os resultados ou envie foto/PDF", "Ligue os ajustes que quiser", "Envie e copie o resumo"],
  },
  gasometrus: {
    what: "Interpretação de gasometria passo a passo, com conduta sugerida.",
    how: ["Cole os valores da gasometria", "Opcional: ative a leitura sistemática", "Leia a interpretação e a conduta"],
  },
};

// Saudações e sugestões de AgentChat.tsx e src/lib/agentIntro.ts.
export const GREETING: Partial<Record<Slug, { title: string; subtitle: string; placeholder: string; suggestions: string[] }>> = {
  clinicus: {
    title: "Às ordens, doutor(a). O caso é seu, a digitação é minha.",
    subtitle: "Pode falar livre — sintomas soltos, exame físico, áudio do plantão. Eu organizo, estruturo e devolvo a anamnese pronta para colar no prontuário.",
    placeholder: "Estruture anamneses e histórias clínicas de forma clara e organizada...",
    suggestions: ["Monte a anamnese a partir destas informações soltas", "Transforme este caso em relatório médico", "Prepare a passagem de caso para a cardiologia"],
  },
  gasometrus: {
    title: "Pode soltar a gasometria.",
    subtitle: "Em segundos: distúrbio, compensação esperada, ânion gap e a conduta à beira-leito.",
    placeholder: "Cole os valores da gasometria para análise completa...",
    suggestions: ["pH 7,21 pCO2 58 HCO3 20 BE -6 Lac 3,1", "Faça a leitura sistemática desta gasometria", "Distúrbio misto? Analise passo a passo"],
  },
  examinus: {
    title: "Laboratório e imagem na mesa. Pode mandar.",
    subtitle: "Cole resultados, envie PDF ou foto — laboratoriais ou laudos de imagem (TC, RM, USG, RX). Devolvo em segundos só o que está alterado e muda a sua conduta.",
    placeholder: "Cole os resultados dos exames ou envie foto/PDF...",
    suggestions: ["Resuma este hemograma e destaque o que está alterado", "Quais exames complementares valem a pena neste caso?", "Explique para que serve este exame e as contraindicações"],
  },
  prescriptus: {
    title: "Receituário pronto. Qual o cenário?",
    subtitle: "Descreva o paciente — eu devolvo prescrição com dose, via, ajuste renal e a evidência por trás. Sem chute.",
    placeholder: "Descreva o caso e o objetivo terapêutico...",
    suggestions: ["Prescrição para pneumonia comunitária em adulto", "Ajuste de dose na insuficiência renal", "Interações relevantes desta prescrição"],
  },
  protocolus: {
    title: "Diretrizes na ponta. Qual condição?",
    subtitle: "Trago o protocolo (AHA, ESC, WHO, SBC) com a recomendação atualizada e o nível de evidência.",
    placeholder: "Qual condição ou protocolo você quer consultar?",
    suggestions: ["Conduta atual em sepse nas primeiras 3 horas", "Protocolo de dor torácica na emergência", "Manejo de fibrilação atrial de início recente"],
  },
};

/* Casos fictícios mostrados nas conversas. */
export type Block = { h?: string; lines: { t: string; k?: string; tone?: "up" | "down" | "warn" }[] };

export const CLIN_INPUT = "masc 58a, dor no peito há 2h, em aperto, irradia p/ braço esq, sudorese. HAS, tabagista. PA 160x100, FC 98, SpO2 96%";
export const CLIN_RESPONSE: Block[] = [
  { h: "Identificação", lines: [{ t: "Masculino, 58 anos." }] },
  { h: "Queixa principal", lines: [{ t: "Dor torácica há 2 horas." }] },
  { h: "História da doença atual", lines: [{ t: "Dor torácica em aperto, iniciada há 2 horas, com irradiação para o membro superior esquerdo, associada a sudorese." }] },
  { h: "Antecedentes", lines: [{ t: "• Hipertensão arterial sistêmica" }, { t: "• Tabagismo ativo" }] },
  { h: "Exame físico", lines: [{ t: "PA 160 × 100 mmHg · FC 98 bpm · SpO₂ 96% em ar ambiente." }] },
  { h: "Hipótese diagnóstica", lines: [{ t: "• Síndrome coronariana aguda, a esclarecer" }] },
  { h: "Conduta", lines: [{ t: "• ECG em até 10 minutos e troponina seriada" }] },
];

export const GASO_INPUT = "pH 7,21 pCO2 58 HCO3 20 BE -6 Lac 3,1";
export const GASO_RESPONSE: Block[] = [
  { h: "Distúrbio", lines: [{ t: "Acidemia (pH 7,21): acidose respiratória (pCO₂ 58) com acidose metabólica associada.", k: "dist" }] },
  { h: "Compensação", lines: [{ t: "Na acidose respiratória aguda, o HCO₃ esperado é ≈ 25,8. Medido: 20.", k: "comp" }, { t: "→ Componente metabólico associado: distúrbio misto.", k: "comp" }] },
  { h: "Lactato", lines: [{ t: "3,1 mmol/L: hiperlactatemia." }] },
  { h: "Conduta", lines: [{ t: "• Avaliar a ventilação (VNI ou IOT, conforme a clínica)", k: "cond" }, { t: "• Investigar e tratar a causa da hiperlactatemia", k: "cond" }, { t: "• Calcular o ânion gap com Na e Cl", k: "cond" }] },
];

export const EXAM_INPUT = "Hb 9,8 | Leuco 16.400 (seg 82%) | Plaq 245 mil | Cr 1,0 | PCR 14 mg/dL";
export const EXAM_RESPONSE: Block[] = [
  { h: "Alterados", lines: [
    { t: "↓ Hemoglobina 9,8 g/dL: anemia leve", tone: "down", k: "alt" },
    { t: "↑ Leucócitos 16.400/mm³, com neutrofilia (82%)", tone: "up", k: "alt" },
    { t: "↑ PCR 14 mg/dL", tone: "up", k: "alt" },
  ] },
  { h: "Dentro da referência", lines: [{ t: "Plaquetas 245 mil/mm³ · Creatinina 1,0 mg/dL" }] },
  { h: "Leitura", lines: [{ t: "Padrão sugestivo de processo infeccioso ou inflamatório. Correlacionar com a clínica." }] },
];

export const PRESC_INPUT = "Prescrição para pneumonia comunitária em adulto, sem comorbidades";
export const PRESC_RESPONSE: Block[] = [
  { h: "PAC ambulatorial · baixo risco", lines: [] },
  { h: "Prescrição sugerida", lines: [{ t: "1. Amoxicilina 500 mg · 1 cápsula", k: "dose" }, { t: "    Via oral, de 8/8 h, por 7 dias", k: "via" }, { t: "    Ajuste renal: ClCr 10–30 mL/min → 500 mg de 12/12 h", k: "renal" }] },
  { h: "Alternativa (alergia a penicilina)", lines: [{ t: "Doxiciclina 100 mg, via oral, de 12/12 h, por 5 a 7 dias" }] },
  { lines: [{ t: "Sugestão do Prescriptus · revise antes de prescrever", tone: "warn" }] },
];
