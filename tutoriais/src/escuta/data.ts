// Caso ilustrativo (paciente fictícia). Nenhum dado real.

export const LINES = [
  { who: "doctor", t: "00:04", text: "Bom dia, dona Marta. O que trouxe a senhora hoje?" },
  { who: "patient", t: "00:09", text: "Doutor, faz três dias que estou com febre e tosse." },
  { who: "doctor", t: "00:15", text: "A senhora sente falta de ar?" },
  { who: "patient", t: "00:18", text: "Um pouco, quando subo escada. Tenho pressão alta, tomo losartana." },
  { who: "doctor", t: "00:31", text: "Temperatura 38,4 e saturação 93%. Estertores na base direita." },
] as const;

export const PARTIALS = [
  "Bom dia, dona Marta…",
  "Doutor, faz três dias que…",
  "A senhora sente…",
  "Um pouco, quando subo…",
  "Temperatura 38,4 e…",
];

// Seções do StructuredPane (ANAMNESIS_ORDER de src/lib/anamnesis.ts)
export const SECTIONS = [
  { key: "qp", label: "Queixa principal", value: "Febre e tosse há 3 dias" },
  { key: "hda", label: "História atual", value: "Febre e tosse há 3 dias, dispneia ao subir escadas" },
  { key: "hpp", label: "Antecedentes", value: "Hipertensão arterial" },
  { key: "hf", label: "História familiar", value: "" },
  { key: "med", label: "Medicamentos", value: "Losartana (dose não informada)" },
  { key: "al", label: "Alergias", value: "" },
  { key: "hab", label: "Hábitos de vida", value: "" },
  { key: "rs", label: "Revisão de sistemas", value: "" },
  { key: "ef", label: "Exame físico", value: "Tax 38,4 °C · SpO2 93% · estertores em base D" },
  { key: "hd", label: "Hipóteses", value: "Pneumonia adquirida na comunidade" },
  { key: "cd", label: "Conduta", value: "Radiografia de tórax · antibiótico oral · retorno" },
];

// Ordem em que as seções se preenchem durante a conversa
export const FILL_ORDER = ["qp", "hda", "hpp", "med", "ef", "hd", "cd"];

export const DOCUMENT = `QUEIXA PRINCIPAL
Febre e tosse há 3 dias.

HISTÓRIA DA DOENÇA ATUAL
Paciente refere febre e tosse há 3 dias, com dispneia aos esforços (ao subir escadas).

HISTÓRIA PATOLÓGICA PREGRESSA
• Hipertensão arterial sistêmica

MEDICAMENTOS EM USO
• Losartana (dose não informada)

EXAME FÍSICO
Tax 38,4 °C · SpO2 93%. Estertores em base pulmonar direita.

HIPÓTESES DIAGNÓSTICAS
• Pneumonia adquirida na comunidade

CONDUTA
• Radiografia de tórax
• Antibioticoterapia oral
• Retorno em 48 a 72 horas, ou antes se piora`;

export const RX = [
  { n: "1", drug: "Amoxicilina + clavulanato 875/125 mg", how: "1 comprimido, via oral, de 12/12 h, por 7 dias" },
  { n: "2", drug: "Azitromicina 500 mg", how: "1 comprimido, via oral, 1 vez ao dia, por 3 dias" },
  { n: "3", drug: "Dipirona 1 g", how: "1 comprimido, via oral, até de 6/6 h, se febre ou dor" },
];

export const CONTEXT_DESC: Record<string, string> = {
  consultorio: "Anamnese completa de consultório",
  psf: "Medicina de Família: pessoa, família, condições crônicas, prevenção e retorno",
  soap: "Nota em quatro partes: subjetivo, objetivo, avaliação e plano",
  emergencia: "Registro curto de pronto-socorro, com sinais de alarme e destino",
};
