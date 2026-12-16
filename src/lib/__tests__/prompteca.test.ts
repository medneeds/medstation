import { describe, expect, it } from "vitest";
import { PROMPTECA_LIMITS, findPersonalData, formatRating, matchesSearch, routeDescriptionPaste, validatePromptecaDraft } from "../prompteca";
import { MAX_STUDIO_CHARS, fitStudioHistory } from "../../../supabase/functions/studio-chat/models";

const ok = {
  kind: "prompt" as const,
  title: "Evolução de enfermaria",
  description: "",
  content: "Organize a evolução em S, O, A e P sem inventar dados.",
  category: "documentacao",
};

describe("Prompteca", () => {
  it("publica um prompt completo e sem dados pessoais", () => {
    expect(validatePromptecaDraft(ok)).toEqual([]);
  });

  it("bloqueia CPF, telefone, e-mail e Cartão SUS", () => {
    expect(findPersonalData("Paciente CPF 123.456.789-09")).toEqual(["CPF"]);
    expect(findPersonalData("ligar (98) 98123-4567")).toEqual(["telefone"]);
    expect(findPersonalData("enviar para maria@gmail.com")).toEqual(["e-mail"]);
    expect(findPersonalData("CNS 898 0012 3456 7890")).toEqual(["Cartão SUS"]);
    expect(validatePromptecaDraft({ ...ok, content: ok.content + " CPF 12345678909" }).join(" ")).toContain("dados pessoais");
  });

  it("não confunde doses e valores clínicos com dados pessoais", () => {
    expect(findPersonalData("Dipirona 500 mg 6/6h, PA 120x80, Hb 10,2, K 4.5, 2026-11-09")).toEqual([]);
  });

  it("exige título e prompt com tamanho mínimo e categoria válida", () => {
    const errors = validatePromptecaDraft({ ...ok, title: "ab", content: "curto", category: "x" });
    expect(errors).toHaveLength(3);
  });

  it("mostra a nota com vírgula e nada sem avaliações", () => {
    expect(formatRating(4.666, 3)).toBe("4,7");
    expect(formatRating(0, 0)).toBe("");
  });

  it("busca sem acento e por vários termos", () => {
    const item = { title: "Evolução de UTI", description: "", content: "", author_name: "Ana Souza" };
    expect(matchesSearch(item, "evolucao ana")).toBe(true);
    expect(matchesSearch(item, "pediatria")).toBe(false);
  });

  it("um prompt no tamanho máximo cabe no Studio com os dados do caso", () => {
    expect(MAX_STUDIO_CHARS).toBeGreaterThanOrEqual(PROMPTECA_LIMITS.content + 10000);
  });

  it("prompt colado em \"Para que serve\" vai para o campo do prompt, sem corte", () => {
    const long = "x".repeat(5000);
    expect(routeDescriptionPaste("Resume a alta.", "")).toBeNull();
    expect(routeDescriptionPaste(long, "")).toEqual({ content: long });
    expect(routeDescriptionPaste(long, "já escrito")?.content).toBe(`já escrito\n\n${long}`);
  });

  it("histórico longo do Studio perde o começo, nunca a última mensagem", () => {
    const m = (role: string, n: number) => ({ role, content: "x".repeat(n) });
    const msgs = [m("user", 50), m("assistant", 50), m("user", 50), m("assistant", 50), m("user", 50)];
    expect(fitStudioHistory(msgs, 1000)).toEqual(msgs);
    expect(fitStudioHistory(msgs, 160)).toEqual(msgs.slice(2));
    expect(fitStudioHistory(msgs, 210)).toEqual(msgs.slice(2));
    expect(fitStudioHistory([m("user", 900)], 100)).toHaveLength(1);
  });
});
