// Espelho de cleanSpecialChars (src/lib/otimizarTexto.ts); um teste mantém os dois iguais.
// Import-free: usado pelo Modo Escuta (structure-anamnesis) antes de devolver o documento.

/**
 * Troca caracteres especiais por equivalentes simples (pedido do Artur, 22/12/2026): o texto vai
 * para sistemas hospitalares que não aceitam bem setas, travessões e símbolos.
 */
export function cleanSpecialChars(text: string): string {
  return text
    .replace(/[ \t]*(?:→|⟶|➔|➜|=>)[ \t]*/g, " > ")
    .replace(/[ \t]*←[ \t]*/g, " < ")
    .replace(/≥[ \t]*/g, "maior ou igual a ")
    .replace(/≤[ \t]*/g, "menor ou igual a ")
    .replace(/±/g, "+/-")
    .replace(/(\d)[ \t]*[–—][ \t]*(\d)/g, "$1-$2")
    .replace(/[ \t]*[—–][ \t]*/g, ", ")
    .replace(/^[ \t]*[•●▪◦·][ \t]*/gm, "")
    .replace(/[•●▪◦]/g, "-")
    .replace(/[ \t]*°[ \t]*C\b/g, "")
    .replace(/(\d)[ \t]*°/g, "$1 graus")
    .replace(/°/g, "")
    .replace(/…/g, "...")
    .replace(/[↑↓]/g, "")
    .replace(/^[━─═]{3,}\s*$/gm, "")
    .replace(/, ,/g, ",");
}
