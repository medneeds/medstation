import { describe, expect, it } from "vitest";
import { selectAgentModel } from "../../../supabase/functions/agent-chat/model-routing";
import { MEDISCUSS_AUTO_MODE, MEDISCUSS_FIDELITY_RULES, detectMediscussSpecialty, mediscussSpecialtyFocus } from "../../../supabase/functions/agent-chat/mediscuss";
import { buildAgentSystemPrompt } from "../../../supabase/functions/agent-chat/system-prompt";

describe("IA de cada assistente", () => {
  it("Mediscuss usa a IA clínica", () => {
    expect(selectAgentModel({ agentType: "mediscuss" })).toEqual({ model: "openai/gpt-6.2-sol" });
    expect(selectAgentModel({ agentType: "clinicus", aheTemplate: "emergencia_admissao_v2" })).toEqual({ model: "openai/gpt-6.2-sol" });
  });
  it("evolução de UTI do Clínicus continua na IA mais forte", () => {
    expect(selectAgentModel({ agentType: "clinicus", directAHEMode: true, aheTemplate: "uti_evolucao_v2" }).model).toBe("openai/gpt-6-astra");
  });
  it("PSF do Clínicus usa a IA mais forte; SOAP segue na rápida", () => {
    expect(selectAgentModel({ agentType: "clinicus", directAHEMode: true, aheTemplate: "psf" }).model).toBe("openai/gpt-6-astra");
    expect(selectAgentModel({ agentType: "clinicus", directAHEMode: true, aheTemplate: "soap" }).model).toBe("google/gemini-3-flash-preview");
  });
  it("os demais assistentes seguem na IA rápida", () => {
    for (const agentType of ["clinicus", "examinus", "prescriptus", "legalis"]) {
      expect(selectAgentModel({ agentType }).model).toBe("google/gemini-3-flash-preview");
    }
  });
  it("KDIGO do Mediscuss segue a razão da creatinina (2,0 a 2,9 vezes = estágio 2)", () => {
    expect(MEDISCUSS_FIDELITY_RULES).toContain("2,0 a 2,9 vezes = estágio 2");
    expect(MEDISCUSS_FIDELITY_RULES).toContain("sem basal informada, não estadie");
  });
  it("Mediscuss não pode enxugar exames enviados e confere nas duas direções", () => {
    expect(MEDISCUSS_FIDELITY_RULES).toContain("Omitir o que foi enviado também é erro");
    expect(MEDISCUSS_FIDELITY_RULES).toContain("Todo exame complementar enviado");
    expect(MEDISCUSS_FIDELITY_RULES).toContain("cada dado enviado contra o texto");
  });
  it("lista da especialidade: só para as oito do seletor", () => {
    expect(mediscussSpecialtyFocus("nefrologia")).toContain("ESPECIALIDADE DO PARECER: Nefrologia");
    expect(mediscussSpecialtyFocus("nefrologia")).toContain("creatinina e ureia com datas e basal");
    expect(mediscussSpecialtyFocus("auto")).toBe("");
    expect(mediscussSpecialtyFocus(undefined)).toBe("");
  });
});

describe("Mediscuss no modo automático (decisão escrita que o modelo forte fazia sozinho)", () => {
  const prompt = (input: Partial<Parameters<typeof buildAgentSystemPrompt>[0]> & { text?: string }) =>
    buildAgentSystemPrompt({ agentType: "mediscuss", contextData: "", receitaActive: false, messages: [{ role: "user", content: input.text ?? "caso fictício" }], ...input });

  it("automático recebe a escolha de formato no fim; modo escolhido à mão não recebe", () => {
    expect(prompt({}).endsWith("sem explicar a escolha.")).toBe(true);
    expect(prompt({ mediscussMode: "auto" })).toContain(MEDISCUSS_AUTO_MODE);
    expect(prompt({ mediscussMode: "uti" })).not.toContain("MODO AUTOMÁTICO");
    expect(prompt({ mediscussMode: "uti" })).toContain("gere obrigatoriamente no formato SOLICITAÇÃO DE UTI");
  });
  it("a regra 11 vale só para parecer e não converte UTI, internação, transferência ou evolução", () => {
    expect(MEDISCUSS_FIDELITY_RULES).toContain("Esta regra vale só quando o documento é parecer");
    expect(MEDISCUSS_FIDELITY_RULES).toContain("Nunca transforme em parecer um pedido de internação, UTI, transferência, evolução ou discussão clínica");
    expect(MEDISCUSS_AUTO_MODE.indexOf("SOLICITAÇÃO DE UTI")).toBeLessThan(MEDISCUSS_AUTO_MODE.indexOf("SOLICITAÇÃO DE PARECER"));
  });
  it("detecta a especialidade citada só pelo nome da especialidade ou do especialista", () => {
    expect(detectMediscussSpecialty("Solicito parecer da Cardiologia para dor torácica")).toBe("cardiologia");
    expect(detectMediscussSpecialty("discutir com o neurocirurgião de plantão")).toBe("neurocirurgia");
    expect(detectMediscussSpecialty("parecer da neurologia, AVC")).toBe("neurologia");
    expect(detectMediscussSpecialty("avaliação da cirurgia geral")).toBe("cirurgia");
    expect(detectMediscussSpecialty("Exame neurológico sem déficit, perfil hematológico normal")).toBeUndefined();
    expect(detectMediscussSpecialty("parecer da nefrologia e da cardiologia")).toBeUndefined();
    expect(detectMediscussSpecialty(undefined)).toBeUndefined();
  });
  it("no automático, a especialidade citada traz a lista de ênfases; o seletor tem prioridade", () => {
    expect(prompt({ text: "Paciente fictício, creatinina 3,1. Solicito parecer da nefrologia." })).toContain("ESPECIALIDADE DO PARECER: Nefrologia");
    expect(prompt({ text: "Solicito parecer, caso fictício." })).not.toContain("ESPECIALIDADE DO PARECER");
    expect(prompt({ mediscussSpecialty: "ortopedia", text: "parecer da nefrologia" })).toContain("ESPECIALIDADE DO PARECER: Ortopedia");
  });
});
