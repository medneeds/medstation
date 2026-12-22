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

  it("o prompt cobre o que o Artur aprovou (revisão de 22/12/2026)", () => {
    const p = back.admissaoEmergenciaV2Prompt("22/12/2026");
    for (const t of [
      "Medicina de Emergência | Admissão:", "História da doença atual (HDA):", "Antecedentes mórbidos pessoais (AMP):",
      "Medicações de uso contínuo (MUC):", "Sinais vitais (SSVV):", "Exame físico (EF):", "Hipóteses diagnósticas (HD):",
      "Diagnósticos ativos:", "Pareceres e avaliações:", "Impressão clínica:", "Antropometria:", "Reconciliação sugerida:",
      "Sugestão:", "4.000 caracteres", "(22/12/2026)", "Glasgow", "EG, ACV, AR, ABD, NEURO, EXT", back.DATA_ALERT_MARKER,
      "Sugestões de complementação:", "Nunca use o alerta de dados insuficientes com nota 4 ou mais.",
    ]) {
      expect(p).toContain(t);
    }
    expect(p).toContain('nunca "Paciente do sexo"');
    expect(p).toContain("só as iniciais");
    expect(p).toContain('Nunca escreva "horário não informado"');
    expect(p).toContain("Nunca sugira reposição ou correção de Na ou K baseada só na gasometria");
    expect(p).toContain('sem "(HD)" nos itens');
  });

  it("exames: nada é cortado para caber e não há mais linha de leitura", () => {
    const p = back.admissaoEmergenciaV2Prompt("22/12/2026");
    expect(p).not.toMatch(/enxugue primeiro exames/i);
    expect(p).toContain("todo exame complementar do relato entra neste bloco, sem exceção");
    expect(p).toContain('Não escreva linha de interpretação ("Leitura:")');
    expect(p).not.toMatch(/\nLeitura: /);
    expect(p).toContain("cada dado do relato contra o texto");
  });

  it("as travas dos exames ficam no fim do prompt, depois do exemplo", () => {
    for (const p of [back.admissaoEmergenciaV2Prompt("22/12/2026"), back.admissaoEnfermariaPrompt("22/12/2026")]) {
      const example = p.indexOf("EXEMPLO DE SAÍDA APROVADO");
      const locks = p.indexOf("TRAVAS DOS EXAMES COMPLEMENTARES");
      expect(example).toBeGreaterThan(-1);
      expect(locks).toBeGreaterThan(example);
      expect(p.trimEnd().endsWith(back.ADMISSAO_EXAMES_TRAVAS)).toBe(true);
    }
    for (const t of ["Omitir o que foi enviado também é erro", "sem alterações relevantes", "solicitado, aguarda", "duas direções"]) {
      expect(back.ADMISSAO_EXAMES_TRAVAS).toContain(t);
    }
  });

  it("enfermaria abre com o próprio cabeçalho, nunca direto na HDA", () => {
    const p = back.admissaoEnfermariaPrompt("22/12/2026");
    expect(p).toContain("Enfermaria | Admissão:");
    expect(p).toContain('nunca comece direto pela HDA');
    expect(p).toContain("admitido(a) na enfermaria");
    expect(p).not.toContain("Medicina de Emergência | Admissão:");
    const ex = p.slice(p.indexOf("EXEMPLO DE SAÍDA APROVADO"));
    expect(ex).toMatch(/\n\nEnfermaria \| Admissão: \d{2}\/\d{2}\/\d{4}\n\nHistória da doença atual \(HDA\):/);
    expect(ex).toContain("Osteomuscular:");
  });

  it("os exemplos aprovados não têm caracteres especiais nem o padrão antigo", () => {
    for (const p of [back.admissaoEmergenciaV2Prompt("22/12/2026"), back.admissaoEnfermariaPrompt("22/12/2026")]) {
      const ex = p.slice(p.indexOf("EXEMPLO DE SAÍDA APROVADO"), p.indexOf("TRAVAS DOS EXAMES"));
      expect(ex).not.toMatch(/[→≥≤•–—°]/);
      expect(ex).not.toContain("Paciente do sexo");
      expect(ex).not.toMatch(/\d\. .*\(HD\)$/m);
      expect(ex.length).toBeLessThan(4200);
    }
  });
});
