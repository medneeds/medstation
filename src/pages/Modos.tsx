import { Link } from "react-router-dom";
import { Archive, BedDouble, FileCog, FolderOpen, ListChecks, Mic, Play, Sparkles, UsersRound, Workflow } from "lucide-react";
import { Robot, type RobotScene } from "@/components/Robot";
import { useModeRank } from "@/hooks/useModeRank";
import { sortByRank } from "@/lib/assistantRank";
import type { GlassTone } from "@/lib/navigation";

const MODES = [
  { title: "Modo Escuta", url: "/consultorio", text: "Você conversa com o paciente. A consulta vira anamnese estruturada para você revisar.", icon: Mic, tone: "azul", scenes: ["pensa", "acena"],
    links: [{ to: "/consultorio", label: "Novo atendimento", icon: Play }, { to: "/consultorio/historico", label: "Histórico", icon: FolderOpen }] },
  { title: "Modo Rotineiro", url: "/rotina", text: "A visita diária da enfermaria ou da UTI, leito por leito, sem refazer tudo todo dia.", icon: BedDouble, tone: "verde", scenes: ["anda", "tablet"],
    links: [{ to: "/rotina", label: "Mapa de leitos", icon: BedDouble }, { to: "/rotina/round", label: "Round", icon: UsersRound }, { to: "/rotina/arquivo", label: "Arquivo de altas", icon: Archive }] },
  { title: "Modo Operador", url: "/operador", text: "Entregue a papelada. Ele converte documentos e organiza exames para você conferir.", icon: Workflow, tone: "ambar", scenes: ["notebook", "tablet"],
    links: [{ to: "/operador", label: "Central livre", icon: Sparkles }, { to: "/operador/converter", label: "Converter documento", icon: FileCog }, { to: "/operador/exames", label: "Organizar exames", icon: ListChecks }] },
];

export default function Modos() {
  const modes = sortByRank(MODES, useModeRank()); // o mais usado pelo médico vem primeiro
  return (
    <div className="mx-auto w-full max-w-[84rem]">
      <h1 className="text-4xl md:text-5xl">Modos de trabalho</h1>
      <div className="mt-6 grid gap-4 lg:grid-cols-3 lg:gap-5">
        {modes.map((m) => (
          <section key={m.title} data-tone={m.tone}
            className="glass-wall relative flex min-w-0 flex-col overflow-hidden rounded-[2rem] p-5 [box-shadow:var(--glass-edge)] md:p-6">
            <div className="absolute right-2 top-3 h-32 w-32 lg:static lg:mx-auto lg:h-56 lg:w-56">
              <Robot tone={m.tone as GlassTone} scenes={m.scenes as RobotScene[]} className="h-full w-full" />
            </div>
            <h2 className="max-w-[60%] pt-3 text-[1.7rem] leading-[1.05] lg:max-w-none lg:pt-4 lg:text-3xl">{m.title}</h2>
            <p className="mt-2 max-w-[62%] text-[0.97rem] leading-snug sm:text-base lg:max-w-none lg:leading-relaxed">{m.text}</p>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap lg:mt-auto lg:flex-col lg:pt-6">
              {m.links.map((l, i) => (
                <Link key={l.to} to={l.to} className={`flex h-12 items-center justify-center gap-2 rounded-full px-5 font-semibold ${i === 0 ? "glass-cta" : "glass"}`}>
                  <l.icon className="h-[18px] w-[18px]" aria-hidden="true" /> {l.label}
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
