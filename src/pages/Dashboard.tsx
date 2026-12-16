import { useEffect, useState } from "react";
import { BedDouble, Mic, Workflow } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSubscription } from "@/contexts/SubscriptionContext";
import { useProfile } from "@/contexts/ProfileContext";
import { AnnualBonusCard } from "@/components/AnnualBonusCard";
import { CopilotChat } from "@/components/copilot/CopilotChat";
import { FreeExaminusSpotlight } from "@/components/FreeExaminusSpotlight";
import { MedStationDiscovery } from "@/components/MedStationDiscovery";
import { VaultSpotlight } from "@/components/VaultSpotlight";
import { AreaCard } from "@/components/glass/AreaCard";
import { RecentWork } from "@/components/glass/RecentWork";
import { greeting } from "@/lib/relativeTime";
import robot from "@/assets/medstation-robot-laptop.webp";

export default function Dashboard() {
  const { isAnnual } = useSubscription();
  const { profile } = useProfile();
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const firstName = profile?.full_name?.trim().split(/\s+/)[0];

  // Só o e-mail da conta (cartão do bônus anual); sem contagens que nada exibe.
  useEffect(() => {
    let active = true;
    supabase.auth
      .getUser()
      .then(({ data: { user } }) => {
        if (active) setAccountEmail(user?.email ?? null);
      })
      .catch((error) => console.error("Error fetching user:", error));
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto w-full max-w-[84rem] space-y-8 md:space-y-10">
      <section className="grid items-center gap-x-10 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0 lg:py-8">
          <div className="flex items-end justify-between gap-2">
            <div className="min-w-0 pb-4 md:pb-6">
              <h1 className="text-[2.1rem] leading-[1.02] sm:text-5xl xl:text-[4.2rem]">{greeting()}{firstName ? `, ${firstName}` : ""}</h1>
              <p className="glass-muted mt-2 text-base md:text-xl">Pergunte onde fica ou peça a ferramenta certa.</p>
            </div>
            <img src={robot} alt="" width={600} height={600} className="-mb-3 h-32 w-32 shrink-0 object-contain sm:h-44 sm:w-44 lg:hidden" />
          </div>
          <CopilotChat variant="hero" className="relative max-w-[44rem]" />
        </div>
        <img src={robot} alt="" width={600} height={600} className="hidden h-[21rem] w-[21rem] object-contain drop-shadow-[0_30px_34px_rgb(3_40_28/0.35)] lg:block xl:h-[25rem] xl:w-[25rem]" />
      </section>

      <section aria-label="Modos de trabalho" className="grid gap-3 md:grid-cols-3 md:gap-4">
        <AreaCard to="/consultorio" icon={Mic} title="Modo Escuta" text="A consulta vira anamnese" />
        <AreaCard to="/rotina" icon={BedDouble} title="Modo Rotineiro" text="A visita, leito por leito" />
        <AreaCard to="/operador" icon={Workflow} title="Modo Operador" text="Documentos e burocracia" />
      </section>

      <RecentWork />

      <FreeExaminusSpotlight />
      {isAnnual && <AnnualBonusCard variant="member" accountEmail={accountEmail} />}

      <VaultSpotlight />

      <MedStationDiscovery />
    </div>
  );
}
