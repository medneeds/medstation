// Padrão do descritivo de DIETA na prescrição hospitalar (Artur, 23/12/2026).
// Rodada de 13 casos fictícios em 22/12 mostrou dieta fiel quando ditada, mas com 8 títulos
// diferentes, via oral quase nunca escrita, acréscimos vagos ("conforme tolerância"), contas
// feitas pela IA e admissão sem nenhuma linha de dieta quando o médico não falou dela.
// Usado pelo Prescriptus do Modo Escuta (contextos hospitalares) e pela Admissão Emergência 2.0.
// Sem imports nem Deno; sem travessão nem setas (a Admissão 2.0 proíbe esses caracteres).

/** Linha obrigatória quando o médico não definiu a dieta. */
export const DIET_NOT_DEFINED = "Dieta: não definida no relato, conferir.";

const DIET_LINES = `Dieta: [tipo e consistência] por [via]. Exemplos: "Dieta branda por via oral."; "Dieta zero."; "Dieta enteral por SNE: [fórmula], [vazão] mL/h em bomba de infusão contínua, [progressão, meta e pausa ditas]."; "Dieta por gastrostomia: [fórmula], [volume] mL de [x] em [x] horas ([horários])."; "Nutrição parenteral total por [acesso]: [volume] mL a [vazão] mL/h."
Restrições: [sal ou sódio, proteína, potássio, açúcar, resíduos e outras], no número e na unidade que o médico disse.
Fracionamento: [número de refeições ou horários ditos].
Líquidos: [restrição em mL/24h, água livre, espessante e consistência].
Jejum: [a partir de quando], [motivo], [até quando] e [medicação oral liberada ou suspensa, se dito].
Cuidados: [cabeceira elevada, alimentação assistida e outros ditos].`;

const DIET_RULES = `- A linha "Dieta:" nunca falta. Se o médico não definiu a dieta, escreva exatamente: "${DIET_NOT_DEFINED}" Nunca invente dieta.
- As outras linhas só entram com o que foi dito; linha sem informação é omitida. Cada linha começa pelo rótulo, sem hífen. Não escreva "consistência não informada" nem outro detalhe ausente de dieta por via oral.
- A via é sempre escrita, inclusive "por via oral".
- Dieta enteral ou parenteral sem fórmula, volume ou vazão: escreva o que foi dito e acrescente na mesma linha "[o que falta] não informado, conferir".
- Nutrição parenteral exclusiva: acrescente a linha "Dieta zero por via oral." Se o médico disse outra coisa por via oral, siga o que ele disse.
- Não acrescente "conforme aceitação", "conforme tolerância", "a critério", "livre demanda" ou "reavaliar" se o médico não disse.
- Não faça contas: mantenha o número e a unidade ditos (não converta g/kg em gramas, nem mL/h em mL/24h, nem sal em sódio).
- Dieta, líquidos por via oral, jejum e cuidados com a alimentação ficam só aqui. Medicamentos, soros, eletrólitos e suspensão de remédio não entram na dieta.`;

/** Seção DIETA do Prescriptus (Modo Escuta, prescrição hospitalar): primeira seção, antes do receituário. */
export const PRESCRIPTION_DIET_SECTION = `DIETA
(primeira seção da prescrição hospitalar, sempre presente, antes do RECEITUÁRIO; uma linha por item, nesta ordem)
${DIET_LINES}
Regras da dieta:
${DIET_RULES}
- Itens da dieta não recebem selo de evidência e não entram em EVIDÊNCIAS CIENTÍFICAS.`;

/** Regra da dieta no plano terapêutico da Admissão Emergência 2.0. */
export const ADMISSION_DIET_RULE = `- Dieta no plano: a primeira linha do plano terapêutico é sempre a dieta, no formato "Dieta: [tipo e consistência] por [via]" (enteral com fórmula e vazão em mL/h; gastrostomia com volume e horários; parenteral com volume e vazão; jejum com motivo e até quando), com restrições e líquidos ditos na mesma linha ou na linha seguinte. Se o relato não define a dieta, escreva exatamente "${DIET_NOT_DEFINED}" Via sempre escrita. Sem contas, sem "conforme aceitação" ou "conforme tolerância" se não foi dito, e sem "Sugestão:" de dieta; dieta enteral sem fórmula ou vazão recebe "fórmula e vazão não informadas, conferir".`;
