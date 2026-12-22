// "Otimizar para caber" (Clínicus), pedido do Artur em 22/12/2026. Substitui o Comprimir por
// porcentagem, que apagava dados do caso para bater o tamanho. Aqui o médico escolhe o que
// abreviar; nenhuma opção retira fato. Depois da resposta, missingValues() confere se todo
// número do original continua no texto otimizado.

/** Meta de caracteres para pedir internação (limite do sistema de um dos hospitais). */
export const OPTIMIZE_TARGET_CHARS = 4000;

export type OptimizeOptionId = "titulos" | "ef" | "diagnosticos" | "medicacoes" | "siglas" | "enxugar";

export interface OptimizeOption {
  id: OptimizeOptionId;
  label: string;
  /** Instrução enviada à IA quando a opção está marcada. */
  instruction: string;
}

export const OPTIMIZE_OPTIONS: OptimizeOption[] = [
  {
    id: "titulos",
    label: "Abreviar títulos",
    instruction:
      'Títulos dos tópicos só com a sigla: "História da doença atual (HDA):" vira "HDA:", e o mesmo para AMP, MUC, SSVV, EF e HD. Os demais títulos ficam como estão.',
  },
  {
    id: "ef",
    label: "Abreviar exame físico",
    instruction:
      "Exame físico em abreviações semiológicas consagradas (BEG, REG, LOTE, RCR 2T, BNF, s/ sopros, MV+ bilat., s/ RA, RHA+, TEC), mantendo cada achado e cada linha de aparelho.",
  },
  {
    id: "diagnosticos",
    label: "Abreviar diagnósticos",
    instruction:
      "Comorbidades, diagnósticos e hipóteses em siglas consagradas (HAS, DM II, IC FEr, DRC, PAC, ITU, LRA, IRpA, TEV, AVC), sem perder qualificadores (gravidade, lado, etiologia).",
  },
  {
    id: "medicacoes",
    label: "Abreviar medicações e posologia",
    instruction:
      "Vias e posologias abreviadas (VO, IV, SC, SN, 1x/d, 12/12h, 6/6h, ATB). Nunca mude nome, dose, unidade ou intervalo de medicamento.",
  },
  {
    id: "siglas",
    label: "Siglas clínicas consagradas",
    instruction:
      "No restante do texto, use siglas e abreviações amplamente conhecidas (c/, s/, bilat., MMII, AA, CN, VNI, BH, PA, FC, FR, d para dias, h para horas). Nunca crie sigla nova ou ambígua.",
  },
  {
    id: "enxugar",
    label: "Enxugar frases de ligação",
    instruction:
      "Enxugue frases de ligação e repetições entre a HDA e a impressão clínica, sem retirar nenhum fato.",
  },
];

export const DEFAULT_OPTIMIZE_OPTIONS: OptimizeOptionId[] = ["titulos", "ef"];

const TITLE_ABBREVIATIONS: Array<[RegExp, string]> = [
  [/^[ \t]*Hist[óo]ria da doen[çc]a atual \(HDA\):/gim, "HDA:"],
  [/^[ \t]*Antecedentes m[óo]rbidos pessoais \(AMP\):/gim, "AMP:"],
  [/^[ \t]*Medica[çc][õo]es de uso cont[íi]nuo \(MUC\):/gim, "MUC:"],
  [/^[ \t]*Sinais vitais \(SSVV\):/gim, "SSVV:"],
  [/^[ \t]*Exame f[íi]sico \(EF\):/gim, "EF:"],
  [/^[ \t]*Hip[óo]teses diagn[óo]sticas \(HD\):/gim, "HD:"],
];

/** Troca os títulos por extenso pela sigla, sem tocar no resto do texto (feito no aparelho, sem IA). */
export function abbreviateTitles(text: string): string {
  return TITLE_ABBREVIATIONS.reduce((acc, [re, abbr]) => acc.replace(re, abbr), text);
}

/** Só abreviar títulos não precisa de IA. */
export function isLocalOnly(ids: OptimizeOptionId[]): boolean {
  return ids.length > 0 && ids.every((id) => id === "titulos");
}

export function buildOptimizePrompt(ids: OptimizeOptionId[], originalLength: number): string {
  const chosen = OPTIMIZE_OPTIONS.filter((o) => ids.includes(o.id));
  return [
    `OTIMIZAR A ÚLTIMA RESPOSTA PARA CABER EM ${OPTIMIZE_TARGET_CHARS.toLocaleString("pt-BR")} CARACTERES (hoje com ${originalLength.toLocaleString("pt-BR")}), SÓ COM AS ABREVIAÇÕES ESCOLHIDAS.`,
    "",
    "ABREVIAÇÕES ESCOLHIDAS PELO MÉDICO",
    ...chosen.map((o) => `- ${o.instruction}`),
    "",
    "REGRAS OBRIGATÓRIAS",
    "- Base exclusiva: a última resposta que você gerou nesta conversa. Não acrescente nem invente nada.",
    "- Não retire nenhum fato: todo valor, número, data, horário, dose, medicamento, exame, achado, diagnóstico, parecer e conduta continua no texto. Só a forma de escrever muda.",
    "- Mantenha os mesmos blocos, na mesma ordem e com o mesmo cabeçalho. O que não foi escolhido acima fica como está.",
    "- Se não der para chegar ao tamanho sem retirar fato, entregue maior do que a meta.",
    "- Texto puro, sem markdown, sem caracteres especiais (setas, ≥, ≤, travessão, °) e sem a segunda mensagem de sugestões.",
    "- Não comente a otimização: devolva só o texto final.",
  ].join("\n");
}

/** Pedido de otimização enviado pelo painel (para reconhecer a resposta e conferi-la). */
export function isOptimizePrompt(text: string): boolean {
  return text.startsWith("OTIMIZAR A ÚLTIMA RESPOSTA PARA CABER EM");
}

const NUMBER_RE = /\d+(?:[.,]\d+)*/g;

/** Números do original que não aparecem no texto otimizado (vazio = nada se perdeu). */
export function missingValues(original: string, optimized: string): string[] {
  const kept = new Set(optimized.match(NUMBER_RE) ?? []);
  const lost = new Set<string>();
  for (const n of original.match(NUMBER_RE) ?? []) {
    if (!kept.has(n)) lost.add(n);
  }
  return [...lost];
}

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
