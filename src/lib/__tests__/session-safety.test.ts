import { beforeEach, describe, expect, it, vi } from "vitest";
import { getActiveSession, getVerifiedSessionUserId, isSessionError, SessionExpiredError } from "../sessionSafety";

const { getSession, getUser } = vi.hoisted(() => ({ getSession: vi.fn(), getUser: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getSession, getUser } } }));

const session = { access_token: "test-token", user: { id: "doctor-a" } };
describe("proteção de sessão antes de enviar e salvar", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getSession.mockResolvedValue({ data: { session }, error: null });
    getUser.mockResolvedValue({ data: { user: session.user }, error: null });
  });
  it("sessão ausente não produz token para enviar ao chat", async () => {
    getSession.mockResolvedValue({ data: { session: null }, error: null });
    expect(await getActiveSession()).toBeNull();
  });
  it("token vazio não é utilizado", async () => {
    getSession.mockResolvedValue({ data: { session: { ...session, access_token: "" } }, error: null });
    expect(await getActiveSession()).toBeNull();
  });
  it("cadastro usa a identidade confirmada pelo serviço de login", async () => {
    expect(await getVerifiedSessionUserId("doctor-a")).toBe("doctor-a");
    expect(getUser).toHaveBeenCalledExactlyOnceWith("test-token");
  });
  it("sessão revogada bloqueia a gravação do cadastro", async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: { status: 403, code: "session_not_found" } });
    await expect(getVerifiedSessionUserId("doctor-a")).rejects.toBeInstanceOf(SessionExpiredError);
  });
  it("troca de conta não grava os dados do médico anterior na nova conta", async () => {
    await expect(getVerifiedSessionUserId("doctor-b")).rejects.toBeInstanceOf(SessionExpiredError);
    expect(getUser).not.toHaveBeenCalled();
  });
  it("identidade divergente no servidor bloqueia o cadastro", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "doctor-b" } }, error: null });
    await expect(getVerifiedSessionUserId("doctor-a")).rejects.toBeInstanceOf(SessionExpiredError);
  });
  it("erro de conexão não é classificado como sessão expirada", async () => {
    const failure = { status: 503, message: "Unavailable" };
    getUser.mockResolvedValue({ data: { user: null }, error: failure });
    await expect(getVerifiedSessionUserId("doctor-a")).rejects.toEqual(failure);
    expect(isSessionError(failure)).toBe(false);
  });
  it("rejeição de segurança do cadastro orienta novo login", () => {
    expect(isSessionError({ code: "42501" })).toBe(true);
  });
});