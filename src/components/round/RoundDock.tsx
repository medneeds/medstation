import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Loader2, Mic } from "lucide-react";
import { toast } from "sonner";
import { clearReady, useRound } from "@/lib/round/engine";
import { formatClock } from "@/lib/wardRound";

/** Fora da tela do Round: mostra que a gravação segue e leva de volta a ela. */
export function RoundDock() {
  const { phase, elapsed, paused, readyId, message } = useRound();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const here = pathname === "/rotina/round";
  useEffect(() => {
    if (!readyId || here) return;
    clearReady();
    toast.success("Seu round está organizado.", { duration: 15000, action: { label: "Ver round", onClick: () => navigate(`/rotina/round/${readyId}`) } });
  }, [readyId, here, navigate]);
  if (here || phase === "idle" || phase === "starting") return null;
  const rec = phase === "recording";
  return (
    <button type="button" onClick={() => navigate("/rotina/round")} className="round-pill glass-cta" title={message || undefined}>
      {rec ? <span className={paused ? "h-2.5 w-2.5 rounded-full bg-current opacity-50" : "h-2.5 w-2.5 animate-pulse rounded-full bg-[hsl(4_80%_56%)]"} aria-hidden="true" /> : phase === "stuck" ? <Mic className="h-4 w-4" aria-hidden="true" /> : <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {rec ? `${paused ? "Round pausado" : "Round gravando"} ${formatClock(elapsed)}` : phase === "stuck" ? "Round precisa de você" : "Organizando o round"}
    </button>
  );
}
