import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { PremiumConsultorioGuard } from "@/components/PremiumConsultorioGuard";
import { RoundLive } from "@/components/round/RoundLive";
import { RoundProgress } from "@/components/round/RoundProgress";
import { RoundSetup } from "@/components/round/RoundSetup";
import { clearReady, useRound } from "@/lib/round/engine";

/** Round multidisciplinar: preparar, conduzir e organizar. O resultado abre em /rotina/round/:id. */
export default function Round() {
  const { phase, readyId } = useRound();
  const navigate = useNavigate();
  useEffect(() => { if (readyId) { clearReady(); navigate(`/rotina/round/${readyId}`, { replace: true }); } }, [readyId, navigate]);
  return (
    <PremiumConsultorioGuard>
      {phase === "recording" ? <RoundLive /> : phase === "idle" ? <RoundSetup /> : <RoundProgress />}
    </PremiumConsultorioGuard>
  );
}
