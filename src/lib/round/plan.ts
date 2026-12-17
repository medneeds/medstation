import { plain } from "@/lib/smartSearch";

/** Um leito do round, na ordem da visita. Cópia do momento em que o round começou. */
export interface RoundBed { admissionId: string; bed: string; unit: string; unitId: string; name: string; diagnosis: string; day: number; icu?: boolean }
export interface RoundMark { t: number; admissionId: string }
export interface RoundPart { index: number; start: number; seconds: number; text: string; path?: string; segments?: { s: number; e: number; v: string; t: string }[] }

const UNITS = ["zero", "um", "dois", "tres", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
const TENS: Record<string, number> = { vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50 };
const WORDS = new Map<string, number>([...UNITS.map((w, i) => [w, i] as const), ["uma", 1], ["duas", 2], ["catorze", 14], ["primeiro", 1], ["segundo", 2], ["terceiro", 3]]);

function numberFrom(words: string[]): string | null {
  const a = words[0] ?? "";
  if (/^\d{1,3}$/.test(a)) return String(Number(a));
  if (a in TENS) {
    const unit = words[1] === "e" ? WORDS.get(words[2] ?? "") : undefined;
    return String(TENS[a] + (unit && unit < 10 ? unit : 0));
  }
  return WORDS.has(a) ? String(WORDS.get(a)) : null;
}

/**
 * "Vamos para o leito cinco" → o leito 5 do round. Só sugere quando o número aparece logo depois de leito, box ou cama,
 * ou quando o nome do paciente é dito, e só se houver um único candidato.
 */
export function detectBed(text: string, beds: RoundBed[], current: string | null): string | null {
  const words = plain(text).replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);
  let found: RoundBed[] = [];
  words.forEach((w, i) => {
    if (!/^(leito|box|cama)$/.test(w)) return;
    const n = numberFrom(words.slice(i + 1 + (words[i + 1] === "numero" ? 1 : 0)));
    if (n === null) return;
    const hit = beds.filter((b) => b.bed.replace(/\D/g, "").replace(/^0+(?=\d)/, "") === n);
    if (hit.length) found = hit; // vale a última citação da frase
  });
  if (!found.length) {
    found = beds.filter((b) => {
      const names = plain(b.name).split(/\s+/).filter((x) => x.length > 2);
      return names.length >= 2 && words.includes(names[0]) && words.includes(names[names.length - 1]);
    });
  }
  // Mesmo número em dois setores: fica no setor do leito atual; se não der para saber, não sugere.
  if (found.length > 1) { const unit = beds.find((b) => b.admissionId === current)?.unitId; found = found.filter((b) => b.unitId === unit); }
  return found.length === 1 && found[0].admissionId !== current ? found[0].admissionId : null;
}

/** Parte do áudio e o ponto dentro dela em que um momento do round foi dito. */
export function locate(parts: Pick<RoundPart, "index" | "start" | "path">[], t: number): { path: string; at: number } | null {
  const p = [...parts].sort((a, b) => a.start - b.start).filter((x) => x.path && x.start <= t + 0.5).pop();
  return p?.path ? { path: p.path, at: Math.max(0, t - p.start - 1.5) } : null;
}

/** Troca a posição de um leito na ordem da visita. */
export function moveBed<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
