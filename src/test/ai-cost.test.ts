import { describe, expect, it } from "vitest";
import { livePace } from "@/lib/livePace";
import { balanceAlert } from "../../supabase/functions/_shared/ai-balance";
import { estimateCostUSD, estimateSTTCostUSD } from "../../supabase/functions/_shared/model-pricing";
import { CLINICAL_MODEL, STRONG_MODEL, FAST_MODEL } from "../../supabase/functions/_shared/ai-models";

describe("custo da IA", () => {
  it("a primeira anamnese ao vivo sai logo e as seguintes espaçam", () => {
    expect(livePace(3, 0).step).toBe(3);
    expect([10, 60, 150].map((n) => livePace(n, 3).step)).toEqual([6, 12, 20]);
  });
  it("as IAs em uso têm preço na tabela", () => {
    expect(estimateCostUSD(STRONG_MODEL, 1e6, 1e6)).toBe(60);
    expect(estimateCostUSD(CLINICAL_MODEL, 1e6, 1e6)).toBe(12);
    expect(estimateCostUSD(FAST_MODEL, 1e6, 1e6)).toBe(3.5);
    expect(estimateSTTCostUSD("elevenlabs/scribe_v2_realtime", 3600)).toBeCloseTo(0.22);
  });
  it("avisa por saldo baixo ou por recusa, e só então", () => {
    expect(balanceAlert(25, 0)).toBeNull();
    expect(balanceAlert(null, 0)).toBeNull();
    expect(balanceAlert(7.4, 0)).toMatchObject({ kind: "low", balance: "US$ 7,40" });
    expect(balanceAlert(null, 3)).toMatchObject({ kind: "refused", refused: 3 });
  });
});
