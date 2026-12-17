import { describe, expect, it } from "vitest";
import { getAgentGreeting, getAgentSuggestions } from "../agentIntro";
import { ALL_ASSISTANTS } from "../discoveryPaths";
import { ASSISTANT_SEGMENTS, areaOf, sideMenuOf, hubTone, showsBottomNav, toneOf } from "../navigation";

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
    expect(areaOf("/patients/1")).toBe("acervo");
    expect(areaOf("/prescricoes/nova")).toBe("acervo");
    expect(areaOf("/settings")).toBeNull();
  });

  it("o menu lateral acompanha a área e, nos modos, o modo aberto", () => {
    expect(sideMenuOf("/clinicus")).toBe("assistentes");
    expect(sideMenuOf("/modos")).toBe("modos");
    expect(sideMenuOf("/rotina/round/1")).toBe("rotina");
    expect(sideMenuOf("/consultorio")).toBe("consultorio");
    expect(sideMenuOf("/operador/exames")).toBe("operador");
    expect(sideMenuOf("/notes/1")).toBe("acervo");
    expect(sideMenuOf("/settings")).toBe("inicio");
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

describe("cor de cada área", () => {
  it("menu lateral e fundo usam a mesma cor da área aberta", () => {
    for (const p of ["/studio", "/studio/abc", "/studio/assistente/novo"]) expect(toneOf(p)).toBe("indigo");
    for (const p of ["/prompteca", "/assistentes", ...ASSISTANT_SEGMENTS.map((s) => `/${s}`)]) expect(toneOf(p)).toBe("agua");
    expect(toneOf("/consultorio/historico")).toBe("azul");
    expect(toneOf("/operador/exames")).toBe("ambar");
    for (const p of ["/dashboard", "/rotina", "/patients/1"]) expect(toneOf(p)).toBe("verde");
  });
});

describe("abertura dos assistentes", () => {
  it("todo assistente e o Operador têm apresentação própria e quatro sugestões", () => {
    for (const id of [...ASSISTANT_SEGMENTS, "operador"]) {
      const s = getAgentSuggestions(id);
      expect([id, s.length, new Set(s.map((x) => x.text)).size]).toEqual([id, 4, 4]);
      expect(getAgentGreeting(id, "X").title).not.toContain("X a postos");
    }
  });
});
