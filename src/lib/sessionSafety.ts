import { supabase } from "@/integrations/supabase/client";

export class SessionExpiredError extends Error {
  constructor() { super("Sessão expirada"); this.name = "SessionExpiredError"; }
}

export function isSessionError(error: unknown): boolean {
  if (error instanceof SessionExpiredError) return true;
  if (!error || typeof error !== "object") return false;
  const detail = error as { status?: number; code?: string };
  return detail.status === 401 || detail.status === 403 ||
    ["42501", "session_not_found", "refresh_token_not_found", "bad_jwt"].includes(detail.code ?? "");
}

/** getSession already refreshes expired tokens; do not create parallel refresh loops. */
export async function getActiveSession() {
  try {
    const { data: { session }, error } = await supabase.auth.getSession();
    return !error && session?.access_token && session.user?.id ? session : null;
  } catch {
    return null;
  }
}

/** Verify the current identity before writing onboarding data; never reuse a stale form owner. */
export async function getVerifiedSessionUserId(expectedUserId: string | null): Promise<string> {
  const session = await getActiveSession();
  if (!session || !expectedUserId || session.user.id !== expectedUserId) throw new SessionExpiredError();
  const { data: { user }, error } = await supabase.auth.getUser(session.access_token);
  if (error) {
    if (isSessionError(error)) throw new SessionExpiredError();
    throw error;
  }
  if (!user || user.id !== expectedUserId) throw new SessionExpiredError();
  return user.id;
}