import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { REAL_USERS, type RealUser } from "@/data/realUsers";

const LONG = 190;
const WITH_QUOTE = REAL_USERS.filter((u) => u.quote).sort((a, b) => a.quote!.length - b.quote!.length);
const ORDER = [...WITH_QUOTE, ...REAL_USERS.filter((u) => !u.quote)];

function Doctor({ user }: { user: RealUser }) {
  const [all, setAll] = useState(false);
  const long = (user.quote?.length ?? 0) > LONG;
  return (
    <li className="glass-flat flex w-[17.5rem] shrink-0 snap-start flex-col overflow-hidden rounded-[1.75rem] sm:w-[20rem]">
      <img src={user.photo} alt={`Foto de ${user.name}`} loading="lazy" width={320} height={300} className="aspect-[16/15] w-full object-cover object-top" />
      <div className="flex flex-1 flex-col p-5">
        {user.quote && (
          <blockquote className="text-[1.02rem] leading-relaxed">
            “{all || !long ? user.quote : `${user.quote.slice(0, LONG).replace(/[\s,.;]+\S*$/, "")}...`}”
            {long && <button type="button" onClick={() => setAll(!all)} className="ml-1 font-semibold underline underline-offset-4">{all ? "Ver menos" : "Ler tudo"}</button>}
          </blockquote>
        )}
        <p className={`font-semibold ${user.quote ? "mt-4" : ""}`}>{user.name}</p>
        <p className="glass-muted text-[0.95rem] leading-snug">{user.practice}</p>
      </div>
    </li>
  );
}

/** Médicos que usam a MedStation: fotos, nomes e depoimentos autorizados (src/data/realUsers.ts). */
export function DoctorsSection() {
  const track = useRef<HTMLUListElement>(null);
  const move = (by: number) => track.current?.scrollBy({ left: by * 336, behavior: "smooth" });
  return (
    <section className="py-12 md:py-20" aria-labelledby="medicos">
      <div className="boarding-in flex items-end justify-between gap-6">
        <h2 id="medicos" className="max-w-[20ch] text-4xl leading-[1.05] md:text-5xl">Quem já trabalha com a MedStation</h2>
        <div className="hidden gap-2 md:flex">
          <button type="button" onClick={() => move(-1)} aria-label="Médicos anteriores" className="glass grid h-12 w-12 place-items-center rounded-full"><ChevronLeft className="h-5 w-5" /></button>
          <button type="button" onClick={() => move(1)} aria-label="Próximos médicos" className="glass grid h-12 w-12 place-items-center rounded-full"><ChevronRight className="h-5 w-5" /></button>
        </div>
      </div>
      <ul ref={track} tabIndex={0} aria-label="Médicos que usam a MedStation" className="sales-track mt-8 flex snap-x snap-mandatory items-start gap-4 overflow-x-auto pb-6">
        {ORDER.map((u) => <Doctor key={u.name} user={u} />)}
      </ul>
    </section>
  );
}

/** Rostos pequenos no topo, ao lado de uma frase que é verdade para todos eles. */
export function DoctorsStrip() {
  return (
    <p className="flex items-center gap-3.5">
      <span className="flex shrink-0 -space-x-2.5" aria-hidden="true">
        {WITH_QUOTE.slice(0, 4).map((u) => <img key={u.name} src={u.photo} alt="" width={40} height={40} className="h-10 w-10 rounded-full object-cover object-top ring-2 ring-[hsl(var(--background))]" />)}
      </span>
      <span className="text-[0.95rem] leading-snug">Usada por médicos de UTI, emergência e consultório</span>
    </p>
  );
}
