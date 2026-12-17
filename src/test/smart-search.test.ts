import { describe, expect, it } from "vitest";
import { highlight, looseLike, rankFound, snippet, understand, type Found } from "@/lib/smartSearch";

const now = new Date(2026, 11, 16, 20);
const item = (key: string, title: string, body = "", over: Partial<Found> = {}): Found => ({ key, kind: "conversa", source: "Examinus", title, body, at: now.toISOString(), to: "/", ...over });

describe("busca inteligente", () => {
  it("entende tipo, período e termos no mesmo pedido", () => {
    const w = understand("a conversa de dor torácica de ontem", now);
    expect(w.terms).toEqual(["dor", "toracica"]);
    expect(w.kind).toBe("conversa");
    expect(w.since?.getDate()).toBe(15);
    expect(w.until?.getDate()).toBe(16);
  });
  it("aceita só o tipo, e não confunde termo clínico com tipo", () => {
    expect(understand("receitas", now)).toMatchObject({ terms: [], kind: "documento" });
    expect(understand("choque séptico", now)).toMatchObject({ terms: ["choque", "septico"], kind: null, since: null });
  });
  it("remove caracteres que quebrariam a consulta", () => {
    expect(understand("k+ (5,6)% or.id", now).terms.join("")).toMatch(/^[a-z0-9]*$/);
    expect(looseLike("toracica")).toBe("%t_r_____%");
  });
  it("exige todos os termos, ignora acento e põe título antes do texto", () => {
    const r = rankFound([item("1", "Exames", "dor torácica típica"), item("2", "Dor torácica na sala vermelha"), item("3", "Dor lombar")], understand("dor toracica", now), now.getTime());
    expect(r.map((x) => x.key)).toEqual(["2", "1"]);
  });
  it("não repete a mesma conversa achada pelo nome e pela mensagem", () => {
    expect(rankFound([item("1", "Sepse"), item("1", "Sepse", "sepse")], understand("sepse", now), now.getTime())).toHaveLength(1);
  });
  it("mostra o trecho e destaca mantendo o acento", () => {
    expect(snippet("**Paciente** com dor torácica há 2 h", ["toracica"])).toContain("torácica");
    expect(highlight("Dor torácica", ["toracica"]).find((p) => p.hit)?.text).toBe("torácica");
  });
});
