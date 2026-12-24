import { afterEach, describe, expect, it, vi } from "vitest";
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
import { makePromptsHandler, type PromptsDeps } from "../../../supabase/functions/admin-prompts/handler";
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

  // Sem data injetada (como no chat): relógio simulado em duas datas e na virada do dia em Brasília.
  // As impressões vieram do código ORIGINAL rodando nesses mesmos instantes.
  describe("data do dia no chat (nada congelado)", () => {
    const goldenDatas: Record<string, string> = JSON.parse(read("src/lib/__tests__/__fixtures__/agent-prompts-datas.sha256.json"));
    const INSTANTES = ["2026-12-24T15:00:00Z", "2027-03-10T12:30:00Z", "2026-12-25T02:59:59Z", "2026-12-25T03:00:00Z"];
    afterEach(() => vi.useRealTimers());
    const semData = (agentType: string, v: { id: string; label: string }) => {
      // Mesma entrada usada ao gerar as impressões do código original: sem data e com este marcador de caso.
      const { today: _t, utiRefDate: _u, ...input } = agentInputFor(agentType, v);
      return { ...input, contextData: "⟦contexto⟧" };
    };
    const assistentes = () => PROMPT_ENTRIES.filter((x) => x.group === "assistentes").flatMap((e) => e.variants.map((v) => ({ agentType: e.id.split(":")[1], v })));

    it("cada variação, sem data passada, dá o texto do código original em 4 instantes", () => {
      let n = 0;
      for (const t of INSTANTES) {
        vi.useFakeTimers(); vi.setSystemTime(new Date(t));
        for (const { agentType, v } of assistentes()) {
          const key = `${t}|${agentType}/${v.id}`;
          expect(sha(buildAgentSystemPrompt(semData(agentType, v))), key).toBe(goldenDatas[key]);
          n++;
        }
        vi.useRealTimers();
      }
      expect(n).toBe(Object.keys(goldenDatas).length);
    });

    it("na meia-noite de Brasília a data muda de 24 para 25/12 nos textos que a usam", () => {
      const at = (t: string) => { vi.useFakeTimers(); vi.setSystemTime(new Date(t)); const out = new Map(assistentes().map(({ agentType, v }) => [`${agentType}/${v.id}`, buildAgentSystemPrompt(semData(agentType, v))])); vi.useRealTimers(); return out; };
      const antes = at("2026-12-25T02:59:59Z"), depois = at("2026-12-25T03:00:00Z");
      const comData = [...antes.keys()].filter((k) => antes.get(k) !== depois.get(k));
      expect(comData.length).toBeGreaterThan(0);
      for (const k of comData) {
        expect(antes.get(k), k).toContain("24/12/2026");
        expect(depois.get(k), k).toContain("25/12/2026");
        expect(depois.get(k), k).not.toContain("24/12/2026");
      }
    });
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

  it("não leva segredo (chave, token, senha) para o painel: textos gerados, montados e respostas", () => {
    const montados = PROMPT_ENTRIES.flatMap((e) => e.variants.map((v) => e.render(v.id)));
    const respostas = [answer({ action: "list" }), ...DEV_DOCS.map((d) => answer({ action: "doc", id: d.id })), ...SOURCE_PROMPTS.map((p) => answer({ action: "source", id: p.id }))].map((r) => JSON.stringify(r));
    const all = [...SOURCE_PROMPTS.map((p) => p.text), ...DEV_DOCS.map((d) => d.text), ...montados, ...respostas].join("\n");
    // Só o nome do padrão aparece numa falha, nunca o valor.
    const patterns: Record<string, RegExp> = {
      openrouter: /sk-or-v1-[A-Za-z0-9]{10,}/, openai: /sk-(proj-)?[A-Za-z0-9_-]{32,}/, stripe: /(sk|rk)_(live|test)_[A-Za-z0-9]{10,}/,
      stripeWebhook: /whsec_[A-Za-z0-9]{10,}/, jwt: /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/, privateKey: /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
      resend: /\bre_[A-Za-z0-9]{20,}/, github: /\b(ghp|gho|ghs)_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}/, aws: /\bAKIA[0-9A-Z]{16}\b/,
      slack: /\bxox[abps]-[A-Za-z0-9-]{10,}/, urlComSenha: /\b(postgres(ql)?|mysql|redis|https?):\/\/[^\s:@/]+:[^\s@/<]{6,}@/,
      atribuicao: /^\s*(export\s+)?[A-Z_]*(KEY|TOKEN|SECRET|PASSWORD)\s*=\s*["']?[A-Za-z0-9_\-./+]{16,}/m,
    };
    const found = Object.entries(patterns).filter(([, re]) => re.test(all)).map(([n]) => n);
    expect(found).toEqual([]);
  });

  it("o acréscimo de data e especialidade do Modo Escuta é o mesmo do servidor", () => {
    const sa = read("supabase/functions/structure-anamnesis/index.ts");
    expect(sa.match(/\\n\\nDATA DE HOJE \(Brasília\): \$\{today\}\./g)?.length).toBe(2);
    expect(sa.match(/\\n\\nESPECIALIDADE DO ATENDIMENTO: \$\{specialtyRaw\}\./g)?.length).toBe(2);
    expect(sa).toContain("documentPromptFor(clinicalContext, today)");
    expect(sa).toContain("prescriptionPromptFor(clinicalContext)");
  });

  it("o chat passa ao montador todos os campos que o prompt usa", () => {
    const sp = read("supabase/functions/agent-chat/system-prompt.ts");
    // Campos que o montador realmente lê (desestruturação no começo de buildAgentSystemPrompt).
    const destr = sp.match(/const \{ ([^}]+) \} = input;/)![1];
    const fields = destr.split(",").map((f) => f.trim()).filter(Boolean);
    const idx = read("supabase/functions/agent-chat/index.ts");
    const call = idx.slice(idx.indexOf("buildAgentSystemPrompt({"), idx.indexOf("});", idx.indexOf("buildAgentSystemPrompt({")));
    expect(fields.length).toBeGreaterThan(20);
    expect(fields.filter((f) => !new RegExp(`\\b${f}\\b`).test(call))).toEqual([]);
    expect(call).not.toMatch(/\btoday\b|\butiRefDate\b/); // em produção a data é sempre a do dia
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

describe("autorização no servidor (handler.ts usado pela função real)", () => {
  type Role = "admin" | "support" | "user";
  const tokens: Record<string, { id: string; roles: Role[] }> = {
    "tok-admin": { id: "u-admin", roles: ["admin"] },
    "tok-suporte": { id: "u-suporte", roles: ["support"] },
    "tok-medico": { id: "u-medico", roles: ["user"] },
    "tok-erro-papel": { id: "u-erro", roles: [] },
  };
  function setup(over: Partial<PromptsDeps> = {}) {
    const audits: unknown[] = [];
    const roleChecks: string[] = [];
    const deps: PromptsDeps = {
      getUserId: async (t) => tokens[t]?.id ?? null,
      // Igual à has_role do banco: papel exato, nada de "suporte vale admin".
      isAdmin: async (id) => {
        roleChecks.push(id);
        if (id === "u-erro") throw new Error("banco fora do ar");
        return Object.values(tokens).some((u) => u.id === id && u.roles.includes("admin"));
      },
      audit: async (row) => { audits.push(row); },
      ...over,
    };
    return { handler: makePromptsHandler(deps), audits, roleChecks };
  }
  const call = (h: (r: Request) => Promise<Response>, body: unknown, token?: string, method = "POST") =>
    h(new Request("https://x/functions/v1/admin-prompts", {
      method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: method === "POST" ? JSON.stringify(body) : undefined,
    }));

  it("nega sem login, com token inválido, para suporte, médico e quando o papel não pode ser lido", async () => {
    const cases: Array<[string | undefined, number]> = [[undefined, 401], ["", 401], ["tok-falso", 401], ["tok-suporte", 403], ["tok-medico", 403], ["tok-erro-papel", 403]];
    for (const [tok, status] of cases) {
      const { handler, audits } = setup();
      for (const body of [{ action: "list" }, { action: "entry", id: "agente:clinicus" }, { action: "doc", id: "AGENTS.md" }, { action: "search", q: "dieta" }]) {
        const r = await call(handler, body, tok);
        expect(r.status, `${tok}/${body.action}`).toBe(status);
        const text = await r.text();
        expect(text).not.toMatch(/Clínicus|PRESCRIPTUS|AGENTS|dieta/i); // nenhum conteúdo vaza na negação
      }
      expect(audits).toEqual([]);
    }
  });

  it("papel só conta se o banco disser exatamente true", async () => {
    for (const v of [1, "true", {}, null, undefined] as unknown[]) {
      const { handler } = setup({ isAdmin: async () => v as boolean });
      expect((await call(handler, { action: "list" }, "tok-admin")).status).toBe(403);
    }
  });

  it("identidade vem só do token: campos do corpo não trocam o usuário nem o papel", async () => {
    const { handler, audits, roleChecks } = setup();
    const r = await call(handler, { action: "list", admin_id: "u-admin", user_id: "u-admin", role: "admin", isAdmin: true }, "tok-suporte");
    expect(r.status).toBe(403);
    expect(roleChecks).toEqual(["u-suporte"]);
    expect(audits).toEqual([]);
  });

  it("admin abre, busca e fica registrado no audit_log com o próprio id", async () => {
    const { handler, audits } = setup();
    const list = await call(handler, { action: "list", admin_id: "outra-pessoa" }, "tok-admin");
    expect(list.status).toBe(200);
    expect(list.headers.get("Cache-Control")).toBe("no-store");
    expect((await call(handler, { action: "search", q: "dieta" }, "tok-admin")).status).toBe(200);
    const entry = await call(handler, { action: "entry", id: "agente:prescriptus" }, "tok-admin");
    expect((await entry.json()).text).toContain("PRESCRIPTUS");
    expect(audits).toEqual([
      { admin_id: "u-admin", action: "prompts_view", target_user_id: null, metadata: {} },
      { admin_id: "u-admin", action: "prompts_search", target_user_id: null, metadata: { q: "dieta" } },
    ]);
    expect((await call(handler, { action: "apagar" }, "tok-admin")).status).toBe(400);
    expect((await call(handler, null, "tok-admin", "GET")).status).toBe(405);
  });

  it("a função publicada usa este handler, com getUser pelo token e has_role admin no servidor", () => {
    const idx = read("supabase/functions/admin-prompts/index.ts");
    expect(idx).toContain("serve(makePromptsHandler({");
    expect(idx).toContain("admin.auth.getUser(token)");
    expect(idx).toContain('admin.rpc("has_role", { _user_id: userId, _role: "admin" })');
    expect(idx).toContain("return !error && data === true;");
    expect(idx).toContain('Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")');
    expect(idx).not.toMatch(/req\.json|support/);
    expect(read("supabase/schema.sql")).toMatch(/FUNCTION public\.has_role[\s\S]{0,250}role = _role/);
  });
});

describe("acesso: só admin, e o texto nunca vai no pacote do site", () => {
  it("rota e menu exigem admin; a função confere o papel admin no servidor", () => {
    const app = read("src/App.tsx");
    expect(app).toMatch(/path="prompts" element={<AdminRoute requireAdmin><AdminPrompts \/><\/AdminRoute>}/);
    expect(read("src/pages/admin/AdminLayout.tsx")).toMatch(/to: "\/admin\/prompts".*adminOnly: true/);
    const fn = read("supabase/functions/admin-prompts/index.ts") + read("supabase/functions/admin-prompts/handler.ts");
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
