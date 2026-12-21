// Regra única para as linhas de exames dos documentos clínicos (Clínicus e Modo Escuta).
// Dez/2026: médicos relataram que a Admissão Completa saía com o laboratório só em números
// ("12,1 | 17.360 | 1,44"), sem dizer o que era creatinina, ureia etc. O prompt listava as
// siglas como um molde ("Hb | Ht | Leuco ... nessa ordem") e o modelo preenchia só os valores.
// Sem imports nem Deno, para ser testado no Vitest.

export const EXAM_NAMED_VALUES_RULE =
  `Cada valor de exame vem SEMPRE com o nome ou a sigla do exame logo antes do número (ex.: "LAB (18/12 16:55): Hb 12,1 | Leuco 17.360 | Ur 67 | Cr 1,44 | Na 127 | K 3,9"; "GASO ART (18/12 20:48): pH 7,51 | pCO2 26 | HCO3 20,7 | Lactato 2,6"). Proibido escrever valor solto, sem a sigla, ou uma fila de números que dependa de uma ordem fixa: quem lê precisa saber, em cada valor, de qual exame ele é.`;

/** Segmentos de uma linha de exame ("LAB ...: a | b | c") que são só número, sem sigla. */
export function unnamedExamValues(line: string): string[] {
  // Cabeçalho "LAB (18/12 16:55): " termina em "): " (o horário também tem ":").
  const head = line.indexOf("): ");
  const colon = line.search(/:\s/);
  const body = head >= 0 ? line.slice(head + 3) : colon >= 0 ? line.slice(colon + 1) : line;
  return body
    .split("|")
    .map((s) => s.trim())
    .filter((s) => /^[<>≤≥~]?\s*-?[\d.,]+\s*%?$/.test(s));
}

/**
 * Só entram exames registrados (pedido do Artur, 21/12/2026): exame que ninguém citou não aparece,
 * nem como sigla vazia, nem como "Não informado".
 */
export const EXAM_ONLY_REGISTERED_RULE =
  `Só entram os exames registrados no relato. Exame que não foi citado não aparece de forma nenhuma: não escreva a sigla dele, nem "Não informado", "não realizado", "—" ou "___". Linha de exame (LAB, GASO, imagem, ECG, culturas) sem nenhum valor citado não é escrita. Se o relato não trouxer nenhum exame, omita o bloco de exames inteiro. Exceção: exame citado como solicitado e ainda sem resultado entra como "solicitado, aguarda".`;

/**
 * Sangue (laboratório, sérico) e gasometria são fontes diferentes (pedido do Artur, 21/12/2026):
 * o Na, o K, o Cl, a glicose e o lactato da gasometria não são os do laboratório.
 */
export const EXAM_SERUM_VS_GAS_RULE =
  `Laboratório (sérico, plasma) e gasometria são fontes diferentes e nunca se misturam nem se substituem. Na, K, Cl, Ca iônico, glicose, lactato e Hb medidos na gasometria ficam só na linha da gasometria; os do laboratório, só na linha LAB, mesmo quando os valores divergem. Nunca use o valor da gasometria como se fosse o sérico, nem o contrário, e nunca apresente um como evolução do outro: curva e tendência só juntam valores da mesma fonte ("Curva de Na sérico" só com Na do laboratório). Na HDA, na leitura ou na impressão, ao citar um parâmetro que existe nas duas fontes, diga de qual veio: "Na 127 (sérico) e 123 (gasometria)". Valor cuja fonte o relato não diz fica onde o médico o escreveu, sem ser movido para a outra fonte.`;

/** As três regras das linhas de exames, para colar nos prompts (inclusive no fim deles). */
export const EXAM_LINES_RULES = `REGRAS DOS EXAMES (PRIORIDADE SOBRE QUALQUER MODELO OU EXEMPLO ACIMA)
1. ${EXAM_NAMED_VALUES_RULE}
2. ${EXAM_ONLY_REGISTERED_RULE}
3. ${EXAM_SERUM_VS_GAS_RULE}`;

/** Placeholders de exame não registrado que nunca devem sair num documento ("Ur não informado", "K ___"). */
export function examPlaceholders(line: string): string[] {
  const out: string[] = [];
  const re = /\b([A-Za-zÀ-ú][A-Za-zÀ-ú0-9/]{0,12})\s*(?::\s*)?(n[aã]o informad[oa]|n[aã]o realizad[oa]|___+|—)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) out.push(m[0].trim());
  return out;
}
