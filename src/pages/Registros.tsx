import { FlaskConical, FolderHeart, NotebookPen, Pill, UsersRound, FileText } from "lucide-react";
import { AreaCard } from "@/components/glass/AreaCard";

const RECORDS = [
  { to: "/patients", icon: UsersRound, title: "Pacientes", text: "Cadastro e linha do tempo" },
  { to: "/cases", icon: FolderHeart, title: "Casos clínicos", text: "Casos em andamento" },
  { to: "/notes", icon: NotebookPen, title: "Cofre Inteligente", text: "Notas e arquivos" },
  { to: "/prescricoes", icon: Pill, title: "Prescrições", text: "Receitas simples e controle especial" },
  { to: "/exames", icon: FlaskConical, title: "Requisições", text: "Pedidos de exame" },
  { to: "/documentos", icon: FileText, title: "Documentos", text: "Laudos, relatórios e atestados" },
];

export default function Registros() {
  return (
    <div className="mx-auto w-full max-w-[84rem]">
      <h1 className="text-4xl md:text-5xl">Meus registros</h1>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 md:gap-4">{RECORDS.map((r) => <AreaCard key={r.to} {...r} className="md:py-7" />)}</div>
    </div>
  );
}
