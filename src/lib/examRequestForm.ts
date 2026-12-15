/**
 * Linhas de exame do formulário "Nova solicitação de exames".
 * Uma linha totalmente em branco (sem nome, tipo nem instruções) é ignorada:
 * não bloqueia o salvamento e não vai para o banco. Linha preenchida pela
 * metade continua sendo validada e mostrada com o número que tem na tela.
 */
export interface ExamRow {
  name: string;
  type: string;
  instructions: string;
}

export function isBlankExamRow(row: ExamRow): boolean {
  return !row.name?.trim() && !row.type?.trim() && !row.instructions?.trim();
}

/** Linhas a validar e salvar, com a posição original (1, 2, 3...) para a mensagem de erro. */
export function filledExamRows(rows: ExamRow[]): { row: ExamRow; position: number }[] {
  return rows
    .map((row, i) => ({ row, position: i + 1 }))
    .filter(({ row }) => !isBlankExamRow(row));
}
