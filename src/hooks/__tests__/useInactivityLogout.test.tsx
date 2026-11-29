// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useInactivityLogout } from "../useInactivityLogout";

const { signOut } = vi.hoisted(() => ({ signOut: vi.fn().mockResolvedValue({ error: null }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { signOut } } }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), warning: vi.fn() } }));

function Session() { useInactivityLogout(true); return null; }

describe("inatividade entre abas", () => {
  let root: Root;
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-29T20:00:00Z"));
    localStorage.clear();
    signOut.mockClear();
    root = createRoot(document.createElement("div"));
    act(() => root.render(createElement(Session)));
  });
  afterEach(() => { act(() => root.unmount()); vi.useRealTimers(); localStorage.clear(); vi.unstubAllGlobals(); });

  it("atividade em outra aba impede logout aos 30 minutos", () => {
    act(() => vi.advanceTimersByTime(29 * 60 * 1000));
    // Outra aba compartilha a atividade pelo armazenamento deste navegador.
    localStorage.setItem("ms_last_activity_at", String(Date.now()));
    act(() => vi.advanceTimersByTime(2 * 60 * 1000));
    expect(signOut).not.toHaveBeenCalled();
  });

  it("30 minutos sem uso encerra só esta sessão, não todos os aparelhos", async () => {
    await act(async () => { vi.advanceTimersByTime(30 * 60 * 1000); });
    expect(signOut).toHaveBeenCalledExactlyOnceWith({ scope: "local" });
  });

  it("digitação renova o tempo compartilhado com as outras abas", () => {
    act(() => vi.advanceTimersByTime(10 * 60 * 1000));
    act(() => window.dispatchEvent(new Event("keydown")));
    expect(localStorage.getItem("ms_last_activity_at")).toBe(String(Date.now()));
  });
});