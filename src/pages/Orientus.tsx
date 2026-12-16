import { AgentChat } from "@/components/AgentChat";
import { PremiumAgentGuard } from "@/components/PremiumAgentGuard";
import { Compass } from "lucide-react";

export default function Orientus() {
  const searchParams = new URLSearchParams(window.location.search);
  const caseId = searchParams.get("caseId") || undefined;

  return (
    <PremiumAgentGuard agentName="Orientus">
      <div className="assistant-page">
        <AgentChat
          agentName="Orientus"
          agentIcon={<Compass className="h-8 w-8" />}
          agentColor="text-primary"
          agentType="orientus"
          caseId={caseId}
          placeholder="Qual orientação ao paciente você precisa gerar?"
        />
      </div>
    </PremiumAgentGuard>
  );
}
