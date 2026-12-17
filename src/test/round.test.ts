import { describe, expect, it } from "vitest";
import { textToSegments, wordsToSegments } from "../../supabase/functions/_shared/round-segments";
import { buildCardPrompt, formatCard, refAt, splitPatients, validateCards, validateVoices, type CardPatient } from "../../supabase/functions/round-structure/card";
import { detectBed, locate, moveBed, type RoundBed } from "@/lib/round/plan";
import { withoutName } from "@/lib/round/ata";

const bed = (n: string, name: string, unitId = "u1"): RoundBed => ({ admissionId: `a${unitId}${n}`, bed: n, unit: "UTI", unitId, name, diagnosis: "", day: 1 });
const BEDS = [bed("5", "Maria Silva"), bed("12", "João Souza"), bed("22", "Ana Lima")];
const P: CardPatient[] = [
  { ref: "P1", admissionId: "a1", bed: "5", unit: "UTI", name: "Maria", prior: [{ key: "K1", itemId: "i0", taskId: "t0", text: "Trocar CVC", who: "" }] },
  { ref: "P2", admissionId: "a2", bed: "12", unit: "UTI", name: "João", prior: [] },
];
let n = 0;
const opts = { duration: 600, newId: () => `id${++n}` };

describe("troca de leito pela fala", () => {
  it("entende número falado e escrito", () => {
    expect(detectBed("Vamos para o leito doze", BEDS, "au15")).toBe("au112");
    expect(detectBed("agora leito 12, João", BEDS, "au15")).toBe("au112");
    expect(detectBed("leito vinte e dois", BEDS, null)).toBe("au122");
    expect(detectBed("o seu João da família Souza piorou", BEDS, null)).toBe("au112");
  });
  it("não sugere por número solto, dose, leito atual ou fora do round", () => {
    expect(detectBed("noradrenalina a 12 ml por hora", BEDS, null)).toBeNull();
    expect(detectBed("no leito 5 seguimos", BEDS, "au15")).toBeNull();
    expect(detectBed("leito 30", BEDS, null)).toBeNull();
  });
  it("mesmo número em dois setores: só sugere se souber o setor", () => {
    const two = [...BEDS, bed("12", "Rita Melo", "u2")];
    expect(detectBed("leito 12", two, null)).toBeNull();
    expect(detectBed("leito 12", two, "au15")).toBe("au112");
  });
});

describe("transcrição com tempo", () => {
  it("quebra quando muda a voz ou há pausa longa", () => {
    const w = (text: string, start: number, speaker_id: string) => [{ text, start, end: start + 0.4, type: "word", speaker_id }, { text: " ", type: "spacing" }];
    const s = wordsToSegments([...w("Bom", 0, "s0"), ...w("dia.", 0.5, "s0"), ...w("Leito", 1, "s1"), ...w("cinco.", 1.5, "s1"), ...w("Febre.", 9, "s1")]);
    expect(s.map((x) => [x.v, x.t])).toEqual([["A", "Bom dia."], ["B", "Leito cinco."], ["B", "Febre."]]);
  });
  it("sem tempos, distribui pela duração", () => {
    const s = textToSegments("Primeira frase longa. ".repeat(40), 100);
    expect(s[0].s).toBe(0);
    expect(s[s.length - 1].e).toBeCloseTo(100, 0);
  });
  it("acha a parte do áudio e o leito marcado em cada momento", () => {
    const parts = [{ index: 0, start: 0, path: "a" }, { index: 1, start: 600, path: "b" }];
    expect(locate(parts, 700)).toEqual({ path: "b", at: 98.5 });
    expect(locate([{ index: 0, start: 0 }], 5)).toBeNull();
    const refs = new Map([["a1", "P1"], ["a2", "P2"]]);
    expect(refAt([{ t: 0, admissionId: "a1" }, { t: 60, admissionId: "a2" }], 30, refs)).toBe("P1");
    expect(refAt([{ t: 0, admissionId: "a1" }, { t: 60, admissionId: "a2" }], 61, refs)).toBe("P2");
  });
});

describe("cartão do leito", () => {
  const raw = { pacientes: [
    { ref: "P1", meta: { x: "Extubar hoje", t: 12 }, alertas: ["Queda de plaquetas"], topicos: { intervencoes: [{ x: "Noradrenalina 0,5", t: 41, conferir: true }], pendencias: ["Ver eco"], inventado: ["x"] },
      tarefas: [{ x: "Solicitar hemocultura", quem: "Enfermagem", quando: "não informado" }], seguranca: { sedacao: "RASS 0", nutricao: "não discutido" }, resolvidas: ["K1", "K9"] },
    { ref: "P9", identificacao: "leito 30?", tarefas: ["Ver raio X"] },
  ] };
  const [a, ni] = validateCards(raw, P, opts);
  it("guarda só o que foi dito, com tempo e marca de conferir", () => {
    expect(a.goal).toBe("Extubar hoje");
    expect(a.evidence["Noradrenalina 0,5"]).toEqual({ t: 41, check: true });
    expect(a.safety).toEqual({ sedacao: "RASS 0" });
    expect(a.tasks.map((t) => [t.text, t.who, t.due])).toEqual([["Solicitar hemocultura", "Enfermagem", ""], ["Ver eco", "", ""]]);
    expect(Object.keys(a.topics)).toEqual(["intervencoes"]);
  });
  it("só aceita pendência antiga que existe e separa quem não foi identificado", () => {
    expect(a.resolved).toEqual([{ itemId: "i0", taskId: "t0", text: "Trocar CVC" }]);
    expect(ni).toMatchObject({ admissionId: null, patientLabel: "leito 30?" });
    expect(validateCards(raw, P, { ...opts, allowUnknown: false })).toHaveLength(1);
  });
  it("tempo fora do áudio é descartado", () => {
    expect(validateCards({ pacientes: [{ ref: "P2", meta: { x: "Alta", t: 9999 } }] }, P, opts)[0].evidence).toEqual({});
  });
  it("texto pronto para a evolução", () => {
    expect(formatCard(a)).toContain("META DO DIA\n- Extubar hoje");
    expect(formatCard(a)).toContain("- Solicitar hemocultura · Enfermagem");
    expect(formatCard(a)).not.toMatch(/undefined|[#*]/);
  });
  it("vozes só com profissão da lista e voz existente", () => {
    expect(validateVoices({ vozes: { "1A": "medico", "1B": "chefe", "9Z": "fono" } }, new Set(["1A", "1B"]))).toEqual({ "1A": "medico" });
  });
  it("divide rounds grandes e avisa a IA do recorte", () => {
    expect(splitPatients([1, 2, 3, 4, 5, 6, 7]).map((g) => g.length)).toEqual([6, 1]);
    expect(splitPatients([])).toEqual([[]]);
    const p = buildCardPrompt({ roundDate: "2026-12-17", team: ["Medicina"], all: P, focus: [P[1]], first: false, lines: [{ t: 3, voice: "1A", ref: "P2", text: "Febre" }] });
    expect(p).toContain("somente para P2");
    expect(p).toContain("[3] voz 1A {P2}: Febre");
  });
});

describe("ata sem nomes e ordem da visita", () => {
  it("troca o nome do paciente no texto", () => {
    expect(withoutName("Maria Silva teve febre; falar com a filha de Maria.", "Maria Aparecida Silva")).toBe("paciente teve febre; falar com a filha de paciente.");
    expect(withoutName("Mariana avisou", "Maria Silva")).toBe("Mariana avisou");
  });
  it("move o leito sem sair da lista", () => {
    expect(moveBed([1, 2, 3], 2, 0)).toEqual([3, 1, 2]);
    expect(moveBed([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
  });
});
