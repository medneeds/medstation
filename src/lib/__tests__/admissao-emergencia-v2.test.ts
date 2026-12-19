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
    for (const t of ["Medicina de Emergência | Admissão:", "Antropometria:", "MUC (reconciliação sugerida):", "Proposto:", "4.000 caracteres", "hoje (18/12/2026)", "Glasgow", back.DATA_ALERT_MARKER]) {
      expect(p).toContain(t);
    }
    expect(p).toContain("síndrome → etiologia provável → gravidade");
    expect(p).toContain("Pareceres:");
    expect(p).toContain("Sugestões de complementação:");
    expect(p).toContain("Nunca use o alerta de dados insuficientes para casos com nota 4 ou mais.");
  });
});
