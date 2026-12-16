import { useState } from "react";
import { Link } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import { ALL_ASSISTANTS } from "@/lib/discoveryPaths";
import { cn } from "@/lib/utils";
import { COPILOT_FEATURES } from "../../supabase/functions/copilot-chat/catalog";
import robot from "@/assets/medstation-robot-thinking.webp";

const GROUPS = [
  { id: "todos", label: "Todos", slugs: ALL_ASSISTANTS.map((a) => a.slug) },
  { id: "documentar", label: "Documentar", slugs: ["clinicus", "examinus", "atestus", "orientus"] },
  { id: "decidir", label: "Decidir", slugs: ["prescriptus", "gasometrus", "scorius", "numerus", "codexus", "protocolus"] },
  { id: "discutir", label: "Discutir", slugs: ["mediscuss", "legalis"] },
];

export default function Assistentes() {
  const [group, setGroup] = useState("todos");
  const [focus, setFocus] = useState("clinicus");
  const order = GROUPS.slice(1).flatMap((g) => g.slugs);
  const list = [...ALL_ASSISTANTS]
    .sort((a, b) => order.indexOf(a.slug) - order.indexOf(b.slug))
    .filter((a) => GROUPS.find((g) => g.id === group)!.slugs.includes(a.slug));
  const current = list.find((a) => a.slug === focus) ?? list[0];
  // O que cada um faz vem do catálogo do Copiloto, a mesma fonte do guia.
  const info = COPILOT_FEATURES.find((f) => f.route === current.url);

  return (
    <div className="mx-auto grid w-full max-w-[84rem] gap-10 lg:grid-cols-[minmax(0,1fr)_23rem] xl:grid-cols-[minmax(0,1fr)_26rem]">
      <div className="min-w-0">
        <h1 className="text-4xl md:text-5xl">Assistentes</h1>
        <div role="group" aria-label="Filtrar por tarefa" className="glass no-scrollbar mt-5 flex w-full max-w-fit gap-0.5 overflow-x-auto rounded-full p-1">
          {GROUPS.map((g) => (
            <button key={g.id} type="button" aria-pressed={group === g.id} onClick={() => setGroup(g.id)}
              className={cn("h-11 shrink-0 rounded-full px-3.5 text-[0.95rem] font-semibold sm:px-5", group === g.id && "glass-cta")}>{g.label}</button>
          ))}
        </div>
        <ul className="mt-7 grid grid-cols-3 gap-x-2 gap-y-6 sm:grid-cols-4 md:gap-y-9">
          {list.map((a) => (
            <li key={a.slug}>
              <Link to={a.url} onMouseEnter={() => setFocus(a.slug)} onFocus={() => setFocus(a.slug)}
                className="glass-lift flex flex-col items-center rounded-3xl px-1 py-1 text-center">
                <span className={cn("glass-orb h-[4.5rem] w-[4.5rem] rounded-[1.35rem] md:h-[5.4rem] md:w-[5.4rem] md:rounded-[1.65rem]", current.slug === a.slug && "lg:glass-cta")}>
                  <a.icon className="h-8 w-8 md:h-10 md:w-10" strokeWidth={1.7} aria-hidden="true" />
                </span>
                <span className="mt-2.5 text-[0.95rem] font-bold leading-tight md:text-lg">{a.title}</span>
                <span className="glass-muted mt-0.5 text-[0.8rem] leading-snug md:text-sm">{a.description}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <aside aria-live="polite" className="glass sticky top-24 hidden self-start rounded-[2.1rem] p-7 lg:block">
        <img src={robot} alt="" width={600} height={600} className="mx-auto -mt-2 h-52 w-52 object-contain" />
        <h2 className="mt-2 text-3xl">{current.title}</h2>
        <p className="mt-2 leading-relaxed">{info?.what ?? current.description}</p>
        {info && (
          <ol className="glass-in mt-5 space-y-2.5 rounded-3xl p-4 text-[0.95rem]">
            {info.how.slice(0, 4).map((step, i) => (
              <li key={step} className="flex gap-3 leading-snug"><span className="font-bold tabular-nums">{i + 1}</span>{step}</li>
            ))}
          </ol>
        )}
        <Link to={current.url} className="glass-cta mt-5 flex h-[3.25rem] items-center justify-center gap-2 rounded-full text-[1.05rem] font-semibold">
          <MessageCircle className="h-5 w-5" aria-hidden="true" /> Abrir {current.title}
        </Link>
      </aside>
    </div>
  );
}
