import { describe, expect, it } from "vitest";
import { greeting, relativeTime } from "../relativeTime";

describe("tempo relativo e saudação", () => {
  const now = new Date(2026, 11, 16, 10, 0).getTime();
  const at = (...a: [number, number, number, number, number]) => new Date(...a).toISOString();
  it("descreve quando foi, em português", () => {
    expect(relativeTime(at(2026, 11, 16, 9, 59), now)).toBe("há 1 min");
    expect(relativeTime(at(2026, 11, 16, 7, 30), now)).toBe("há 2 h");
    expect(relativeTime(at(2026, 11, 15, 23, 50), now)).toBe("ontem");
    expect(relativeTime(at(2026, 11, 13, 8, 0), now)).toBe("há 3 dias");
    expect(relativeTime(at(2026, 11, 1, 8, 0), now)).toBe("01/12");
    expect(relativeTime("x", now)).toBe("");
  });
  it("cumprimenta pela hora, inclusive de madrugada no plantão", () => {
    expect([3, 5, 11, 12, 17, 18].map(greeting)).toEqual(["Boa noite", "Bom dia", "Bom dia", "Boa tarde", "Boa tarde", "Boa noite"]);
  });
});
