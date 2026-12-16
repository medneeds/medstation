import { Link } from "react-router-dom";
import { Archive, BedDouble, FileCog, FolderOpen, ListChecks, Mic, Play, Sparkles, Workflow } from "lucide-react";
import tablet from "@/assets/medstation-robot-tablet.webp";
import thinking from "@/assets/medstation-robot-thinking.webp";
import walking from "@/assets/medstation-robot-walking.webp";

const MODES = [
  { title: "Modo Escuta", text: "Você conversa com o paciente. A consulta vira anamnese estruturada para você revisar.", icon: Mic, tone: "azul", img: thinking,
    links: [{ to: "/consultorio", label: "Novo atendimento", icon: Play }, { to: "/consultorio/historico", label: "Histórico", icon: FolderOpen }] },
  { title: "Modo Rotineiro", text: "A visita diária da enfermaria ou da UTI, leito por leito, sem refazer tudo todo dia.", icon: BedDouble, tone: "verde", img: walking,
    links: [{ to: "/rotina", label: "Mapa de leitos", icon: BedDouble }, { to: "/rotina/arquivo", label: "Arquivo de altas", icon: Archive }] },
  { title: "Modo Operador", text: "Entregue a papelada. Ele converte documentos e organiza exames para você conferir.", icon: Workflow, tone: "ambar", img: tablet,
    links: [{ to: "/operador", label: "Central livre", icon: Sparkles }, { to: "/operador/converter", label: "Converter documento", icon: FileCog }, { to: "/operador/exames", label: "Organizar exames", icon: ListChecks }] },
];

export default function Modos() {
  return (
    <div className="mx-auto w-full max-w-[84rem]">
      <h1 className="text-4xl md:text-5xl">Modos de trabalho</h1>
      <div className="mt-6 grid gap-4 lg:grid-cols-3 lg:gap-5">
        {MODES.map((m) => (
          <section key={m.title} data-tone={m.tone}
            className="glass-wall relative flex min-w-0 flex-col overflow-hidden rounded-[2rem] p-5 [box-shadow:var(--glass-edge)] md:p-6">
            <img src={m.img} alt="" width={600} height={600} loading="lazy"
              className="absolute right-2 top-3 h-32 w-32 object-contain lg:static lg:mx-auto lg:h-56 lg:w-56" />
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
