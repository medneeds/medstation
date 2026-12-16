import { describe, expect, it } from "vitest";
import { joinDraft, MAX_OPEN, splitWith, stageSlug, touchOpen, visibleSlugs } from "@/lib/assistantStage";

describe("palco dos assistentes", () => {
  it("reconhece só rotas de assistentes", () => {
    expect(stageSlug("/examinus")).toBe("examinus");
    expect(stageSlug("/prompteca")).toBeNull();
  });
  it("mostra os dois só quando o atual faz parte da divisão e a tela é larga", () => {
    expect(visibleSlugs("examinus", ["examinus", "clinicus"], true)).toHaveLength(2);
    expect(visibleSlugs("examinus", ["examinus", "clinicus"], false)).toEqual(["examinus"]);
    expect(visibleSlugs("numerus", ["examinus", "clinicus"], true)).toEqual(["numerus"]);
    expect(visibleSlugs(null, ["examinus", "clinicus"], true)).toEqual([]);
  });
  it("mantém abertos os mais recentes, com limite, sem trocar a lista à toa", () => {
    const aberto = ["examinus"];
    expect(touchOpen(aberto, ["examinus"])).toBe(aberto);
    const todos = ["a", "b", "c", "d", "e", "f", "g", "h"].reduce<string[]>((l, s) => touchOpen(l, [s]), []);
    expect(todos).toHaveLength(MAX_OPEN);
    expect(todos).toContain("h");
    expect(todos).not.toContain("a");
  });
  it("divide com o escolhido sem repetir o assistente", () => {
    const d = splitWith("examinus", null, "clinicus");
    expect([...d].sort()).toEqual(["clinicus", "examinus"]);
    const troca = splitWith("examinus", d, "numerus");
    expect([...troca].sort()).toEqual(["examinus", "numerus"]);
  });
  it("junta o texto ao rascunho sem apagar o que já estava", () => {
    expect(joinDraft("", "K 5,6")).toBe("K 5,6");
    const junto = joinDraft("Paciente 70 anos", "K 5,6");
    expect(junto.startsWith("Paciente 70 anos")).toBe(true);
    expect(junto.endsWith("K 5,6")).toBe(true);
  });
});
