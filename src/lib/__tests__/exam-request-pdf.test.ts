import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type jsPDF from "jspdf";
import {
  doctorIssues,
  examIssues,
  isValidBirthDate,
  isValidCpf,
  isValidCrm,
  isValidUf,
  patientIssues,
} from "@/lib/officialDocument";
import { buildExamRequestPdf, buildPrescriptionPdf } from "@/lib/officialPdf";
import { filledExamRows, isBlankExamRow } from "@/lib/examRequestForm";

// Dados fictícios.
const doctor = { fullName: "Ana Souza", gender: "F", crm: "12345", crmState: "SP", address: "Rua A, 10", city: "São Paulo", state: "SP" };
const patient = { name: "Paciente Fictício", dateOfBirth: "1980-05-01", sex: "F" };
const base = {
  id: "3f2a9c1e-0000-4000-8000-000000000000",
  number: "EX-1",
  issuedAt: new Date("2026-12-15T15:00:00Z"),
  doctor,
  patient,
  signature: "manual" as const,
};

const PT_PER_MM = 72 / 25.4;
const PAGE_H_MM = 297;
const SIGNATURE_TOP_MM = PAGE_H_MM - 58;

/**
 * Texto de cada página, com a altura (mm, a partir do topo) de cada linha.
 * Lê os blocos BT…ET do jsPDF, inclusive texto de várias linhas (T* com o
 * entrelinha TL), para que nenhuma linha escape da conferência de posição.
 */
function pageTexts(doc: jsPDF): { text: string; yTop: number }[][] {
  const pages = (doc.internal as unknown as { pages: string[][] }).pages;
  const out: { text: string; yTop: number }[][] = [];
  for (let n = 1; n < pages.length; n++) {
    const ops = pages[n].join("\n");
    const lines: { text: string; yTop: number }[] = [];
    for (const block of ops.match(/BT[\s\S]*?ET/g) ?? []) {
      const td = /([\d.]+) ([\d.]+) Td/.exec(block);
      if (!td) continue;
      const leading = Number(/([\d.]+) TL/.exec(block)?.[1] ?? 0);
      let y = Number(td[2]);
      const re = /(T\*\s*)?\(((?:\\.|[^\\)])*)\) Tj/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(block))) {
        if (m[1]) y -= leading;
        lines.push({ text: m[2].replace(/\\(.)/g, "$1"), yTop: PAGE_H_MM - y / PT_PER_MM });
      }
    }
    out.push(lines);
  }
  return out;
}
const joined = (lines: { text: string }[]) => lines.map((l) => l.text).join(" | ");

describe("PDF de solicitação de exames: paginação", () => {
  it("pedido curto: 1 página, sem numeração de página", () => {
    const pdf = buildExamRequestPdf({ ...base, exams: [{ name: "Hemograma" }, { name: "TSH" }], clinicalIndication: "Fadiga" });
    expect(pdf.getNumberOfPages()).toBe(1);
    const [p1] = pageTexts(pdf);
    expect(joined(p1)).toContain("Documento n");
    expect(joined(p1)).not.toContain("Página");
  });

  it("indicação clínica longa continua na página seguinte sem invadir assinatura e rodapé", () => {
    const pdf = buildExamRequestPdf({ ...base, exams: [{ name: "Hemograma" }], clinicalIndication: "Indicação longa. ".repeat(250) });
    const pages = pageTexts(pdf);
    expect(pages.length).toBeGreaterThan(1);
    const indication = pages.flat().filter((x) => x.text.includes("Indicação longa"));
    expect(indication.length).toBeGreaterThan(40);
    for (const l of indication) {
      expect(l.yTop).toBeGreaterThan(0);
      expect(l.yTop).toBeLessThan(SIGNATURE_TOP_MM);
    }
    for (const lines of pages) expect(joined(lines)).toContain("Documento n");
    expect(joined(pages[pages.length - 1])).toContain("Hemograma");
  });

  it("várias páginas: cada uma tem cabeçalho, paciente, número do documento e 'Página n de N'", () => {
    const pdf = buildExamRequestPdf({ ...base, exams: Array.from({ length: 45 }, (_, i) => ({ name: `Exame ${i + 1}` })), clinicalIndication: "Check-up" });
    const pages = pageTexts(pdf);
    const total = pages.length;
    expect(total).toBeGreaterThanOrEqual(2);
    pages.forEach((lines, i) => {
      const t = joined(lines);
      expect(t).toContain("Ana Souza");
      expect(t).toContain("Paciente Fictício");
      expect(t).toContain("Documento n");
      expect(t).toContain(`Página ${i + 1} de ${total}`);
      if (i > 0) expect(t).toContain("(continuação)");
    });
    // Nenhum exame some e nenhum passa da área da assinatura.
    const all = pages.flat();
    for (let n = 1; n <= 45; n++) expect(all.some((l) => l.text === `${n}. Exame ${n}`)).toBe(true);
    for (const l of all.filter((x) => /^\d+\. Exame/.test(x.text))) expect(l.yTop).toBeLessThan(SIGNATURE_TOP_MM);
    // Assinatura só na última página.
    expect(joined(pages[total - 1])).toContain("Assinatura e carimbo");
    expect(joined(pages[0])).not.toContain("Assinatura e carimbo");
  });

  it("a receita continua com o mesmo número de páginas (sem mudança de comportamento)", () => {
    const rx = { ...base, patient: { name: "João", address: "Rua B, 2", city: "Campinas", state: "SP" } };
    expect(buildPrescriptionPdf({ ...rx, category: "simples", medications: [{ name: "Dipirona 1 g", dosage: "1 comprimido" }] }).getNumberOfPages()).toBe(1);
    expect(buildPrescriptionPdf({ ...rx, category: "controle_especial", medications: [{ name: "Sertralina 50 mg", dosage: "1 comprimido" }] }).getNumberOfPages()).toBe(2);
  });
});

describe("assistente: exige ao menos um exame", () => {
  it("lista vazia ou só nomes em branco bloqueia; um exame basta", () => {
    expect(examIssues([])[0]).toMatchObject({ field: "exams", blocking: true });
    expect(examIssues([{ name: "  " }])).toHaveLength(1);
    expect(examIssues([{ name: "Hemograma" }])).toHaveLength(0);
  });
});

describe("validação de formato", () => {
  const REF = new Date("2026-12-15T12:00:00");

  it("CPF: confere dígitos verificadores, ignora pontuação", () => {
    expect(isValidCpf("529.982.247-25")).toBe(true);
    expect(isValidCpf("52998224725")).toBe(true);
    expect(isValidCpf("529.982.247-24")).toBe(false);
    expect(isValidCpf("111.111.111-11")).toBe(false);
    expect(isValidCpf("123")).toBe(false);
  });

  it("data de nascimento: recusa futura, impossível e acima de 130 anos", () => {
    expect(isValidBirthDate("1980-05-01", REF)).toBe(true);
    expect(isValidBirthDate("2026-12-15", REF)).toBe(true);
    expect(isValidBirthDate("2099-01-01", REF)).toBe(false);
    expect(isValidBirthDate("2023-02-30", REF)).toBe(false);
    expect(isValidBirthDate("1850-01-01", REF)).toBe(false);
    expect(isValidBirthDate("01/05/1980", REF)).toBe(false);
  });

  it("UF: só as 27 unidades federativas", () => {
    expect(isValidUf("ma")).toBe(true);
    expect(isValidUf("DF")).toBe(true);
    expect(isValidUf("XX")).toBe(false);
    expect(isValidUf("")).toBe(false);
  });

  it("CRM: só algarismos, até 8 dígitos", () => {
    expect(isValidCrm("12345")).toBe(true);
    expect(isValidCrm("123.456")).toBe(true);
    expect(isValidCrm("CRM 12345")).toBe(false);
    expect(isValidCrm("12345-SP")).toBe(false);
    expect(isValidCrm("123456789")).toBe(false);
  });

  it("paciente: CPF e data inválidos bloqueiam; em branco continuam opcionais na solicitação de exames", () => {
    const bad = patientIssues({ name: "X", cpf: "123", dateOfBirth: "2099-01-01", state: "XX" }, "exam").filter((i) => i.blocking).map((i) => i.field);
    expect(bad).toEqual(expect.arrayContaining(["cpf", "dateOfBirth", "state"]));
    expect(patientIssues({ name: "X" }, "exam").some((i) => i.blocking)).toBe(false);
    expect(patientIssues({ name: "X", cpf: "529.982.247-25", dateOfBirth: "1980-05-01", state: "SP" }, "exam").some((i) => i.blocking)).toBe(false);
  });

  it("médico: CRM e UFs inválidos bloqueiam", () => {
    expect(doctorIssues(doctor).some((i) => i.blocking)).toBe(false);
    const fields = doctorIssues({ ...doctor, crm: "CRM 12345", crmState: "XX", state: "ZZ" }).filter((i) => i.blocking).map((i) => i.field);
    expect(fields).toEqual(expect.arrayContaining(["crm", "crmState", "state"]));
  });
});

describe("formulário de nova solicitação: linhas de exame em branco", () => {
  const blank = { name: "", type: "", instructions: "" };
  const hemo = { name: "Hemograma", type: "laboratorio", instructions: "" };

  it("linha totalmente em branco é ignorada e não bloqueia", () => {
    expect(isBlankExamRow(blank)).toBe(true);
    expect(isBlankExamRow({ ...blank, instructions: " " })).toBe(true);
    expect(filledExamRows([hemo, blank])).toEqual([{ row: hemo, position: 1 }]);
  });

  it("linha preenchida pela metade continua validada, com a posição da tela", () => {
    const half = { name: "", type: "imagem", instructions: "" };
    expect(filledExamRows([hemo, blank, half])).toEqual([
      { row: hemo, position: 1 },
      { row: half, position: 3 },
    ]);
  });

  it("só linhas em branco: nada para salvar", () => {
    expect(filledExamRows([blank, blank])).toEqual([]);
  });
});

describe("ligação das regras nas telas (leitura do código-fonte)", () => {
  const src = (p: string) => readFileSync(resolve(__dirname, "../../", p), "utf8");

  it("Nova solicitação valida e salva só as linhas preenchidas", () => {
    const page = src("pages/NewExamRequest.tsx");
    expect(page).toContain("const filled = filledExamRows(exams)");
    expect(page).toContain("exams: filledExamRows(exams).map(({ row }) => row)");
    expect(page).not.toMatch(/for \(let i = 0; i < exams\.length; i\+\+\)/);
  });

  it("o assistente do PDF exige exame na solicitação", () => {
    expect(src("components/prescriptions/OfficialPdfWizard.tsx")).toContain(": examIssues(record.exams)");
  });
});
