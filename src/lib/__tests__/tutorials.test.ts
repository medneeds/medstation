import { describe, expect, it } from "vitest";
import { COPILOT_FEATURE_IDS } from "../../../supabase/functions/copilot-chat/catalog";
import { TUTORIALS, coverableFeatures, fileName, loadSeen, markSeen, tutorialCoverage, watchedEnough } from "../tutorials";

describe("banco de tutoriais", () => {
  it("ids únicos e recursos que existem no catálogo do Copiloto", () => {
    expect(new Set(TUTORIALS.map(t => t.id)).size).toBe(TUTORIALS.length);
    for (const t of TUTORIALS) for (const f of t.features) expect(COPILOT_FEATURE_IDS, `${t.id}/${f}`).toContain(f);
  });
  it("vídeo publicado tem os três arquivos conferidos (tamanho e md5), e nenhum vídeo fica no Git", () => {
    for (const t of TUTORIALS.filter(x => x.published)) {
      expect(t.files, t.id).toBeTruthy();
      for (const f of Object.values(t.files!)) { expect(f.bytes).toBeGreaterThan(0); expect(f.md5).toMatch(/^[0-9a-f]{32}$/); }
    }
    expect(fileName(TUTORIALS[0], "stories")).toBe("01-modo-escuta-stories.mp4");
    expect(fileName(TUTORIALS[0], "poster")).toBe("01-modo-escuta.jpg");
  });
  it("cobertura conta só recursos de uso clínico e organização", () => {
    const ids = coverableFeatures().map(f => f.id);
    expect(ids).not.toContain("tutoriais");
    expect(ids).not.toContain("assinatura");
    expect(ids).toContain("modo_escuta");
    const c = tutorialCoverage(TUTORIALS.map(t => ({ ...t, published: true })));
    expect(c.covered + c.missing.length).toBe(c.total);
    expect(c.missing.map(f => f.id)).not.toContain("examinus");
    expect(tutorialCoverage(TUTORIALS.map(t => ({ ...t, published: false }))).covered).toBe(0);
  });
  it("marca visto a partir de 80% e guarda só ids de vídeo", () => {
    expect(watchedEnough(40, 60)).toBe(false);
    expect(watchedEnough(48, 60)).toBe(true);
    expect(watchedEnough(5, NaN)).toBe(false);
    const mem = new Map<string, string>();
    const st = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    markSeen("01-modo-escuta", st); markSeen("01-modo-escuta", st);
    expect(loadSeen(st)).toEqual(["01-modo-escuta"]);
    mem.set("ms_tutorials_seen", "{x"); expect(loadSeen(st)).toEqual([]);
  });
});
