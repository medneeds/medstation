import { Link } from "react-router-dom";
import { BedDouble, Mic, Workflow } from "lucide-react";
import { useSubscription } from "@/contexts/SubscriptionContext";
import { useProfile } from "@/contexts/ProfileContext";
import { CopilotChat } from "@/components/copilot/CopilotChat";
import { Robot } from "@/components/Robot";
import { FreeExaminusSpotlight } from "@/components/FreeExaminusSpotlight";
import { RecentWork } from "@/components/glass/RecentWork";
import { useModeRank } from "@/hooks/useModeRank";
import { sortByRank } from "@/lib/assistantRank";
import { greeting } from "@/lib/relativeTime";

const MODES = [
  { url: "/consultorio", icon: Mic, title: "Modo Escuta", short: "Escuta" },
  { url: "/rotina", icon: BedDouble, title: "Modo Rotineiro", short: "Rotineiro" },
  { url: "/operador", icon: Workflow, title: "Modo Operador", short: "Operador" },
];

/** Início: uma tela só, sem rolagem. Saudação, um campo, os três modos e a última conversa. O resto mora no menu. */
export default function Dashboard() {
  const { isTrial } = useSubscription();
  const { profile } = useProfile();
  const modes = sortByRank(MODES, useModeRank()); // o modo mais usado pelo médico vem primeiro
  const firstName = profile?.full_name?.trim().split(/\s+/)[0];

  return (
    <div className="home-screen mx-auto flex w-full max-w-[44rem] flex-col justify-center">
      <div className="flex flex-col items-center text-center">
        <Robot className="home-robot" />
        <h1 className="mt-3 text-balance text-[2.1rem] leading-[1.04] sm:text-5xl">{greeting()}{firstName ? `, ${firstName}` : ""}</h1>
      </div>

      <CopilotChat variant="hero" className="mt-6 md:mt-8" />

      <nav aria-label="Modos de trabalho" className="mt-4 grid grid-cols-3 gap-2.5 md:mt-5 md:gap-3">
        {modes.map(({ url, icon: Icon, title, short }) => (
          <Link key={url} to={url} aria-label={title} className="glass glass-lift flex min-w-0 flex-col items-center gap-2 rounded-[1.4rem] px-2 py-3.5 sm:flex-row sm:gap-3 sm:p-3">
            <span className="glass-orb h-10 w-10 rounded-[0.85rem]"><Icon className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" /></span>
            <span className="truncate text-sm font-semibold sm:text-base">{short}</span>
          </Link>
        ))}
      </nav>

      <RecentWork />

      {/* Durante o teste, a faixa do topo já avisa; aqui só quando o acesso terminou. */}
      {!isTrial && <FreeExaminusSpotlight />}
    </div>
  );
}
