/**
 * Ritmo da anamnese ao vivo no Modo Escuta. Cada atualização relê a conversa inteira na IA, então:
 * a primeira sai logo, para o médico ver que está funcionando, e as seguintes ficam mais espaçadas
 * conforme a consulta cresce. A versão completa é sempre refeita ao encerrar.
 */
export function livePace(segments: number, lastUpdateAt: number): { step: number; delay: number } {
  if (lastUpdateAt === 0) return { step: 3, delay: 4000 };
  if (segments > 120) return { step: 20, delay: 9000 };
  if (segments > 50) return { step: 12, delay: 6000 };
  return { step: 6, delay: 4000 };
}
