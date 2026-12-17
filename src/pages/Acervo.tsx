import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FileText, FlaskConical, FolderHeart, NotebookPen, Pill, Plus, UsersRound } from "lucide-react";
import { AreaCard } from "@/components/glass/AreaCard";
import { Robot } from "@/components/Robot";
import { supabase } from "@/integrations/supabase/client";

const MAIN = [
  { id: "patients", to: "/patients", icon: UsersRound, title: "Meus pacientes", text: "Cadastro e linha do tempo de cada um", one: "paciente", many: "pacientes" },
  { id: "notes", to: "/notes", icon: NotebookPen, title: "Cofre Inteligente", text: "Suas notas e arquivos, só seus", one: "nota", many: "notas" },
  { id: "prescriptions", to: "/prescricoes", icon: Pill, title: "Minhas prescrições", text: "Receitas simples e de controle especial", one: "receita", many: "receitas", add: { to: "/prescricoes/nova", label: "Nova receita" } },
  { id: "exam_requests", to: "/exames", icon: FlaskConical, title: "Minhas requisições", text: "Pedidos de exame prontos para imprimir", one: "requisição", many: "requisições", add: { to: "/exames/novo", label: "Nova requisição" } },
] as const;
const MORE = [
  { to: "/cases", icon: FolderHeart, title: "Casos clínicos", text: "Consultas salvas e casos em andamento" },
  { to: "/documentos", icon: FileText, title: "Documentos", text: "Laudos, relatórios e atestados" },
];

/** Acervo clínico: tudo o que o médico guarda. Só quantidades aqui, nunca nomes. */
export default function Acervo() {
  const [count, setCount] = useState<Record<string, number>>({});
  useEffect(() => {
    let active = true;
    void (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      const rows = await Promise.all(MAIN.map(async ({ id }) => [id, (await supabase.from(id).select("id", { count: "exact", head: true }).eq("user_id", session.user.id)).count] as const));
      if (active) setCount(Object.fromEntries(rows.filter(([, n]) => typeof n === "number")) as Record<string, number>);
    })();
    return () => { active = false; };
  }, []);

  return (
    <div className="mx-auto w-full max-w-[84rem]">
      <header className="flex items-end justify-between gap-4">
        <h1 className="pb-2 text-4xl md:text-5xl">Acervo clínico</h1>
        <Robot scenes={["tablet", "pensa", "acena"]} className="-mb-2 h-24 w-24 shrink-0 md:h-32 md:w-32" />
      </header>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 md:gap-4">
        {MAIN.map((m) => {
          const n = count[m.id];
          return (
            <section key={m.id} className="glass glass-lift relative flex min-w-0 flex-col rounded-[1.9rem] p-5 md:p-7">
              <div className="flex items-start justify-between gap-3">
                <span className="glass-orb h-14 w-14 rounded-[1.1rem] md:h-16 md:w-16"><m.icon className="h-7 w-7" strokeWidth={1.8} aria-hidden="true" /></span>
                {n !== undefined && <span className="glass-muted text-right text-sm"><b className="block text-3xl leading-none text-[hsl(var(--glass-ink))] md:text-4xl">{n.toLocaleString("pt-BR")}</b>{n === 1 ? m.one : m.many}</span>}
              </div>
              {/* O título cobre o cartão inteiro: qualquer ponto abre. */}
              <h2 className="mt-4 text-2xl leading-tight md:text-[1.75rem]"><Link to={m.to} className="after:absolute after:inset-0 after:rounded-[1.9rem]">{m.title}</Link></h2>
              <p className="glass-muted mt-1 leading-snug">{m.text}</p>
              {"add" in m && <Link to={m.add.to} className="glass-cta relative z-10 mt-4 flex h-11 items-center gap-2 self-start rounded-full px-5 text-sm font-semibold"><Plus className="h-4 w-4" aria-hidden="true" /> {m.add.label}</Link>}
            </section>
          );
        })}
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 md:mt-4 md:gap-4">{MORE.map((r) => <AreaCard key={r.to} {...r} />)}</div>
    </div>
  );
}
