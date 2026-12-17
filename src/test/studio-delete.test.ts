import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ threads: [] as { id: string; title: string; model: string; assistant_id: null; messages: unknown[]; updated_at: string }[], offline: false }));

// Como o cliente real: o pedido só é enviado quando alguém espera a resposta (then).
vi.mock("@/integrations/supabase/client", () => {
  const query = (table: string) => {
    let run = () => ({ data: [] as unknown[], error: null as unknown });
    const q = {
      select: () => { run = () => ({ data: table === "studio_threads" ? [...db.threads] : [], error: null }); return q; },
      order: () => q, limit: () => q,
      delete: () => q,
      in: (_c: string, ids: string[]) => { run = () => { db.threads = db.threads.filter((t) => !ids.includes(t.id)); return { data: [], error: null }; }; return q; },
      upsert: (rows: typeof db.threads) => { run = () => { for (const r of rows) db.threads = [...db.threads.filter((t) => t.id !== r.id), r]; return { data: [], error: null }; }; return q; },
      then: (ok: (v: unknown) => unknown) => Promise.resolve(db.offline ? { data: null, error: { message: "offline" } } : run()).then(ok),
    };
    return q;
  };
  return { supabase: { from: query, auth: { getSession: async () => ({ data: { session: { user: { id: "u1" } } } }), onAuthStateChange: () => ({}) } } };
});

const ID = "11111111-1111-4111-8111-111111111111";
const boot = async () => {
  vi.resetModules(); // equivale a recarregar a página
  const studio = await import("@/lib/studio");
  studio.createThread();
  await vi.waitFor(() => expect(studio.getThread(ID) !== undefined || db.threads.length === 0 || localStorage.length > 0).toBe(true));
  await new Promise((r) => setTimeout(r, 20));
  return studio;
};

describe("excluir conversa do Studio", () => {
  beforeEach(() => {
    const mem = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k), get length() { return mem.size; } });
    vi.stubGlobal("window", Object.assign(new EventTarget(), { setTimeout, clearTimeout }));
    db.offline = false;
    db.threads = [{ id: ID, title: "Plantão", model: "x", assistant_id: null, messages: [{ role: "user", content: "oi" }], updated_at: new Date().toISOString() }];
  });

  it("apaga da conta de verdade e não volta ao recarregar", async () => {
    let s = await boot();
    expect(s.getThread(ID)).toBeDefined();
    expect(await s.deleteThread(ID)).toBe(true);
    expect(db.threads).toHaveLength(0);
    s = await boot();
    expect(s.getThread(ID)).toBeUndefined();
  });

  it("sem conexão, continua excluída depois de recarregar e termina quando a conexão volta", async () => {
    let s = await boot();
    db.offline = true;
    expect(await s.deleteThread(ID)).toBe(false);
    db.offline = false;
    s = await boot();
    expect(s.getThread(ID)).toBeUndefined();
    await vi.waitFor(() => expect(db.threads).toHaveLength(0));
  });

  it("resposta que chega depois da exclusão não traz a conversa de volta", async () => {
    const s = await boot();
    const t = s.getThread(ID)!;
    await s.deleteThread(ID);
    s.saveThread({ ...t, messages: [...t.messages, { role: "assistant", content: "fim" }] });
    await new Promise((r) => setTimeout(r, 20));
    expect(s.getThread(ID)).toBeUndefined();
    expect(db.threads).toHaveLength(0);
  });
});
