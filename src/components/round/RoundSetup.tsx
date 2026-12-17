import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowUp, BedDouble, Check, ChevronRight, Clock, FileAudio, Loader2, Mic, RotateCcw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Robot } from "@/components/Robot";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { supabase } from "@/integrations/supabase/client";
import { useWard } from "@/hooks/useWard";
import { AUDIO_ACCEPT } from "@/lib/audioImport";
import { briefings, occupiedBeds, ROUND_TEAM, type Briefing } from "@/lib/round/data";
import { discardUnfinished, recoverRound, startRound, unfinishedRounds, uploadRound, type Unfinished } from "@/lib/round/engine";
import { moveBed } from "@/lib/round/plan";
import { formatClock } from "@/lib/wardRound";
import { roundBalance, roundBlocked, useVoiceAllowance } from "@/lib/voiceAllowance";
import { cn } from "@/lib/utils";

const TEAM_KEY = "ms_round_team";
const readTeam = (): string[] => { try { const v = JSON.parse(localStorage.getItem(TEAM_KEY) || "null"); return Array.isArray(v) ? v : ["medico", "enfermagem", "fisioterapia"]; } catch { return ["medico", "enfermagem", "fisioterapia"]; } };
type Past = { id: string; unit_name: string | null; round_date: string; duration_seconds: number; status: string };
const STATUS: Record<string, string> = { ready: "Organizado", structuring: "Organizando", recording: "Interrompido", error: "Não organizado" };
const dm = (iso: string) => iso.split("-").reverse().slice(0, 2).join("/");

const chip = "inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors";

/** Preparação do round: setores, leitos na ordem da visita e equipe. */
export function RoundSetup() {
  const ward = useWard();
  const [params] = useSearchParams();
  const asked = params.get("setor");
  const [units, setUnits] = useState<string[] | null>(null);
  const [order, setOrder] = useState<string[]>([]);
  const [off, setOff] = useState<Set<string>>(new Set());
  const [team, setTeam] = useState<string[]>(readTeam);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [brief, setBrief] = useState<Record<string, Briefing>>({});
  const [open, setOpen] = useState<Unfinished[]>([]);
  const [drop, setDrop] = useState<Unfinished | null>(null);
  const [past, setPast] = useState<Past[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const all = useMemo(() => occupiedBeds(ward.units, ward.beds, ward.admissions), [ward.units, ward.beds, ward.admissions]);
  const withPatients = useMemo(() => ward.units.filter((u) => all.some((b) => b.unitId === u.id)), [ward.units, all]);
  const chosen = units ?? (asked && withPatients.some((u) => u.id === asked) ? [asked] : withPatients.slice(0, 1).map((u) => u.id));
  const rows = useMemo(() => {
    const list = all.filter((b) => chosen.includes(b.unitId));
    const pos = new Map(order.map((id, i) => [id, i]));
    return [...list].sort((a, b) => (pos.get(a.admissionId) ?? 999) - (pos.get(b.admissionId) ?? 999));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, chosen.join(), order]);
  const picked = rows.filter((b) => !off.has(b.admissionId));

  const ids = all.map((b) => b.admissionId).join();
  useEffect(() => { if (ids) void briefings(ids.split(",")).then(setBrief); }, [ids]);
  useEffect(() => {
    void unfinishedRounds().then(setOpen);
    void supabase.from("ward_round_sessions").select("id,unit_name,round_date,duration_seconds,status").order("started_at", { ascending: false }).limit(12).then(({ data }) => setPast(data ?? []));
  }, []);

  const toggleTeam = (k: string) => setTeam((list) => {
    const next = list.includes(k) ? list.filter((x) => x !== k) : [...list, k];
    try { localStorage.setItem(TEAM_KEY, JSON.stringify(next)); } catch { /* ignore */ }
    return next;
  });
  const move = (i: number, by: number) => setOrder(moveBed(rows.map((r) => r.admissionId), i, i + by));
  const go = async (fn: () => Promise<string | null>) => { setBusy(true); const e = await fn(); setBusy(false); if (e) toast.error(e); };
  const { allowance } = useVoiceAllowance();
  const blocked = roundBlocked(allowance), balance = roundBalance(allowance);
  const ready = picked.length > 0 && consent && !busy && !blocked;

  if (ward.loading) return <p className="flex items-center gap-2 py-16 text-sm"><Loader2 className="h-4 w-4 animate-spin" /> Abrindo seus leitos...</p>;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 pb-28">
      <header className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-4xl leading-none md:text-5xl">Round</h1>
          <p className="glass-muted mt-2 max-w-[46ch] text-base leading-relaxed md:text-lg">Conduza a discussão. Cada leito sai com meta, condutas e pendências para você revisar.</p>
          {(blocked || balance) && <p className="mt-3 flex items-start gap-2 text-[0.95rem] font-medium"><Clock className="mt-0.5 h-[18px] w-[18px] shrink-0" aria-hidden="true" /><span>{blocked ?? `Você tem ${balance}.`} <Link to="/assinatura" className="underline underline-offset-4">Ver uso</Link></span></p>}
        </div>
        <Robot tone="verde" scenes={["tablet", "anda", "acena"]} className="h-28 w-28 shrink-0 md:h-36 md:w-36" />
      </header>

      {open.map((u) => (
        <section key={u.sessionId} className="glass rounded-[1.75rem] p-5 md:p-6" aria-label="Round interrompido">
          <h2 className="flex items-center gap-2 text-xl"><RotateCcw className="h-5 w-5" aria-hidden="true" /> Você tem um round interrompido</h2>
          <p className="glass-muted mt-1">{formatClock(u.elapsed)} gravados, {u.beds.length} {u.beds.length === 1 ? "leito" : "leitos"}. O áudio está guardado neste aparelho.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => void go(() => recoverRound(u.sessionId, "record"))} className={cn(chip, "glass-cta")}><Mic className="h-4 w-4" /> Continuar gravando</button>
            <button type="button" disabled={busy} onClick={() => void go(() => recoverRound(u.sessionId, "organize"))} className={cn(chip, "glass")}>Encerrar e organizar</button>
            <button type="button" disabled={busy} onClick={() => setDrop(u)} className={cn(chip, "side-row")}>Descartar</button>
          </div>
        </section>
      ))}
      <ConfirmDelete open={!!drop} onOpenChange={(o) => { if (!o) setDrop(null); }} title="Descartar este round?" description="O áudio que ainda não foi enviado sai deste aparelho. Não dá para desfazer."
        onConfirm={async () => { if (drop) { await discardUnfinished(drop.sessionId); setOpen((l) => l.filter((x) => x.sessionId !== drop.sessionId)); } }} />

      {withPatients.length === 0 ? (
        <section className="glass rounded-[1.75rem] p-8 text-center">
          <BedDouble className="mx-auto h-9 w-9" aria-hidden="true" />
          <h2 className="mt-3 text-2xl">Nenhum leito ocupado ainda</h2>
          <p className="glass-muted mx-auto mt-1 max-w-[44ch]">O round se organiza pelos pacientes do seu mapa. Crie o setor e interne os pacientes primeiro.</p>
          <Link to="/rotina" className={cn(chip, "glass-cta mt-5")}>Ir para o mapa de leitos</Link>
        </section>
      ) : (
        <>
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <section className="glass rounded-[1.75rem] p-4 md:p-6" aria-labelledby="leitos">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="leitos" className="text-xl">Leitos, na ordem da visita</h2>
                <span className="glass-muted text-sm">{picked.length} de {rows.length}</span>
              </div>
              {withPatients.length > 1 && (
                <div role="group" aria-label="Setores" className="mt-3 flex flex-wrap gap-2">
                  {withPatients.map((u) => {
                    const on = chosen.includes(u.id);
                    return <button key={u.id} type="button" aria-pressed={on} onClick={() => setUnits(on ? chosen.filter((x) => x !== u.id) : [...chosen, u.id])} className={cn(chip, on ? "glass-cta" : "glass-in")}>{u.name}</button>;
                  })}
                </div>
              )}
              <ul className="mt-3 space-y-1.5">
                {rows.map((b, i) => {
                  const on = !off.has(b.admissionId), open = brief[b.admissionId]?.open.length ?? 0;
                  return (
                    <li key={b.admissionId} className={cn("glass-in flex items-center gap-2 rounded-[1.1rem] p-1.5 pr-2 transition-opacity", !on && "opacity-55")}>
                      <button type="button" role="checkbox" aria-checked={on} aria-label={`Leito ${b.bed}, ${b.name}`} onClick={() => setOff((s) => { const n = new Set(s); if (on) n.add(b.admissionId); else n.delete(b.admissionId); return n; })}
                        className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-[0.9rem] px-1.5 text-left">
                        <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-[0.8rem] text-base font-bold", on ? "glass-cta" : "glass-orb")}>{on ? b.bed : <span className="opacity-70">{b.bed}</span>}</span>
                        <span className="min-w-0">
                          <span className="block truncate font-semibold">{b.name}</span>
                          <span className="glass-muted block truncate text-sm">D{b.day}{chosen.length > 1 ? `, ${b.unit}` : ""}{b.diagnosis ? `, ${b.diagnosis}` : ""}</span>
                        </span>
                      </button>
                      {open > 0 && <span className="shrink-0 rounded-full bg-[color:var(--work-warn)] px-2.5 py-1 text-xs font-semibold" title="Pendências do último round">{open}<span className="max-sm:sr-only"> {open === 1 ? "pendência" : "pendências"}</span></span>}
                      <span className="flex shrink-0">
                        <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Subir leito ${b.bed}`} className="side-row grid h-11 w-9 place-items-center rounded-full disabled:opacity-25"><ArrowUp className="h-4 w-4" /></button>
                        <button type="button" disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label={`Descer leito ${b.bed}`} className="side-row grid h-11 w-9 place-items-center rounded-full disabled:opacity-25"><ArrowDown className="h-4 w-4" /></button>
                      </span>
                    </li>
                  );
                })}
                {rows.length === 0 && <li className="glass-muted py-6 text-center">Escolha pelo menos um setor.</li>}
              </ul>
            </section>

            <div className="space-y-4">
              <section className="glass rounded-[1.75rem] p-5" aria-labelledby="equipe">
                <h2 id="equipe" className="text-xl">Quem está no round</h2>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {ROUND_TEAM.map((r) => {
                    const on = team.includes(r.key);
                    return <button key={r.key} type="button" aria-pressed={on} onClick={() => toggleTeam(r.key)} className={cn("inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium", on ? "glass-cta" : "glass-in")}>{on && <Check className="h-3.5 w-3.5" aria-hidden="true" />}{r.title}</button>;
                  })}
                </div>
              </section>
              {past.length > 0 && (
                <section className="glass rounded-[1.75rem] p-5" aria-labelledby="anteriores">
                  <h2 id="anteriores" className="text-xl">Rounds anteriores</h2>
                  <ul className="-mx-2 mt-2 max-h-72 overflow-y-auto">
                    {past.map((p) => (
                      <li key={p.id}>
                        <Link to={`/rotina/round/${p.id}`} className="side-row flex min-h-12 items-center gap-3 rounded-2xl px-2">
                          <span className="w-11 shrink-0 font-semibold">{dm(p.round_date)}</span>
                          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{p.unit_name ?? "Round"}</span><span className="glass-muted block text-xs">{formatClock(p.duration_seconds)}, {STATUS[p.status] ?? p.status}</span></span>
                          <ChevronRight className="h-4 w-4 shrink-0 opacity-60" aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </div>

          <div className="round-dock">
            <button type="button" role="checkbox" aria-checked={consent} onClick={() => setConsent(!consent)} className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 text-left text-sm leading-snug">
              <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-lg", consent ? "glass-cta" : "ring-2 ring-inset ring-current opacity-70")}>{consent && <Check className="h-4 w-4" aria-hidden="true" />}</span>
              <span><ShieldCheck className="mr-1 inline h-4 w-4 align-[-3px]" aria-hidden="true" />A equipe sabe que o round está sendo gravado. O áudio é apagado em 30 dias.</span>
            </button>
            <div className="flex shrink-0 gap-2">
              <button type="button" disabled={!ready} onClick={() => fileRef.current?.click()} className={cn(chip, "glass h-12 flex-1 justify-center whitespace-nowrap disabled:opacity-50")}><FileAudio className="h-[18px] w-[18px]" aria-hidden="true" /> Enviar áudio</button>
              <button type="button" disabled={!ready} onClick={() => void go(() => startRound(picked, team))} className={cn(chip, "glass-cta h-12 flex-1 justify-center whitespace-nowrap px-5 disabled:opacity-50")}>{busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Mic className="h-[18px] w-[18px]" aria-hidden="true" />} Começar round</button>
            </div>
            <input ref={fileRef} type="file" accept={AUDIO_ACCEPT} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void go(() => uploadRound(f, picked, team)); }} />
          </div>
        </>
      )}
    </div>
  );
}
