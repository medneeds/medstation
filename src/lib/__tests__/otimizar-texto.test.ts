import { describe, expect, it } from "vitest";
import {
  abbreviateTitles, buildOptimizePrompt, cleanSpecialChars, isLocalOnly, isOptimizePrompt, missingValues,
} from "@/lib/otimizarTexto";

const doc = `Medicina de Emergência | Admissão: 21/12/2026

História da doença atual (HDA):
Paciente, feminino, 71 anos.

Antecedentes mórbidos pessoais (AMP): HAS.
Medicações de uso contínuo (MUC): losartana 50 mg 12/12h.
Sinais vitais (SSVV): PA 168x94 mmHg | FC 112 bpm
Exame físico (EF):
EG: REG.
Hipóteses diagnósticas (HD):
1. Síndrome cardiorrenal`;

describe("Otimizar para caber", () => {
  it("abrevia só os títulos e mantém o resto", () => {
    const out = abbreviateTitles(doc);
    for (const t of ["\nHDA:\n", "\nAMP: HAS.", "\nMUC: losartana", "\nSSVV: PA", "\nEF:\n", "\nHD:\n"]) expect(out).toContain(t);
    expect(out).toContain("Medicina de Emergência | Admissão: 21/12/2026");
    expect(out.length).toBeLessThan(doc.length);
    expect(missingValues(doc, out)).toEqual([]);
  });

  it("só títulos é local; com outras opções vai para a IA com a regra de não retirar fato", () => {
    expect(isLocalOnly(["titulos"])).toBe(true);
    expect(isLocalOnly(["titulos", "ef"])).toBe(false);
    const p = buildOptimizePrompt(["ef", "medicacoes"], 4321);
    expect(isOptimizePrompt(p)).toBe(true);
    expect(p).toContain("4.321");
    expect(p).toContain("Não retire nenhum fato");
    expect(p).toContain("Exame físico em abreviações");
    expect(p).not.toContain("Enxugue frases de ligação");
  });

  it("acusa valor perdido", () => {
    expect(missingValues("Cr 1,9 | K 5,3 | Na 133", "Cr 1,9 | Na 133")).toEqual(["5,3"]);
    expect(missingValues("furosemida 40 mg 12/12h", "furosemida 40 mg 12/12h IV")).toEqual([]);
  });

  it("troca caracteres especiais por texto simples", () => {
    expect(cleanSpecialChars("Cr 0,89 (10/08) → 1,44 (18/12)")).toBe("Cr 0,89 (10/08) > 1,44 (18/12)");
    expect(cleanSpecialChars("meta 140–180 mg/dL; Tax 38,4 °C; cabeceira 30°")).toBe("meta 140-180 mg/dL; Tax 38,4; cabeceira 30 graus");
    expect(cleanSpecialChars("diurese ≥ 0,5 mL/kg/h")).toBe("diurese maior ou igual a 0,5 mL/kg/h");
    expect(cleanSpecialChars("• item\nSepse — PAC grave")).toBe("item\nSepse, PAC grave");
  });
});
