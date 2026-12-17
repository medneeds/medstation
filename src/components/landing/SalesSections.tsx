import { ArrowRight, Check, PenLine } from "lucide-react";
import { Robot, type RobotScene } from "@/components/Robot";
import { BOARDING, boardingPrice, NEXT_PLANS } from "@/lib/boarding";
import { ALL_ASSISTANTS } from "@/lib/discoveryPaths";
import type { GlassTone } from "@/lib/navigation";

/** Seções de venda na identidade da linha MedStation, usadas em "/", "/boarding", "/comecar" e "/black". */
const STOPS: { title: string; text: string; points: string[]; tone: GlassTone; scenes: RobotScene[] }[] = [
  { title: "Modo Assistentes", text: "Doze assistentes, um para cada tarefa do plantão e do consultório.", points: ["Anamnese, exames, prescrição, parecer e alta", "Cole o texto ou anexe foto e PDF"], tone: "agua", scenes: ["tablet", "acena"] },
  { title: "Modo Escuta", text: "Você conversa com o paciente. A consulta vira anamnese para você revisar.", points: ["Reconhece a especialidade pela conversa", "Sugere a prescrição quando você pede"], tone: "azul", scenes: ["acena", "pensa"] },
  { title: "Modo Operador", text: "Sua secretária médica inteligente: você entrega a papelada, ela resolve.", points: ["Converte documentos sem abrir outro site", "Monta transferência, vaga e alto custo", "Guarda suas notas e acha pela busca"], tone: "ambar", scenes: ["notebook", "tablet"] },
  { title: "Modo Rotineiro", text: "A visita da enfermaria e da UTI, leito por leito, sem refazer tudo todo dia.", points: ["No Round, a discussão vira checklist", "Cada pendência com um responsável", "Você marca o que foi feito e vê o que falta"], tone: "verde", scenes: ["tablet", "anda"] },
  { title: "Studio", text: "Crie os seus próprios assistentes, do jeito que você trabalha.", points: ["Você define as regras e o formato", "Ficam salvos para o próximo plantão"], tone: "indigo", scenes: ["pensa", "notebook"] },
];

export function LineSection() {
  return (
    <section className="boarding-in py-12 md:py-20" aria-labelledby="linha">
      <h2 id="linha" className="max-w-[22ch] text-4xl leading-[1.05] md:text-5xl">Cinco jeitos de tirar esse peso de você</h2>
      <ol className="boarding-line">
        {STOPS.map((s) => (
          <li key={s.title} data-tone={s.tone}>
            <Robot tone={s.tone} scenes={s.scenes} className="boarding-bot" />
            <span className="boarding-dot" aria-hidden="true" />
            <div>
              <h3 className="text-2xl leading-tight">{s.title}</h3>
              <p className="mt-1.5 text-[1.05rem] leading-relaxed">{s.text}</p>
              <ul className="glass-muted mt-3 space-y-1.5 leading-snug">
                {s.points.map((p) => <li key={p} className="boarding-point"><Check className="mt-[3px] h-4 w-4 shrink-0" aria-hidden="true" />{p}</li>)}
              </ul>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Os 12 pela tarefa do médico, não pelo nome. O nome do assistente vem depois, como assinatura. */
const JOBS: { title: string; when: string; items: [slug: string, job: string, how: string][] }[] = [
  { title: "Escrever", when: "Quando falta tempo para digitar", items: [
    ["clinicus", "Anamnese, evolução e alta", "Você cola a anotação solta e recebe o texto no modelo do consultório, da enfermaria, da emergência ou da UTI."],
    ["mediscuss", "Pareceres e transferências", "Você conta o caso e recebe o pedido argumentado para o especialista ou a regulação."],
    ["atestus", "Atestados e declarações", "Você informa o período e recebe o documento para conferir e assinar."],
    ["orientus", "Orientação de alta", "Você diz a conduta e o paciente recebe em linguagem simples, com sinais de alarme."],
  ] },
  { title: "Ler exames", when: "Quando chega um monte de resultado", items: [
    ["examinus", "Laboratório, laudos, raio-x e ECG", "Você cola, anexa ou fotografa e recebe as alterações primeiro."],
    ["gasometrus", "Gasometria", "Você passa os valores e recebe o distúrbio, a compensação e a leitura clínica."],
  ] },
  { title: "Decidir", when: "Quando bate a dúvida à beira do leito", items: [
    ["prescriptus", "Doses, bulas e prescrição", "Você pergunta e recebe dose, ajuste renal, interações e opções."],
    ["protocolus", "Protocolos e diretrizes", "Você diz o quadro e recebe o passo a passo, sem abrir um PDF de 80 páginas."],
    ["scorius", "Scores de risco", "Você descreve o paciente e recebe o score calculado e o que ele significa."],
    ["numerus", "Contas e infusões", "Você informa peso e droga e recebe a conta feita, com o raciocínio à mostra."],
  ] },
  { title: "Resolver a burocracia", when: "Quando o sistema pede mais um campo", items: [
    ["codexus", "CID-10 e TISS", "Você descreve o diagnóstico e recebe o código, com alternativas."],
    ["legalis", "Dúvidas éticas e jurídicas", "Você conta a situação e recebe orientação com base nas normas do CFM."],
  ] },
];

export function AssistantsSection() {
  return (
    <section className="boarding-in py-12 md:py-20" aria-labelledby="assistentes">
      <h2 id="assistentes" className="text-4xl leading-[1.05] md:text-5xl">Modo Assistentes por dentro</h2>
      <p className="glass-muted mt-4 max-w-[38rem] text-lg leading-relaxed">São doze. Você escolhe pela tarefa, entrega o que tem em mãos e revisa o que volta.</p>
      <div className="mt-8 columns-1 gap-5 lg:columns-2">
        {JOBS.map((g) => (
          <section key={g.title} className="glass-flat mb-5 break-inside-avoid rounded-[2rem] p-5 md:p-7">
            <h3 className="text-2xl md:text-3xl">{g.title}</h3>
            <p className="glass-muted mt-0.5">{g.when}</p>
            <ul className="mt-3">
              {g.items.map(([slug, job, how]) => {
                const a = ALL_ASSISTANTS.find((x) => x.slug === slug)!;
                return (
                  <li key={slug} className="flex gap-4 border-t border-[color:var(--glass-line)] py-4 last:pb-0">
                    <a.icon className="mt-1 h-5 w-5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-baseline gap-x-2.5"><strong className="text-lg font-semibold leading-snug">{job}</strong><span className="glass-muted">{a.title}</span></p>
                      <p className="glass-muted mt-0.5 leading-relaxed">{how}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </section>
  );
}

const INCLUDED = ["Os 12 assistentes", "Modo Escuta, Operador e Rotineiro", "Round com checklist e responsáveis", "Studio para criar os seus assistentes", "Acervo e Prompteca", `${BOARDING.voiceHours} horas de voz por mês`];

/** Próximos planos: quem está no Boarding já tem tudo, então aqui não se compara falta, só se diz para quem são. */
export function NextPlans() {
  return (
    <div className="mt-10">
      <h3 className="text-2xl md:text-3xl">Chegando na linha</h3>
      <p className="glass-muted mt-2 max-w-[40rem] text-lg leading-relaxed">Para quem usa voz o dia todo ou trabalha em equipe. Você pode começar hoje e trocar depois, se fizer sentido.</p>
      <ul className="mt-5 grid gap-x-10 md:grid-cols-3">
        {NEXT_PLANS.map((p) => (
          <li key={p.name} className="border-t border-[color:var(--glass-line)] py-5">
            <p className="flex items-baseline justify-between gap-3"><strong className="text-xl font-semibold">{p.name}</strong><span className="glass-muted">Em breve</span></p>
            <p className="mt-1.5 leading-relaxed">{p.who}</p>
            <p className="glass-muted mt-1.5">{p.price ? `${p.voice} de voz, ${p.price} por mês` : "Valor sob medida"}</p>
            {p.signature && <p className="glass-muted mt-1 flex items-center gap-2"><PenLine className="h-4 w-4 shrink-0" aria-hidden="true" />Assinatura digital com CRM</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Só o Boarding está à venda. Round não é critério de plano: ele vem em todos. */
export function PlanLine({ busy, onBoard }: { busy?: boolean; onBoard: () => void }) {
  return (
    <section className="boarding-in py-12 md:py-20" aria-labelledby="planos">
      <h2 id="planos" className="max-w-[20ch] text-4xl leading-[1.05] md:text-5xl">Um plano, a MedStation inteira</h2>
      <div className="pass mt-8">
        <div className="pass-body">
          <h3 className="text-3xl">Boarding</h3>
          <p className="glass-muted mt-1.5 max-w-[34rem] text-lg leading-relaxed">Tudo o que você viu nesta página, liberado desde o primeiro dia.</p>
          <ul className="mt-5 grid gap-x-8 gap-y-2.5 text-[1.05rem] md:grid-cols-2">
            {INCLUDED.map((t) => <li key={t} className="flex gap-2.5 leading-snug"><Check className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />{t}</li>)}
          </ul>
        </div>
        <div className="pass-stub">
          <p><span className="block text-[1.9rem] font-bold leading-none tracking-tight">{boardingPrice("monthly")}</span><span className="glass-muted text-base">por mês, cancele quando quiser</span></p>
          <button type="button" onClick={onBoard} disabled={busy} className="glass-cta flex h-14 w-full items-center justify-center gap-2 rounded-full text-lg font-semibold">Embarcar <ArrowRight className="h-5 w-5" aria-hidden="true" /></button>
        </div>
      </div>
      <NextPlans />
    </section>
  );
}
