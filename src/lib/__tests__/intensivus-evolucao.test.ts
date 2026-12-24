import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CLINICAL_CONTEXTS, documentPromptFor, parseClinicalContext } from "../../../supabase/functions/structure-anamnesis/clinical-context";
import { prescriptionPromptFor } from "../../../supabase/functions/structure-anamnesis/prescription";
import { INTENSIVUS_EVOLUCAO_TEMPLATE, intensivusEvolucaoPrompt } from "../../../supabase/functions/_shared/intensivus-evolucao";
import { EXAM_LINES_RULES, examPlaceholders, unnamedExamValues } from "../../../supabase/functions/_shared/exam-lines";
import { selectAgentModel, STRONG_AGENT_MODEL } from "../../../supabase/functions/agent-chat/model-routing";

const root = resolve(__dirname, "../../..");
const read = (p: string) => readFileSync(resolve(root, p), "utf8");

describe("Intensivus — evolução diária na emergência (texto do Artur, 21/12/2026)", () => {
  const p = intensivusEvolucaoPrompt("21/12/2026");

  it("mantém a estrutura e os princípios enviados", () => {
    for (const t of [
      "Você é o Intensivus",
      "Medicina de emergência | Evolução diária",
      "Admissão hospitalar:", "Data da evolução:", "História admissional:", "Diagnósticos ativos:",
      "Antecedentes relevantes:", "Reconciliação medicamentosa prévia:", "Dispositivos / suportes:",
      "Evolução clínica:", "Exame físico:", "Sinais vitais atuais:", "Exames complementares:",
      "Plano terapêutico, programações e pendências:",
      "apenas confirme o recebimento",
      "Nunca reutilize automaticamente um exame físico anterior",
      "identificadas como sugestões para avaliação médica",
      "Solicito rotina laboratorial de controle",
      "Em sala de cuidados especiais, aguardando leito de UTI",
      "DATA DE HOJE (Brasília): 21/12/2026",
    ]) expect(p).toContain(t);
  });

  it("regras de exames da plataforma por último, inclusive depois dos dados do caso", () => {
    expect(p.trimEnd().endsWith(EXAM_LINES_RULES)).toBe(true);
    const withCase = intensivusEvolucaoPrompt("21/12/2026", "CONTEXTO DO PACIENTE: leito 3");
    expect(withCase.indexOf("CONTEXTO DO PACIENTE: leito 3")).toBeLessThan(withCase.indexOf(EXAM_LINES_RULES));
    expect(withCase.trimEnd().endsWith(EXAM_LINES_RULES)).toBe(true);
  });

  it("exemplo de exames com sigla antes de cada valor e sem exame vazio", () => {
    const ex = p.split("\n").find((l) => l.startsWith("Exemplo de estrutura")) ?? "";
    expect(ex).not.toContain("[valor]");
    const line = ex.slice(ex.indexOf("20/12"));
    expect(unnamedExamValues(line)).toEqual([]);
    expect(examPlaceholders(line)).toEqual([]);
    expect(p).toContain("nunca na linha do laboratório");
    expect(p).toMatch(/para exames, nunca "não informado"/);
  });

  it("usa a IA forte, como as evoluções de UTI", () => {
    expect(selectAgentModel({ agentType: "clinicus", directAHEMode: true, aheTemplate: INTENSIVUS_EVOLUCAO_TEMPLATE }).model).toBe(STRONG_AGENT_MODEL);
  });

  it("está ligado no agent-chat (sem o bloco genérico de hipóteses) e no seletor do Clínicus", () => {
    // Prompts do chat ficam em system-prompt.ts desde 24/12/2026 (mesmo texto).
    const ac = read("supabase/functions/agent-chat/system-prompt.ts");
    expect(ac).toContain("aheTemplate === INTENSIVUS_EVOLUCAO_TEMPLATE");
    expect(ac).toContain("systemPrompt = intensivusEvolucaoPrompt(today, contextData)");
    expect(ac).toMatch(/aheTemplate !== INTENSIVUS_EVOLUCAO_TEMPLATE && !isPrimaryCareTemplate\(aheTemplate\)\) systemPrompt \+= `\n\nREGRA OBRIGATÓRIA — HIPÓTESES/);
    expect(read("src/components/AgentChat.tsx")).toContain(`{ value: "${INTENSIVUS_EVOLUCAO_TEMPLATE}", label: "Emergência · Evolução diária (Intensivus)" }`);
  });
});

describe("Intensivus no Modo Escuta", () => {
  it("é um contexto aceito, com o mesmo modelo do Clínicus e prescrição hospitalar do dia", () => {
    expect(CLINICAL_CONTEXTS).toContain(INTENSIVUS_EVOLUCAO_TEMPLATE);
    expect(parseClinicalContext(INTENSIVUS_EVOLUCAO_TEMPLATE)).toBe(INTENSIVUS_EVOLUCAO_TEMPLATE);
    expect(documentPromptFor(INTENSIVUS_EVOLUCAO_TEMPLATE, "22/12/2026")).toBe(intensivusEvolucaoPrompt("22/12/2026"));
    expect(prescriptionPromptFor(INTENSIVUS_EVOLUCAO_TEMPLATE)).toContain("EVOLUÇÃO DIÁRIA");
  });
});
