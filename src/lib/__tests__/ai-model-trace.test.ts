import { readdirSync, readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Toda função que chama o OpenRouter e registra uso precisa gravar o modelo que
// respondeu (servedModel), não o que foi pedido: a reserva pode ter assumido.
const ROOT = "supabase/functions";
// Já gravam o modelo que o cliente devolve (openRouterChat/openRouterText), não o pedido.
const USES_RETURNED_MODEL = ["agent-chat", "round-structure", "studio-chat"];
const files = readdirSync(ROOT)
  .map((d) => `${ROOT}/${d}/index.ts`)
  .filter((f) => existsSync(f))
  .filter((f) => {
    const s = readFileSync(f, "utf8");
    return /openRouter(Fetch|Chat)\(/.test(s) && s.includes("logAIUsage") && !USES_RETURNED_MODEL.some((d) => f.includes(`/${d}/`));
  });

function logCalls(source: string): string[] {
  return [...source.matchAll(/(?:void logAIUsage|teeStreamWithUsage)\(/g)].map((m) => {
    let i = m.index! + m[0].length;
    for (let depth = 1; depth; i++) depth += source[i] === "(" ? 1 : source[i] === ")" ? -1 : 0;
    return source.slice(m.index!, i);
  });
}

describe("registro do modelo de IA que respondeu", () => {
  it("encontra as funções com registro de uso", () => expect(files.length).toBeGreaterThanOrEqual(12));

  it.each(files)("%s registra sucesso com servedModel e fallbackMetadata", (file) => {
    const ok = logCalls(readFileSync(file, "utf8"))
      .filter((c) => /status: ["']ok["']/.test(c))
      .filter((c) => !/openai\/whisper|elevenlabs\/scribe/.test(c)); // transcrição de áudio não passa pelo OpenRouter
    expect(ok.length).toBeGreaterThan(0);
    for (const call of ok) {
      expect(call).toContain("servedModel(");
      expect(call).toContain("fallbackMetadata(");
    }
  });
});
