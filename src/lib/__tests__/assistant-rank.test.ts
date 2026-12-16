import { describe, expect, it } from "vitest";
import { ALL_ASSISTANTS } from "../discoveryPaths";
import { rankAssistants, sortByRank } from "../assistantRank";

const NOW = Date.parse("2026-12-16T12:00:00Z");
const uses = (agent_type: string, n: number, daysAgo: number) =>
  Array.from({ length: n }, () => ({ agent_type, updated_at: new Date(NOW - daysAgo * 86_400_000).toISOString() }));

describe("ranking dos assistentes", () => {
  it("o mais usado vem primeiro", () => {
    expect(rankAssistants([...uses("clinicus", 2, 1), ...uses("mediscuss", 5, 1), ...uses("numerus", 1, 1)], NOW)).toEqual(["mediscuss", "clinicus", "numerus"]);
  });

  it("uso recente pesa mais que uso antigo, e o muito antigo sai da conta", () => {
    expect(rankAssistants([...uses("legalis", 6, 100), ...uses("examinus", 2, 2), ...uses("atestus", 50, 200)], NOW)).toEqual(["examinus", "legalis"]);
  });

  it("quem não foi usado continua no menu, na ordem original", () => {
    const sorted = sortByRank(ALL_ASSISTANTS, ["mediscuss", "operador", "legalis"]).map((a) => a.slug);
    expect(sorted.slice(0, 2)).toEqual(["mediscuss", "legalis"]);
    expect(sorted).toHaveLength(ALL_ASSISTANTS.length);
    expect(sorted.slice(2)).toEqual(ALL_ASSISTANTS.map((a) => a.slug).filter((s) => s !== "mediscuss" && s !== "legalis"));
  });

  it("o endereço de cada assistente é o mesmo nome gravado nas conversas", () => {
    for (const a of ALL_ASSISTANTS) expect(a.url.slice(1)).toBe(a.slug);
  });
});
