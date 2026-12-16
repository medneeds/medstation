import { describe, expect, it } from "vitest";
import { ALL_ASSISTANTS } from "../discoveryPaths";
import { ASSISTANT_SEGMENTS, areaOf, hubTone, showsBottomNav } from "../navigation";

describe("navegação principal", () => {
  it("todo assistente acende a área Assistentes", () => {
    expect(ALL_ASSISTANTS.map((a) => a.url.slice(1)).sort()).toEqual([...ASSISTANT_SEGMENTS].sort());
    for (const a of ALL_ASSISTANTS) expect(areaOf(a.url)).toBe("assistentes");
  });

  it("modos, Studio e Prompteca têm a própria área", () => {
    expect(areaOf("/consultorio/historico")).toBe("modos");
    expect(areaOf("/operador/exames")).toBe("modos");
    expect(areaOf("/studio/abc")).toBe("studio");
    expect(areaOf("/prompteca")).toBe("prompteca");
    expect(areaOf("/patients/1")).toBeNull();
  });

  it("só as telas de entrada usam o fundo de luz", () => {
    expect(hubTone("/dashboard")).toBe("verde");
    expect(hubTone("/clinicus")).toBeNull();
    expect(hubTone("/")).toBeNull();
  });

  it("a barra do telefone não cobre o campo de digitação", () => {
    for (const p of ["/clinicus", "/studio/abc", "/consultorio", "/notes/1", "/prescricoes/nova"]) expect(showsBottomNav(p)).toBe(false);
    for (const p of ["/dashboard", "/prompteca", "/patients", "/prescricoes"]) expect(showsBottomNav(p)).toBe(true);
  });
});
