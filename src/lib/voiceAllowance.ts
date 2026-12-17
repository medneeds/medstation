import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { VoiceAllowance } from "../../supabase/functions/_shared/voice-plan";

export type { VoiceAllowance };
/** Abaixo disto não vale começar uma gravação. */
export const MIN_START_SECONDS = 120;
/** Evento para as telas relerem o saldo depois de uma gravação. */
export const VOICE_USED = "ms:voice-used";

let cached: { at: number; value: VoiceAllowance } | null = null;

/** Saldo de voz. null quando não deu para conferir: a tela segue e quem decide é o servidor. */
export async function readVoiceAllowance(maxAgeMs = 0): Promise<VoiceAllowance | null> {
  if (cached && Date.now() - cached.at < maxAgeMs) return cached.value;
  const { data, error } = await supabase.functions.invoke("voice-allowance");
  if (error || typeof data?.unlimited !== "boolean") return null;
  cached = { at: Date.now(), value: data as VoiceAllowance };
  return cached.value;
}
supabase.auth.onAuthStateChange((event) => { if (event === "SIGNED_OUT" || event === "SIGNED_IN") cached = null; });

export function useVoiceAllowance() {
  const [value, setValue] = useState<VoiceAllowance | null>(null);
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => { setValue(await readVoiceAllowance()); setLoading(false); }, []);
  useEffect(() => {
    void refresh();
    const on = () => void refresh();
    window.addEventListener(VOICE_USED, on);
    return () => window.removeEventListener(VOICE_USED, on);
  }, [refresh]);
  return { allowance: value, loading, refresh };
}

/** "4 h 20 min", "45 min", "1 h". Arredonda para baixo: nunca promete o que não tem. */
export function voiceTime(seconds: number): string {
  const min = Math.floor(Math.max(0, seconds) / 60), h = Math.floor(min / 60), m = min % 60;
  return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`;
}
const renewDay = (iso: string | null) => (iso ? `Renova em ${iso.slice(8, 10)}/${iso.slice(5, 7)}.` : "Assine para continuar.");

/** Por que não dá para gravar um round agora, em uma frase. null quando dá. */
export function roundBlocked(a: VoiceAllowance | null): string | null {
  if (!a?.left || a.left.roundNow >= MIN_START_SECONDS) return null;
  if (a.left.voice < MIN_START_SECONDS) return `Seu tempo de voz do mês terminou. ${renewDay(a.renews)}`;
  if (a.left.round < MIN_START_SECONDS) return `Seu tempo de Round do mês terminou. ${renewDay(a.renews)}`;
  return "Você já usou o tempo de Round de hoje. Amanhã ele volta.";
}
export function roundBalance(a: VoiceAllowance | null): string | null {
  if (!a?.left) return null;
  const month = Math.min(a.left.round, a.left.voice);
  return `${voiceTime(Math.min(a.left.roundToday, month))} de Round hoje, ${voiceTime(month)} ${a.renews ? "neste mês" : "no teste"}`;
}
export function escutaBlocked(a: VoiceAllowance | null): string | null {
  return !a?.left || a.left.voice >= MIN_START_SECONDS ? null : `Seu tempo de voz do mês terminou. ${renewDay(a.renews)}`;
}
