import { describe, expect, it } from "vitest";
import { ADMISSION_DIET_RULE, DIET_NOT_DEFINED, PRESCRIPTION_DIET_SECTION } from "../../../supabase/functions/_shared/diet-standard";
import { HOSPITAL_PRESCRIPTION_CONTEXTS, NO_PRESCRIPTION, prescriptionPromptFor } from "../../../supabase/functions/structure-anamnesis/prescription";
import { admissaoEmergenciaV2Prompt } from "../../../supabase/functions/_shared/admissao-emergencia-v2";

describe("padrão do descritivo de dieta (23/12/2026)", () => {
  it("prescrição hospitalar do Modo Escuta tem a seção DIETA antes do receituário", () => {
    for (const ctx of HOSPITAL_PRESCRIPTION_CONTEXTS) {
      const p = prescriptionPromptFor(ctx);
      expect(p).toContain(PRESCRIPTION_DIET_SECTION);
      expect(p.indexOf("\nDIETA\n")).toBeLessThan(p.indexOf("\nRECEITUÁRIO\n"));
      expect(p).not.toContain(`responda exatamente: ${NO_PRESCRIPTION}`);
    }
  });

  it("consultório, PSF e SOAP seguem sem seção de dieta", () => {
    for (const ctx of ["consultorio", "psf", "soap", "emergencia_rapida"]) {
      expect(prescriptionPromptFor(ctx)).not.toContain(PRESCRIPTION_DIET_SECTION);
    }
  });

  it("dieta nunca fica em branco nem é inventada, sempre com via e sem contas", () => {
    expect(PRESCRIPTION_DIET_SECTION).toContain(DIET_NOT_DEFINED);
    expect(PRESCRIPTION_DIET_SECTION).toContain('inclusive "por via oral"');
    expect(PRESCRIPTION_DIET_SECTION).toContain("Não faça contas");
    expect(PRESCRIPTION_DIET_SECTION).toContain("não entram em EVIDÊNCIAS CIENTÍFICAS");
  });

  it("Admissão 2.0 abre o plano com a dieta e respeita os caracteres proibidos", () => {
    const p = admissaoEmergenciaV2Prompt("23/12/2026");
    expect(p).toContain(ADMISSION_DIET_RULE);
    expect(ADMISSION_DIET_RULE).not.toMatch(/[—–→←↑↓≥≤±°•]/);
    expect(p).toContain("Plano terapêutico:\nDieta: zero até melhora do nível de consciência.");
  });
});
