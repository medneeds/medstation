import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { EXAM_NAMED_VALUES_RULE, unnamedExamValues } from "../../../supabase/functions/_shared/exam-lines";
import { admissaoEmergenciaV2Prompt } from "../../../supabase/functions/_shared/admissao-emergencia-v2";
import { documentPromptFor } from "../../../supabase/functions/structure-anamnesis/clinical-context";

const agentChat = readFileSync(resolve(__dirname, "../../../supabase/functions/agent-chat/index.ts"), "utf8");
const section = (start: string, end: string) => agentChat.slice(agentChat.indexOf(start), agentChat.indexOf(end, agentChat.indexOf(start)));

describe("linhas de exames: cada valor com a sigla (relato de médicos, dez/2026)", () => {
  it("detecta a fila de números que a Admissão Completa gerava", () => {
    expect(unnamedExamValues("LAB (18/12 16:55): 12,1 | 17.360 | 255.000 | 1,44 | 127")).toEqual(["12,1", "17.360", "255.000", "1,44", "127"]);
    expect(unnamedExamValues("LAB (18/12 16:55): Hb 12,1 | Leuco 17.360 | Seg 89% | Cr 1,44 | Na 127")).toEqual([]);
    expect(unnamedExamValues("GASO ART (18/12): pH 7,51 | 26 | HCO3 20,7")).toEqual(["26"]);
    expect(unnamedExamValues("LAB: Hb 12,1 | 89%")).toEqual(["89%"]);
  });

  it("a regra traz exemplo com siglas e proíbe valor solto", () => {
    expect(EXAM_NAMED_VALUES_RULE).toContain("Cr 1,44");
    expect(EXAM_NAMED_VALUES_RULE).toMatch(/Proibido escrever valor solto/);
    const example = EXAM_NAMED_VALUES_RULE.match(/"LAB \([^"]+"/)?.[0] ?? "";
    expect(example).not.toBe("");
    expect(unnamedExamValues(example.replace(/"/g, ""))).toEqual([]);
  });

  it("Admissão Completa (Clínicus): sem molde de siglas 'nessa ordem' e com a regra", () => {
    const completa = section("const aheV2EmergenciaPrompt = `", "${contextData}`;");
    expect(completa).not.toMatch(/Hb \| Ht \| Leuco/);
    expect(completa).not.toContain("nessa ordem, sem unidades");
    expect(completa).toContain("${EXAM_NAMED_VALUES_RULE}");
    expect(completa).toContain("LAB ([data/hora]): [sigla valor | sigla valor | ...]");
    expect(completa).not.toContain("LAB ([data/hora]): [valores]");
  });

  it("sumários de alta e de óbito também exigem a sigla", () => {
    expect(section("const sumarioAltaPrompt = `", "`;")).toContain("${EXAM_NAMED_VALUES_RULE}");
    expect(section("const sumarioObitoPrompt = `", "`;")).toContain("${EXAM_NAMED_VALUES_RULE}");
  });

  it("Admissão 2.0 e a admissão do Modo Escuta levam a regra no texto final", () => {
    expect(admissaoEmergenciaV2Prompt("21/12/2026")).toContain(EXAM_NAMED_VALUES_RULE);
    expect(documentPromptFor("emergencia_admissao")).toContain(EXAM_NAMED_VALUES_RULE);
    expect(documentPromptFor("emergencia_admissao_v2")).toContain(EXAM_NAMED_VALUES_RULE);
  });

  it("o exemplo aprovado da Admissão 2.0 não tem valor sem sigla", () => {
    const p = admissaoEmergenciaV2Prompt("21/12/2026");
    const lines = p.split("\n").filter((l) => /^(LAB|GASO)[^:]*\(\d\d\/\d\d/.test(l));
    expect(lines.length).toBeGreaterThan(1);
    for (const l of lines) expect(unnamedExamValues(l), l).toEqual([]);
  });
});
