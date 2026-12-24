// Caso fictício do Modo Rotineiro (src/pages/Rotina.tsx, RoundSheet, RoundRecorderSheet, RotinaArquivo).
// Formato da evolução: o mesmo que o Carpe Diem gera (supabase/functions/carpe-diem-round):
// cabeçalhos em CAIXA ALTA e marcadores com "-".

export type RoundStatus = "pendente" | "rascunho" | "evoluido";
export type Bed = { label: string; name?: string; dx?: string; day?: number; status?: RoundStatus; round?: boolean };

export const UNIT = { name: "UTI 2", kind: "UTI" };

export const BEDS: Bed[] = [
  { label: "1", name: "Maria Aparecida S.", dx: "Choque séptico de foco pulmonar", day: 6, status: "pendente" },
  { label: "2", name: "José Ricardo L.", dx: "IAM sem supra, pós-angioplastia", day: 3, status: "evoluido" },
  { label: "3", name: "Antônia Ferreira", dx: "Cetoacidose diabética", day: 2, status: "rascunho" },
  { label: "4" },
  { label: "5", name: "Carlos Eduardo M.", dx: "Pancreatite aguda grave", day: 4, status: "pendente" },
  { label: "6", name: "Luiza Prado", dx: "AVC isquêmico, pós-trombólise", day: 5, status: "pendente" },
  { label: "7", name: "Pedro Henrique A.", dx: "Politrauma, pós-operatório de laparotomia", day: 8, status: "evoluido" },
  { label: "8" },
];

/** Ditado do médico no Carpe Diem, em três trechos, com o segundo da narração em que cada um entra. */
export const CHANGES: { text: string; from: number; to: number }[] = [
  { text: "Febre 38,5 à noite, ", from: 20.0, to: 21.0 },
  { text: "D5 de meropenem, ", from: 21.1, to: 22.6 },
  { text: "desmame de noradrenalina.", from: 22.8, to: 24.0 },
];

/** Evolução: cada linha com a versão de ontem (old) e a de hoje (now). Linha sem old não mudou. */
export type EvoLine = { now: string; old?: string; head?: boolean };
export const EVOLUTION: EvoLine[] = [
  { now: "IDENTIFICAÇÃO", head: true },
  { now: "Maria Aparecida S., 67 anos. Leito 1, UTI 2." },
  { now: "" },
  { now: "DIA DE INTERNAÇÃO", head: true },
  { now: "D6 (admissão em 19/12)", old: "D5 (admissão em 19/12)" },
  { now: "" },
  { now: "SUBJETIVO", head: true },
  { now: "- Febre de 38,5 °C durante a noite.", old: "- Sem intercorrências nas últimas 24 h." },
  { now: "" },
  { now: "DISPOSITIVOS E DROGAS EM USO", head: true },
  { now: "- Meropenem D5.", old: "- Meropenem D4." },
  { now: "- Noradrenalina em desmame.", old: "- Noradrenalina 0,2 mcg/kg/min." },
  { now: "- Cateter venoso central em VJI direita." },
  { now: "" },
  { now: "AVALIAÇÃO", head: true },
  { now: "- Choque séptico de foco pulmonar, em desmame de vasopressor.", old: "- Choque séptico de foco pulmonar, em uso de vasopressor." },
  { now: "- Febre nas últimas 24 h.", old: "" },
  { now: "" },
  { now: "CONDUTA", head: true },
  { now: "- Manter meropenem (D5).", old: "- Manter meropenem (D4)." },
  { now: "- Seguir desmame de noradrenalina.", old: "- Titular noradrenalina para PAM ≥ 65 mmHg." },
];

/** Tópicos do round multiprofissional (títulos de supabase/functions/round-structure/topics.ts). */
export const ROUND_ITEMS: { bed: string; name: string; lines: string[] }[] = [
  { bed: "1", name: "Maria Aparecida S.", lines: [
    "ANTIBIÓTICOS E CONTAGEM DE DIAS", "- Meropenem D5, programado para 7 dias.",
    "REVISÃO DE DISPOSITIVOS", "- Avaliar retirada do cateter venoso central.",
    "ENFERMAGEM E FISIOTERAPIA", "- Sentar fora do leito à tarde.",
  ] },
  { bed: "3", name: "Antônia Ferreira", lines: [
    "ALTA E TRANSFERÊNCIA", "- Provável transferência para a enfermaria amanhã.",
    "FAMÍLIA E METAS DE CUIDADO", "- Boletim para a filha às 16 h.",
  ] },
  { bed: "5", name: "Carlos Eduardo M.", lines: [
    "CHECAGEM DE CULTURAS", "- Hemocultura de 22/12 sem crescimento até agora.",
    "PENDÊNCIAS E PROGRAMAÇÕES", "- TC de abdome amanhã cedo.",
  ] },
];

/** O que a equipe fala durante a gravação (aparece como trechos ouvidos). */
export const HEARD: { text: string; at: number }[] = [
  { text: "“Leito 1, dona Maria: meropenem D5…”", at: 34.25 },
  { text: "“Agora o leito 3, Antônia…”", at: 35.0 },
  { text: "“Leito 5, seu Carlos…”", at: 35.75 },
];

export const ARCHIVE: { name: string; dx: string; unit: string; from: string; to: string; days: number; evolutions: string[] }[] = [
  { name: "Pedro Henrique A.", dx: "Politrauma, pós-operatório de laparotomia", unit: "UTI 2", from: "16/12", to: "24/12", days: 8,
    evolutions: ["Evolução de 24/12", "Evolução de 23/12", "Evolução de 22/12"] },
  { name: "Rosa Maria T.", dx: "Pneumonia comunitária grave", unit: "UTI 2", from: "10/12", to: "18/12", days: 8, evolutions: [] },
  { name: "Joaquim B.", dx: "Hemorragia digestiva alta", unit: "UTI 2", from: "05/12", to: "09/12", days: 4, evolutions: [] },
  { name: "Helena C. V.", dx: "Insuficiência cardíaca descompensada", unit: "UTI 2", from: "28/11", to: "06/12", days: 8, evolutions: [] },
];
