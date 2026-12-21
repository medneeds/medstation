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
