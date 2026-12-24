import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { buildAgentSystemPrompt } from "../../../supabase/functions/agent-chat/system-prompt";
import {
  CLINICUS_TEMPLATES, ESCUTA_CONTEXT_LABELS, LEGALIS_MODES, LEGALIS_SCENARIOS, LEGALIS_TOPICS, MEDISCUSS_MODES,
  PROMPT_ENTRIES, agentInputFor,
} from "../../../supabase/functions/admin-prompts/catalog";
import { MEDISCUSS_SPECIALTY_FOCUS } from "../../../supabase/functions/agent-chat/mediscuss";
import { CLINICAL_CONTEXTS } from "../../../supabase/functions/structure-anamnesis/clinical-context";
import { DEV_DOCS, SOURCE_PROMPTS } from "../../../supabase/functions/admin-prompts/generated";
import { answer, parsePromptsRequest, search } from "../../../supabase/functions/admin-prompts/api";
import { OUT, renderGenerated } from "../../../ops/prompt-catalog.mjs";

const ROOT = join(__dirname, "../../..");
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const golden: Record<string, string> = JSON.parse(read("src/lib/__tests__/__fixtures__/agent-prompts.sha256.json"));
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/** Valores { value: "..." } de uma lista const do AgentChat, sem o "auto". */
function appValues(listName: string): string[] {
  const src = read("src/components/AgentChat.tsx");
  const start = src.indexOf(`const ${listName} = [`);
  expect(start, listName).toBeGreaterThan(-1);
  const body = src.slice(start, src.indexOf("]", start));
  return [...body.matchAll(/value: "([a-z_0-9]+)"/g)].map((m) => m[1]).filter((v) => v !== "auto");
}

describe("prompts dos assistentes do chat: mesmo texto de antes da Central", () => {
  // As impressões foram geradas do bloco original de agent-chat/index.ts (antes de 24/12/2026).
  it("cada variação do catálogo dá exatamente o texto original", () => {
    let n = 0;
    for (const e of PROMPT_ENTRIES.filter((x) => x.group === "assistentes")) {
      const agentType = e.id.split(":")[1];
      for (const v of e.variants) {
        const key = `${agentType}/${v.id}`;
        expect(golden[key], key).toBeDefined();
        expect(sha(buildAgentSystemPrompt(agentInputFor(agentType, v))), key).toBe(golden[key]);
        n++;
      }
    }
    expect(n).toBe(Object.keys(golden).length);
  });

  it("o chat monta o prompt pelo módulo e mantém a blindagem antes dele", () => {
    const idx = read("supabase/functions/agent-chat/index.ts");
    expect(idx).toContain("let systemPrompt = buildAgentSystemPrompt({");
    expect(idx).toContain("systemPrompt = PROMPT_SHIELD_PREAMBLE + systemPrompt;");
    expect(idx).not.toContain("const agentPrompts");
    expect(idx.indexOf("buildAgentSystemPrompt({")).toBeLessThan(idx.indexOf("PROMPT_SHIELD_PREAMBLE + systemPrompt"));
  });
});

describe("catálogo da Central de prompts", () => {
  it("ids únicos e toda variação com texto", () => {
    const ids = PROMPT_ENTRIES.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of PROMPT_ENTRIES) {
      const vids = e.variants.map((v) => v.id);
      expect(new Set(vids).size, e.id).toBe(vids.length);
      for (const v of e.variants) expect(e.render(v.id).trim().length, `${e.id}/${v.id}`).toBeGreaterThan(10);
      expect(e.modelFor(e.variants[0].id), e.id).toBeTruthy();
    }
  });

  it("opções iguais às do app (modelos do Clínicus, Mediscuss, Legalis) e aos contextos do Modo Escuta", () => {
    expect(CLINICUS_TEMPLATES.map(([v]) => v)).toEqual(appValues("CLINICUS_CONTEXTS"));
    expect(MEDISCUSS_MODES.map(([v]) => v)).toEqual(appValues("MEDISCUSS_MODES"));
    expect(Object.keys(MEDISCUSS_SPECIALTY_FOCUS).sort()).toEqual(appValues("MEDISCUSS_SPECIALTIES").sort());
    expect(LEGALIS_MODES.map(([v]) => v)).toEqual(appValues("LEGALIS_MODES"));
    expect(LEGALIS_SCENARIOS.map(([v]) => v)).toEqual(appValues("LEGALIS_SCENARIOS"));
    expect(LEGALIS_TOPICS.map(([v]) => v)).toEqual(appValues("LEGALIS_TOPICS"));
    expect(Object.keys(ESCUTA_CONTEXT_LABELS).sort()).toEqual([...CLINICAL_CONTEXTS].sort());
  });

  it("a prescrição hospitalar do Modo Escuta aparece com a seção DIETA", () => {
    const e = PROMPT_ENTRIES.find((x) => x.id === "escuta:prescricao")!;
    expect(e.render("enfermaria")).toContain("\nDIETA\n");
    expect(e.render("consultorio")).not.toContain("\nDIETA\n");
  });
});

describe("textos do código e orientações (arquivo gerado)", () => {
  it("está atualizado: rode `node ops/prompt-catalog.mjs` se este teste falhar", () => {
    expect(readFileSync(OUT, "utf8")).toBe(renderGenerated());
  });

  it("toda função que conversa com a IA tem prompt na Central", () => {
    const fnDir = join(ROOT, "supabase/functions");
    const callsAI = (dir: string) => readdirSync(dir).some((f) => f.endsWith(".ts") && /role:\s*["']system["']|openRouterChat|openRouterText/.test(readFileSync(join(dir, f), "utf8")));
    const covered = new Set(SOURCE_PROMPTS.map((p) => p.fn));
    const noPrompt = new Set(["ai-balance-check", "_shared", "admin-prompts"]); // ai-balance-check só lê o saldo
    const missing = readdirSync(fnDir)
      .filter((d) => statSync(join(fnDir, d)).isDirectory() && !noPrompt.has(d) && callsAI(join(fnDir, d)))
      .filter((d) => !covered.has(d));
    expect(missing).toEqual([]);
  });

  it("traz as orientações de todos os AGENTS.md e CLAUDE.md do repositório", () => {
    const paths = new Set(DEV_DOCS.map((d) => d.path));
    for (const p of ["AGENTS.md", "supabase/functions/AGENTS.md", "supabase/functions/agent-chat/AGENTS.md", "supabase/functions/structure-anamnesis/AGENTS.md", "remotion/CLAUDE.md"]) {
      expect(paths.has(p), p).toBe(true);
    }
  });

  it("não leva segredo (chave, token, senha) para o painel", () => {
    const all = [...SOURCE_PROMPTS.map((p) => p.text), ...DEV_DOCS.map((d) => d.text)].join("\n");
    expect(all).not.toMatch(/sk-or-v1-[A-Za-z0-9]{10,}|sk-[A-Za-z0-9]{32,}|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|re_[A-Za-z0-9]{20,}/);
    expect(all).not.toMatch(/^[A-Z_]*(KEY|TOKEN|SECRET|PASSWORD)=[^\s$"'{][^\s]{8,}$/m);
  });
});

describe("respostas da função admin-prompts", () => {
  it("aceita só pedidos conhecidos", () => {
    expect(parsePromptsRequest({ action: "list" })).toEqual({ action: "list" });
    expect(parsePromptsRequest({ action: "search", q: " d " })).toBeNull();
    expect(parsePromptsRequest({ action: "entry" })).toBeNull();
    expect(parsePromptsRequest({ action: "apagar", id: "x" })).toBeNull();
    expect(parsePromptsRequest(null)).toBeNull();
  });

  it("lista sem texto, abre o texto sob pedido e busca em tudo", () => {
    const list = answer({ action: "list" }) as { totals: { assembled: number; source: number; docs: number }; source: Array<{ items: Array<Record<string, unknown>> }> };
    expect(list.totals.assembled).toBeGreaterThan(100);
    expect(list.source.every((g) => g.items.every((i) => !("text" in i)))).toBe(true);
    const entry = answer({ action: "entry", id: "agente:prescriptus", variant: "receita" }) as { text: string; model: string };
    expect(entry.text).toContain("PRESCRIPTUS");
    expect(answer({ action: "entry", id: "nao-existe" })).toBeNull();
    const hits = search("dieta");
    expect(hits.some((h) => h.kind === "montado" && h.id === "escuta:prescricao")).toBe(true);
    expect(hits.some((h) => h.kind === "dev" && h.id === "AGENTS.md")).toBe(true);
  });
});

describe("acesso: só admin, e o texto nunca vai no pacote do site", () => {
  it("rota e menu exigem admin; a função confere o papel admin no servidor", () => {
    const app = read("src/App.tsx");
    expect(app).toMatch(/path="prompts" element={<AdminRoute requireAdmin><AdminPrompts \/><\/AdminRoute>}/);
    expect(read("src/pages/admin/AdminLayout.tsx")).toMatch(/to: "\/admin\/prompts".*adminOnly: true/);
    const fn = read("supabase/functions/admin-prompts/index.ts");
    expect(fn).toContain('_role: "admin"');
    expect(fn).not.toContain('"support"');
  });

  it("nenhum arquivo do site importa o catálogo ou os textos gerados", () => {
    const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) return f === "__tests__" ? [] : walk(p);
      return /\.(ts|tsx)$/.test(f) ? [p] : [];
    });
    const offenders = walk(join(ROOT, "src")).filter((p) => /admin-prompts\/|agent-chat\/system-prompt|ops\/prompt-catalog/.test(readFileSync(p, "utf8")));
    expect(offenders).toEqual([]);
  });
});

describe("destaques da tela (src/lib/adminPrompts.ts)", () => {
  it("marca dados do atendimento, partes do código e o termo buscado sem acento", async () => {
    const { splitPromptText, repoLink } = await import("../adminPrompts");
    const pieces = splitPromptText("DIETA: ⟦data⟧ e ${today} — Dieta branda", "dieta");
    expect(pieces.filter((p) => p.kind === "hit").map((p) => p.text)).toEqual(["DIETA", "Dieta"]);
    expect(pieces.find((p) => p.kind === "mark")?.text).toBe("⟦data⟧");
    expect(pieces.find((p) => p.kind === "code")?.text).toBe("${today}");
    expect(pieces.map((p) => p.text).join("")).toBe("DIETA: ⟦data⟧ e ${today} — Dieta branda");
    expect(repoLink("(fora do repositório)")).toBeNull();
    expect(repoLink("AGENTS.md", 3)).toMatch(/blob\/medstation-new\/AGENTS\.md#L3$/);
  });
});
