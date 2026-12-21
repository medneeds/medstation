import { describe, expect, it } from "vitest";
import * as front from "@/lib/admissaoEmergenciaV2";
import * as back from "../../../supabase/functions/_shared/admissao-emergencia-v2";

describe("Admissão Emergência 2.0", () => {
  it("frontend e funções usam o mesmo marcador e o mesmo template", () => {
    expect(front.DATA_ALERT_MARKER).toBe(back.DATA_ALERT_MARKER);
    expect(front.ADMISSAO_EMERGENCIA_V2_TEMPLATE).toBe(back.ADMISSAO_EMERGENCIA_V2_TEMPLATE);
  });

  it("separa o alerta de dados pobres do documento", () => {
    const text = `Medicina de Emergência | Admissão:\n\nHDA:\nDor.\n${back.DATA_ALERT_MARKER}\nAtenção: dados insuficientes.`;
    expect(front.splitDataAlert(text)).toEqual({ document: "Medicina de Emergência | Admissão:\n\nHDA:\nDor.", alert: "Atenção: dados insuficientes." });
    expect(front.splitDataAlert(text)).toEqual(back.splitDataAlert(text));
    expect(front.splitDataAlert("só documento")).toEqual({ document: "só documento", alert: "" });
  });

  it("o prompt cobre o que o Artur aprovou", () => {
    const p = back.admissaoEmergenciaV2Prompt("18/12/2026");
    for (const t of ["Medicina de Emergência | Admissão:", "Antropometria:", "Reconciliação sugerida:", "Sugestão:", "Curva de", "5.500 caracteres", "(18/12/2026)", "Glasgow", back.DATA_ALERT_MARKER]) {
      expect(p).toContain(t);
    }
    expect(p).toContain("síndrome e etiologia provável → gravidade");
    expect(p).toContain("Pareceres:");
    expect(p).toContain("Sugestões de complementação:");
    expect(p).toContain("Nunca use o alerta de dados insuficientes com nota 4 ou mais.");
  });

  it("exames complementares: nada é cortado para caber e todo exame entra com valor (21/12/2026)", () => {
    const p = back.admissaoEmergenciaV2Prompt("21/12/2026");
    // A regra antiga mandava cortar os exames primeiro.
    expect(p).not.toMatch(/enxugue primeiro exames/i);
    expect(p).not.toContain("exames principais");
    expect(p).toContain("nunca retire exame nem valor de exame");
    expect(p).toContain("todo exame complementar do relato entra neste bloco, sem exceção");
    expect(p).toContain("Leitura:");
    expect(p).toContain("Todo exame alterado do bloco Exames tem ao menos uma ação correspondente no plano");
    expect(p).toContain("cada dado do relato contra o texto");
  });

  it("as travas dos exames ficam no fim do prompt, depois do exemplo", () => {
    const p = back.admissaoEmergenciaV2Prompt("21/12/2026");
    const example = p.indexOf("EXEMPLO DE SAÍDA APROVADO");
    const locks = p.indexOf("TRAVAS DOS EXAMES COMPLEMENTARES");
    expect(example).toBeGreaterThan(-1);
    expect(locks).toBeGreaterThan(example);
    expect(p.trimEnd().endsWith(back.ADMISSAO_EXAMES_TRAVAS)).toBe(true);
    for (const t of ["Omitir o que foi enviado também é erro", "sem alterações relevantes", "solicitado, aguarda", "duas direções"]) {
      expect(back.ADMISSAO_EXAMES_TRAVAS).toContain(t);
    }
  });

  it("o exemplo aprovado mostra a linha de leitura dos exames", () => {
    const p = back.admissaoEmergenciaV2Prompt("21/12/2026");
    expect(p).toMatch(/\nLeitura: leucocitose neutrofílica[^\n]+\n/);
  });
});

