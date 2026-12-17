import { ArrowRight, Circle, PenLine } from "lucide-react";
import { Robot, type RobotScene } from "@/components/Robot";
import { BOARDING, PLAN_LINE } from "@/lib/boarding";
import { ALL_ASSISTANTS } from "@/lib/discoveryPaths";
import type { GlassTone } from "@/lib/navigation";

/** Seções de venda na identidade da linha MedStation, usadas em "/" e em "/boarding". */
const STOPS: { title: string; text: string; tone: GlassTone; scenes: RobotScene[] }[] = [
  { title: "Modo Escuta", text: "Você conversa com o paciente. A consulta vira anamnese estruturada para você revisar.", tone: "azul", scenes: ["acena", "pensa"] },
  { title: "Modo Operador", text: "Entregue anotações, exames e documentos soltos. Ele converte e organiza.", tone: "ambar", scenes: ["notebook", "tablet"] },
  { title: "Modo Rotineiro", text: "Mapa de leitos e evolução diária, sem refazer tudo todo dia.", tone: "verde", scenes: ["tablet", "anda"] },
  { title: "Studio", text: "IA livre para o que não cabe nos outros: texto, foto, arquivo e seus próprios assistentes.", tone: "indigo", scenes: ["pensa", "notebook"] },
];

export function LineSection() {
  return (
    <section className="boarding-in py-12 md:py-20" aria-labelledby="linha">
      <h2 id="linha" className="max-w-[18ch] text-4xl leading-[1.05] md:text-5xl">Uma linha, quatro paradas no seu dia</h2>
      <ol className="boarding-line">
        {STOPS.map((s) => (
          <li key={s.title} data-tone={s.tone}>
            <Robot tone={s.tone} scenes={s.scenes} className="boarding-bot" />
            <span className="boarding-dot" aria-hidden="true" />
            <div><h3 className="text-2xl">{s.title}</h3><p className="glass-muted mt-1.5 text-[1.05rem] leading-relaxed">{s.text}</p></div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function RoundExample() {
  return (
    <figure className="glass rounded-[2rem] p-5 md:p-7">
      <div className="flex items-center gap-3.5">
        <span className="glass-orb min-w-14 rounded-2xl px-2 py-2 text-2xl font-bold leading-none">07</span>
        <div><p className="text-xl font-semibold leading-tight">Paciente de exemplo</p><p className="glass-muted text-sm">UTI Adulto, pneumonia grave</p></div>
      </div>
      <p className="glass-muted mt-5 text-sm">Meta do dia</p>
      <p className="text-lg font-semibold leading-snug">Testar respiração espontânea</p>
      <p className="mt-4 font-semibold">Pendências</p>
      <ul className="mt-1.5 space-y-2.5">
        {[["Colher hemocultura", "Enfermagem, antes do antibiótico"], ["Gasometria após reduzir a PEEP", "Fisioterapia, hoje"], ["Discutir troca do cateter", "Responsável a definir"]].map(([t, w]) => (
          <li key={t} className="flex gap-3"><Circle className="mt-1 h-[18px] w-[18px] shrink-0" aria-hidden="true" /><span className="leading-snug">{t}<span className="glass-muted block text-sm">{w}</span></span></li>
        ))}
      </ul>
      <figcaption className="glass-muted mt-5 text-sm">Exemplo ilustrativo, sem dados reais.</figcaption>
    </figure>
  );
}

export function RoundSection() {
  return (
    <section className="boarding-in grid items-center gap-10 py-12 md:py-20 lg:grid-cols-2 lg:gap-16" aria-labelledby="round">
      <div>
        <h2 id="round" className="text-4xl leading-[1.05] md:text-5xl">O round termina com cada leito organizado</h2>
        <p className="glass-muted mt-5 max-w-[36rem] text-lg leading-relaxed">Grave a discussão ou envie o áudio. Cada paciente sai com meta, condutas e pendências, com responsável quando alguém disse quem faz. O que não foi falado aparece como não discutido.</p>
        <dl className="mt-8 flex flex-wrap gap-x-12 gap-y-5">
          <div><dd className="text-5xl font-bold tracking-tight">{BOARDING.roundMonthlyMinutes} min</dd><dt className="glass-muted mt-1">por mês, o mesmo que 5 rounds de 1 hora</dt></div>
          <div><dd className="text-5xl font-bold tracking-tight">{BOARDING.roundDailyMinutes} min</dd><dt className="glass-muted mt-1">por dia, no máximo</dt></div>
        </dl>
      </div>
      <RoundExample />
    </section>
  );
}

export function AssistantBoard() {
  return (
    <section className="boarding-in py-12 md:py-20" aria-labelledby="painel">
      <h2 id="painel" className="text-4xl leading-[1.05] md:text-5xl">Doze assistentes na plataforma</h2>
      <ul className="boarding-board glass-flat">
        {ALL_ASSISTANTS.map((a) => (
          <li key={a.slug}><a.icon className="h-5 w-5 shrink-0" strokeWidth={1.8} aria-hidden="true" /><span className="text-lg font-semibold">{a.title}</span><span className="glass-muted">{a.description}</span></li>
        ))}
      </ul>
    </section>
  );
}

/** Os quatro bilhetes. Só o Boarding tem botão; os outros ficam em "Em breve" até existirem no pagamento. */
export function PlanLine({ busy, onBoard }: { busy?: boolean; onBoard: () => void }) {
  return (
    <section className="boarding-in py-12 md:py-20" aria-labelledby="planos">
      <h2 id="planos" className="text-4xl leading-[1.05] md:text-5xl">Quatro planos na mesma linha</h2>
      <p className="glass-muted mt-4 max-w-[40rem] text-lg leading-relaxed">Todos os planos individuais trazem assistentes, modos e Studio. Mudam o tempo de voz e, no Express e no First, a assinatura digital de receitas e documentos. Voz soma Modo Escuta e Round.</p>
      <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:mt-10 xl:grid-cols-4">
        {PLAN_LINE.map((p, i) => (
          <li key={p.name} className="pass pass-v">
            <div className="pass-body flex-1">
              <h3 className="text-3xl">{p.name}</h3>
              <p className="glass-muted mt-1.5 leading-snug xl:min-h-[2.75rem]">{p.who}</p>
              <dl className="plan-facts mt-5">
                <div><dt>Voz por mês</dt><dd>{p.voice}</dd></div>
                {p.round && <div><dt>Até em Round</dt><dd>{p.round}</dd></div>}
                {p.day && <div><dt>Round por dia</dt><dd>{p.day}</dd></div>}
              </dl>
              {p.signature && <p className="mt-4 flex items-center gap-2 font-semibold"><PenLine className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />Assinatura digital, em breve</p>}
            </div>
            <div className="pass-stub">
              <p className="min-h-[3.4rem]"><span className="block text-[1.75rem] font-bold leading-none tracking-tight">{p.price ?? "Sob medida"}</span><span className="glass-muted text-base">{p.price ? "por mês" : "valor a definir"}</span></p>
              {i === 0
                ? <button type="button" onClick={onBoard} disabled={busy} className="glass-cta flex h-12 w-full items-center justify-center gap-2 rounded-full font-semibold">Embarcar <ArrowRight className="h-5 w-5" aria-hidden="true" /></button>
                : <p className="glass-in flex h-12 items-center justify-center rounded-full font-semibold">Em breve</p>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
