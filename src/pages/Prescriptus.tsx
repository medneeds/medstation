import { AgentChat } from "@/components/AgentChat";
import { PremiumAgentGuard } from "@/components/PremiumAgentGuard";
import { Pill } from "lucide-react";

export default function Prescriptus() {
  const searchParams = new URLSearchParams(window.location.search);
  const caseId = searchParams.get("caseId") || undefined;

  return (
    <PremiumAgentGuard agentName="Prescriptus">
      <div className="assistant-page">
        <AgentChat
          agentName="Prescriptus"
          agentIcon={<Pill className="h-8 w-8" />}
          agentColor="text-primary"
          agentType="prescriptus"
          caseId={caseId}
          placeholder="Prescrições estruturadas e guiadas por evidências científicas..."
        />
      </div>
    </PremiumAgentGuard>
  );
}
