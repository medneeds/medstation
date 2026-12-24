import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { EXAM_LINES_RULES, EXAM_NAMED_VALUES_RULE, EXAM_ONLY_REGISTERED_RULE, EXAM_SERUM_VS_GAS_RULE, examPlaceholders, unnamedExamValues } from "../../../supabase/functions/_shared/exam-lines";
import { ADMISSAO_SERUM_VS_GAS_RULE, admissaoEmergenciaV2Prompt } from "../../../supabase/functions/_shared/admissao-emergencia-v2";
import { documentPromptFor } from "../../../supabase/functions/structure-anamnesis/clinical-context";

// Prompts do chat ficam em system-prompt.ts desde 24/12/2026 (mesmo texto que estava em index.ts).
const agentChat = readFileSync(resolve(__dirname, "../../../supabase/functions/agent-chat/system-prompt.ts"), "utf8");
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

  it("sumários de alta e de óbito levam as três regras", () => {
    expect(section("const sumarioAltaPrompt = `", "`;")).toContain("${EXAM_LINES_RULES}");
    expect(section("const sumarioObitoPrompt = `", "`;")).toContain("${EXAM_LINES_RULES}");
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

describe("só exames registrados e sangue separado da gasometria (pedido do Artur, 21/12/2026)", () => {
  const ESCUTA = ["consultorio", "emergencia_rapida", "emergencia_admissao"] as const;
  const AGENT = ["const aheV2EmergenciaPrompt = `", "const aheV3AdmissaoUTIPrompt = `", "const utiEvolucaoPrompt = `", "const utiEvolucaoV2Prompt = `"];

  it("as três regras estão no bloco único", () => {
    expect(EXAM_LINES_RULES).toContain(EXAM_NAMED_VALUES_RULE);
    expect(EXAM_LINES_RULES).toContain(EXAM_ONLY_REGISTERED_RULE);
    expect(EXAM_LINES_RULES).toContain(EXAM_SERUM_VS_GAS_RULE);
    expect(EXAM_ONLY_REGISTERED_RULE).toMatch(/não escreva a sigla dele, nem "Não informado"/);
    expect(EXAM_SERUM_VS_GAS_RULE).toContain("Na 127 (sérico) e 123 (gasometria)");
    expect(EXAM_SERUM_VS_GAS_RULE).toMatch(/nunca apresente um como evolução do outro/);
  });

  it("detecta exame não registrado escrito como placeholder", () => {
    expect(examPlaceholders("LAB (20/12 06:00): Na 138 | K não informado | Ur ___ | Cr 1,2")).toEqual(["K não informado", "Ur ___"]);
    expect(examPlaceholders("GASOMETRIA: pH 7,36 | Lactato: não realizado")).toEqual(["Lactato: não realizado"]);
    expect(examPlaceholders("LAB (20/12 06:00): Na 138 | K 4,1 | Cr 1,2")).toEqual([]);
  });

  it("Clínicus (Completa e UTI): regras no fim do prompt, depois do modelo", () => {
    for (const start of AGENT) {
      const sec = section(start, "${contextData}`;");
      expect(sec, start).toContain("${EXAM_LINES_RULES}");
      expect(sec.trimEnd().endsWith("${EXAM_LINES_RULES}"), start).toBe(true);
    }
  });

  it("UTI: sem molde de exames com ___ e eletrólitos da gasometria na linha da gasometria", () => {
    for (const start of AGENT.slice(1)) {
      const sec = section(start, "${contextData}`;");
      expect(sec, start).not.toMatch(/NA ___|K ___|CR ___|PH ___|LACTATO ___|OUTROS ___/);
      expect(sec, start).toContain("ELETRÓLITOS DA GASOMETRIA FICAM AQUI, NUNCA NA LINHA DO LABORATÓRIO");
      const lab = sec.match(/"LABORATÓRIO \([^"]+"/)?.[0] ?? "";
      expect(lab, start).not.toMatch(/pH|pCO2|Lactato/);
      expect(unnamedExamValues(lab.replace(/"/g, ""))).toEqual([]);
    }
  });

  it("Modo Escuta: regras no fim e nenhum bloco de exames com 'Não informado'", () => {
    for (const ctx of ESCUTA) {
      const p = documentPromptFor(ctx);
      expect(p.trimEnd().endsWith(EXAM_LINES_RULES), ctx).toBe(true);
      const blocks = p.split(/\n(?=[A-ZÇÃÕÉÊÍÓÚ ]+:\n)/).filter((b) => /^(EXAMES|GASOMETRIA)/.test(b.trim()));
      if (ctx !== "emergencia_rapida") expect(blocks.length, ctx).toBeGreaterThan(0);
      for (const b of blocks) expect(b, ctx).not.toMatch(/Não informado/);
    }
  });

  it("Admissão 2.0: regras no fim e exemplo sem misturar sódio sérico com o da gasometria", () => {
    const p = admissaoEmergenciaV2Prompt("21/12/2026");
    // 22/12/2026: a admissão termina com a própria regra de sangue x gasometria (só o sérico fora da linha da gaso).
    expect(p.trimEnd().endsWith(ADMISSAO_SERUM_VS_GAS_RULE)).toBe(true);
    expect(p).not.toContain("Na 127 (sérico) e 123 (gasometria)");
    expect(p).not.toMatch(/127\s*→\s*123|agravad/);
    // 22/12/2026: o exemplo cita só o eletrólito sérico fora da linha da gasometria.
    expect(p).toContain("Eletrólitos séricos normais (Na 134, K 4,2)");
    expect(p.split("\n").filter((l) => /Na 129/.test(l)).every((l) => l.startsWith("GASO"))).toBe(true);
    const lines = p.split("\n");
    for (const l of lines.filter((x) => /^LAB \(/.test(x))) expect(l).not.toMatch(/\b(pH|pCO2|HCO3|Lactato)\b/);
    for (const l of lines.filter((x) => /^(LAB|GASO)/.test(x))) expect(examPlaceholders(l), l).toEqual([]);
  });
});

