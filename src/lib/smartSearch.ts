// Busca inteligente da MedStation: entende o pedido (tipo e período), ignora acentos e ordena pelo que mais combina.
// Só texto puro aqui; as consultas ficam em searchEverything.ts.

export type FoundKind = "conversa" | "atendimento" | "documento" | "paciente" | "cofre" | "leito";

export interface Found {
  key: string;
  kind: FoundKind;
  /** Onde nasceu: "Examinus", "Receita", "Nota"... */
  source: string;
  title: string;
  /** Texto onde a busca também procura; vira o trecho mostrado. */
  body: string;
  at: string;
  to: string;
  state?: unknown;
}

export interface Wanted { terms: string[]; kind: FoundKind | null; since: Date | null; until: Date | null }

export const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const STOP = new Set("a o as os um uma uns umas de da do das dos e em no na nos nas com para pra por que meu minha meus minhas eu fiz feita feito gerei gerado gerada salvei sobre qual quais onde esta aquela aquele aquilo buscar busque procurar procure achar ache encontrar encontre mostrar mostre abrir abra ultimo ultima ultimos ultimas".split(" "));
const KINDS: Record<string, FoundKind> = {};
const learn = (kind: FoundKind, words: string) => words.split(" ").forEach((w) => { KINDS[w] = kind; });
learn("conversa", "conversa conversas chat chats");
learn("atendimento", "atendimento atendimentos consulta consultas escuta anamnese anamneses caso casos");
learn("documento", "documento documentos receita receitas prescricao prescricoes requisicao requisicoes atestado atestados laudo laudos relatorio relatorios");
learn("paciente", "paciente pacientes");
learn("cofre", "nota notas arquivo arquivos cofre");
learn("leito", "leito leitos evolucao evolucoes internacao internado internada visita");

const startOfDay = (d: Date, back = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - back);

/** "a conversa de dor torácica de ontem" → termos dor, toracica; tipo conversa; período ontem. */
export function understand(query: string, now = new Date()): Wanted {
  let text = ` ${plain(query).replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim()} `;
  let since: Date | null = null, until: Date | null = null;
  const period = (re: RegExp, from: Date, to: Date | null = null) => { if (re.test(text)) { text = text.replace(re, " "); since = from; until = to; } };
  period(/ (de )?hoje /, startOfDay(now));
  period(/ (de )?ontem /, startOfDay(now, 1), startOfDay(now));
  period(/ (d?ess?t?a|ultima|nessa|nesta) semana /, startOfDay(now, 7));
  period(/ (semana|mes) passad[ao] /, startOfDay(now, / mes /.test(text) ? 60 : 14), startOfDay(now, / mes /.test(text) ? 30 : 7));
  period(/ (d?ess?t?e|ultimo|nesse|neste) mes /, startOfDay(now, 30));

  const words = text.trim().split(" ").filter((w) => w.length > 1 && !STOP.has(w));
  const kindWord = words.find((w) => KINDS[w]);
  // A palavra de tipo filtra quando vem com outra coisa, ou sozinha ("receitas").
  return { terms: words.filter((w) => w !== kindWord).slice(0, 6), kind: kindWord ? KINDS[kindWord] : null, since, until };
}

/** Padrão do banco que aceita com e sem acento: vogais, c e n viram "qualquer letra". */
export const looseLike = (term: string) => `%${term.replace(/[aeioucn]/g, "_")}%`;

const DAY = 86_400_000;
/** Fica só o que tem todos os termos; título vale mais que texto, começo de palavra vale mais que meio, recente desempata. */
export function rankFound(items: Found[], want: Wanted, now = Date.now()): Found[] {
  const seen = new Set<string>();
  return items.map((item) => {
    const title = plain(item.title), body = plain(`${item.source} ${item.body}`), at = new Date(item.at).getTime();
    if (want.kind && item.kind !== want.kind) return null;
    if ((want.since && at < want.since.getTime()) || (want.until && at >= want.until.getTime())) return null;
    let score = 0;
    for (const t of want.terms) {
      const start = new RegExp(`(^|[^a-z0-9])${t}`);
      const s = start.test(title) ? 10 : title.includes(t) ? 6 : start.test(body) ? 4 : body.includes(t) ? 2 : 0;
      if (!s) return null;
      score += s;
    }
    if (want.terms.length > 1 && title.includes(want.terms.join(" "))) score += 8;
    return { item, score: score + 3 * 0.5 ** (Math.max(0, now - at) / DAY / 30) };
  }).filter((x): x is { item: Found; score: number } => !!x)
    .sort((a, b) => b.score - a.score || b.item.at.localeCompare(a.item.at))
    .filter(({ item }) => !seen.has(item.key) && !!seen.add(item.key))
    .map(({ item }) => item);
}

/** Pedaço do texto em volta do primeiro termo achado; vazio quando o achado está só no título. */
export function snippet(body: string, terms: string[], size = 130): string {
  const flat = body.replace(/[#*_`>|]+/g, " ").replace(/\s+/g, " ").trim();
  if (!flat || !terms.length) return "";
  const p = plain(flat);
  const hit = Math.min(...terms.map((t) => p.indexOf(t)).filter((i) => i >= 0));
  if (!Number.isFinite(hit)) return "";
  const from = Math.max(0, hit - 40);
  return `${from ? "…" : ""}${flat.slice(from, from + size).trim()}${from + size < flat.length ? "…" : ""}`;
}

/** Divide o texto para destacar os termos, sem perder os acentos do original. */
export function highlight(text: string, terms: string[]): { text: string; hit: boolean }[] {
  const p = plain(text);
  if (!terms.length || p.length !== text.length) return [{ text, hit: false }];
  const marks = new Array<boolean>(text.length).fill(false);
  for (const t of terms) for (let i = p.indexOf(t); i >= 0; i = p.indexOf(t, i + t.length)) marks.fill(true, i, i + t.length);
  const out: { text: string; hit: boolean }[] = [];
  for (let i = 0; i < text.length; i++) {
    const last = out[out.length - 1];
    if (last && last.hit === marks[i]) last.text += text[i]; else out.push({ text: text[i], hit: marks[i] });
  }
  return out;
}
