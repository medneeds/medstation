import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Check, Copy, FileText, Loader2, RotateCcw, Square, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { PremiumConsultorioGuard } from "@/components/PremiumConsultorioGuard";
import { RoundCard, TaskRow } from "@/components/round/RoundCard";
import { supabase } from "@/integrations/supabase/client";
import { copyText } from "@/lib/clipboard";
import { ataHtml } from "@/lib/round/ata";
import { approveCard, deleteRound, ROUND_TEAM, setTaskDone, type RoundItem, type RoundSession, type TeamKey } from "@/lib/round/data";
import { organizeSession } from "@/lib/round/engine";
import { locate, type RoundMark } from "@/lib/round/plan";
import { formatClock } from "@/lib/wardRound";
import { cn } from "@/lib/utils";

type Tab = "leitos" | "pendencias" | "transcricao";
const markAt = (marks: RoundMark[], t: number) => { let f: string | null = null; for (const m of marks) { if (m.t > t + 1) break; f = m.admissionId; } return f; };
const btn = "flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-semibold disabled:opacity-60";

function Result({ id }: { id: string }) {
  const navigate = useNavigate();
  const [session, setSession] = useState<RoundSession | null>(null);
  const [items, setItems] = useState<RoundItem[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");
  const [tab, setTab] = useState<Tab>("leitos");
  const [organizing, setOrganizing] = useState(false);
  const [redo, setRedo] = useState(false);
  const [bulk, setBulk] = useState<{ done: number; total: number } | null>(null);
  const [ata, setAta] = useState(false);
  const [names, setNames] = useState(true);
  const [playing, setPlaying] = useState<number | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const urls = useRef<Record<string, string>>({});

  const load = useCallback(async () => {
    const [{ data: s, error }, { data: rows }] = await Promise.all([
      supabase.from("ward_round_sessions").select("*").eq("id", id).maybeSingle(),
      supabase.from("ward_round_items").select("*").eq("session_id", id).order("created_at"),
    ]);
    if (!s) { setState(error ? "loading" : "missing"); if (error) toast.error("Não consegui abrir o round. Recarregue a página."); return; }
    setSession(s as unknown as RoundSession);
    setItems((rows as unknown as RoundItem[]) ?? []);
    setState("ready");
  }, [id]);
  useEffect(() => { setState("loading"); void load(); return () => { audio.current?.pause(); audio.current = null; }; }, [load]);

  const change = (item: RoundItem, removed?: string) => setItems((l) => l.filter((x) => x.id !== removed).map((x) => (x.id === item.id ? item : x)));
  const parts = session?.part_transcripts ?? [];
  const canPlay = !!session && !session.audio_purged_at && parts.some((p) => p.path);

  const stop = () => { audio.current?.pause(); setPlaying(null); };
  const play = async (t: number) => {
    const spot = locate(parts, t);
    if (!spot) { toast.error("Este trecho não tem áudio guardado."); return; }
    // O elemento nasce no toque: fora dele o celular bloqueia o som.
    const el = audio.current ?? (audio.current = new Audio());
    el.pause();
    setPlaying(t);
    try {
      let url = urls.current[spot.path];
      if (!url) {
        const { data, error } = await supabase.storage.from("round-audio").createSignedUrl(spot.path, 3600);
        if (error || !data) throw error;
        url = urls.current[spot.path] = data.signedUrl;
      }
      if (el.src !== url) { el.src = url; await new Promise<void>((ok, no) => { el.onloadedmetadata = () => ok(); el.onerror = () => no(new Error("áudio")); el.load(); }); }
      el.currentTime = spot.at;
      el.onended = () => setPlaying(null);
      await el.play();
    } catch { setPlaying(null); toast.error("Não consegui tocar este trecho agora."); }
  };
  const onPlay = canPlay ? (t: number) => void play(t) : null;

  const reorganize = async () => {
    setOrganizing(true);
    const e = await organizeSession(id);
    await load();
    setOrganizing(false);
    if (e) toast.error(e); else toast.success("Round organizado.");
  };
  const approveAll = async () => {
    const list = items.filter((i) => i.admission_id && !i.approved_at);
    setBulk({ done: 0, total: list.length });
    let kept = 0, failed = 0, n = 0;
    const work = async () => { while (n < list.length) { const r = await approveCard(list[n++]); if (r) change(r.item); if (!r || r.evolution === "failed") failed++; else if (r.evolution === "final") kept++; setBulk((b) => b && { ...b, done: b.done + 1 }); } };
    await Promise.all([work(), work()]);
    setBulk(null);
    if (failed) toast.warning(`${failed} ${failed === 1 ? "leito ficou" : "leitos ficaram"} sem evolução. Abra o leito para usar o cartão.`);
    else toast.success(`Evoluções em rascunho.${kept ? ` ${kept} já ${kept === 1 ? "estava concluída e não foi alterada" : "estavam concluídas e não foram alteradas"}.` : ""}`);
  };
  const openAta = () => {
    if (!session) return;
    const w = window.open("", "_blank");
    if (!w) { toast.error("O navegador bloqueou a janela da ata. Libere e tente de novo."); return; }
    w.document.write(ataHtml(session, items, { names })); w.document.close();
    w.setTimeout(() => w.print(), 350);
    setAta(false);
  };
  const setVoice = async (voice: string, role: string) => {
    if (!session) return;
    const speakers = { ...session.speakers }; if (role) speakers[voice] = role as TeamKey; else delete speakers[voice];
    setSession({ ...session, speakers });
    const { error } = await supabase.from("ward_round_sessions").update({ speakers: speakers as never }).eq("id", id);
    if (error) toast.error("Não consegui salvar a voz agora.");
  };

  const icu = useMemo(() => new Set(session?.plan.filter((b) => b.icu).map((b) => b.admissionId)), [session]);
  const tasks = items.flatMap((item) => item.tasks.map((task) => ({ item, task })));
  const open = tasks.filter((t) => !t.task.done).length;
  const pending = items.filter((i) => i.admission_id && !i.approved_at).length;
  const checks = items.reduce((n, i) => n + Object.values(i.evidence).filter((e) => e.check).length, 0);
  const byWho = useMemo(() => {
    const m = new Map<string, typeof tasks>();
    for (const t of tasks) { const k = t.task.who || "Responsável a definir"; m.set(k, [...(m.get(k) ?? []), t]); }
    return [...m].sort(([a], [b]) => Number(a.startsWith("Responsável")) - Number(b.startsWith("Responsável")) || a.localeCompare(b));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);
  const talk = useMemo(() => {
    const bedOf = new Map(session?.plan.map((b) => [b.admissionId, b]) ?? []);
    const marks = [...(session?.marks ?? [])].sort((a, b) => a.t - b.t);
    const rows = parts.flatMap((p) => (p.segments?.length ? p.segments : p.text ? [{ s: 0, e: 0, v: "", t: p.text }] : []).map((s) => ({ t: p.start + s.s, voice: s.v ? `${p.index + 1}${s.v}` : "", text: s.t })));
    const groups: { bed: string; rows: typeof rows }[] = [];
    for (const r of rows) {
      const b = bedOf.get(markAt(marks, r.t) ?? ""), label = b ? `Leito ${b.bed}, ${b.name}` : "";
      const last = groups[groups.length - 1];
      if (last && last.bed === label) last.rows.push(r); else groups.push({ bed: label, rows: [r] });
    }
    return groups;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  if (state === "loading") return <p className="flex items-center gap-2 py-16 text-sm"><Loader2 className="h-4 w-4 animate-spin" /> Abrindo o round...</p>;
  if (state === "missing" || !session) return <div className="py-16 text-center"><h1 className="text-2xl">Este round não existe mais</h1><Link to="/rotina/round" className="glass-cta mt-4 inline-flex h-12 items-center rounded-full px-6 font-semibold">Voltar aos rounds</Link></div>;

  const [y, m, d] = session.round_date.split("-");
  const tabs: { id: Tab; label: string; n?: number }[] = [{ id: "leitos", label: "Leitos", n: items.length }, { id: "pendencias", label: "Pendências", n: open }, { id: "transcricao", label: "Transcrição" }];
  const days = session.audio_expires_at ? Math.max(0, Math.ceil((new Date(session.audio_expires_at).getTime() - Date.now()) / 86_400_000)) : null;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 pb-24">
      <header>
        <Link to="/rotina/round" className="side-row -ml-2 inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Rounds</Link>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div className="min-w-0">
            <h1 className="text-3xl leading-tight md:text-[2.6rem]">Round de {d}/{m}{y !== String(new Date().getFullYear()) ? `/${y}` : ""}</h1>
            <p className="glass-muted mt-1 md:text-lg">{[session.unit_name, `${formatClock(session.duration_seconds)} de discussão`, checks ? `${checks} ${checks === 1 ? "item" : "itens"} para conferir` : ""].filter(Boolean).join(", ")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {items.length > 0 && <button type="button" onClick={async () => { const ok = await copyText(items.map((i) => `${i.admission_id ? `LEITO ${i.bed_label} · ${i.patient_label}` : "NÃO IDENTIFICADO"}\n\n${i.content}`).join("\n\n\n")); if (ok) toast.success("Round copiado."); }} className={cn(btn, "glass")}><Copy className="h-4 w-4" /> Copiar</button>}
            {items.length > 0 && <button type="button" aria-expanded={ata} onClick={() => setAta(!ata)} className={cn(btn, "glass")}><FileText className="h-4 w-4" /> Ata</button>}
            {pending > 1 && <button type="button" disabled={!!bulk} onClick={() => void approveAll()} className={cn(btn, "glass-cta px-5")}>{bulk ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} {bulk ? `Evoluindo ${bulk.done} de ${bulk.total}` : `Aprovar ${pending} leitos`}</button>}
          </div>
        </div>
        {ata && (
          <div className="glass mt-3 flex flex-wrap items-center justify-between gap-3 rounded-[1.5rem] p-4">
            <div role="radiogroup" aria-label="Nomes na ata" className="glass-in flex rounded-full p-1">{[true, false].map((v) => <button key={String(v)} type="button" role="radio" aria-checked={names === v} onClick={() => setNames(v)} className={cn("h-10 rounded-full px-4 text-sm font-semibold", names === v && "glass-cta")}>{v ? "Com nomes" : "Só leitos"}</button>)}</div>
            <p className="glass-muted min-w-0 flex-1 text-sm">{names ? "Tem dados de pacientes. Compartilhe só com a equipe." : "Os nomes saem do texto. Confira antes de enviar, porque a fala pode ter outras pistas."}</p>
            <button type="button" onClick={openAta} className={cn(btn, "glass-cta px-5")}>Abrir para imprimir</button>
          </div>
        )}
      </header>

      {(session.error_message || items.length === 0) && (
        <section className="glass flex flex-wrap items-center justify-between gap-3 rounded-[1.5rem] p-5">
          <p className="min-w-0 flex-1 leading-relaxed">{session.error_message || (session.transcript ? "Nenhum paciente foi reconhecido na transcrição." : "Este round não tem transcrição.")}</p>
          {(session.transcript || parts.length > 0) && <button type="button" disabled={organizing} onClick={() => void reorganize()} className={cn(btn, "glass-cta px-5")}>{organizing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />} {organizing ? "Organizando..." : "Organizar de novo"}</button>}
        </section>
      )}

      <div role="tablist" aria-label="Round" className="glass inline-flex max-w-full rounded-full p-1">
        {tabs.map((t) => <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={cn("flex h-11 items-center gap-1.5 rounded-full px-4 text-sm font-semibold md:px-5", tab === t.id && "glass-cta")}>{t.label}{!!t.n && <span className="opacity-75">{t.n}</span>}</button>)}
      </div>

      {tab === "leitos" && <div className="round-cards">{items.map((i) => <RoundCard key={i.id} item={i} items={items} beds={session.plan} icu={!!i.admission_id && icu.has(i.admission_id)} onPlay={onPlay} onChange={change} />)}</div>}

      {tab === "pendencias" && (tasks.length === 0 ? <p className="glass-muted py-8">Nenhuma pendência foi dita neste round.</p> : (
        <div className="round-cards">
          {byWho.map(([who, list]) => (
            <section key={who} className="glass rounded-[1.75rem] p-5">
              <h2 className="text-xl">{who}</h2>
              <ul className="-ml-2 mt-1">{list.map(({ item, task }) => <TaskRow key={task.id} task={task} item={item} onPlay={onPlay} lead={item.admission_id ? `Leito ${item.bed_label}` : "Sem leito"} onToggle={async () => { const t = await setTaskDone(item.id, task.id, !task.done); if (t) change({ ...item, tasks: t }); else toast.error("Não consegui salvar agora."); }} />)}</ul>
            </section>
          ))}
        </div>
      ))}

      {tab === "transcricao" && (
        <section className="glass rounded-[1.75rem] p-5 md:p-7">
          {talk.length === 0 && <p className="whitespace-pre-wrap leading-relaxed">{session.transcript || "Sem transcrição."}</p>}
          {talk.map((g, i) => (
            <div key={i} className={cn(i > 0 && "mt-6")}>
              {g.bed && <h2 className="mb-2 text-lg font-semibold">{g.bed}</h2>}
              <div className="space-y-1">
                {g.rows.map((r, k) => (
                  <div key={k} className="flex items-start gap-2">
                    <button type="button" disabled={!onPlay} onClick={() => onPlay?.(r.t)} aria-label={`Ouvir a partir de ${formatClock(r.t)}`} className="side-row glass-muted mt-0.5 h-8 w-14 shrink-0 rounded-full text-left text-xs font-semibold tabular-nums disabled:cursor-default">{formatClock(r.t)}</button>
                    <p className="min-w-0 flex-1 py-1 leading-relaxed">
                      {r.voice && (
                        <select value={session.speakers[r.voice] ?? ""} onChange={(e) => void setVoice(r.voice, e.target.value)} aria-label={`Quem é a voz ${r.voice}`} className="round-field mr-2 h-7 max-w-[9.5rem] rounded-full px-2 align-[1px] text-xs font-semibold">
                          <option value="">Voz {r.voice}</option>
                          {ROUND_TEAM.map((t) => <option key={t.key} value={t.key}>{t.title}</option>)}
                        </select>
                      )}
                      {r.text}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ))}
          {talk.some((g) => g.rows.some((r) => r.voice)) && <p className="glass-muted mt-6 text-sm">As profissões são sugestões da IA. Mudar uma voz muda todas as falas dela nesta parte do áudio.</p>}
        </section>
      )}

      <footer className="glass-muted flex flex-wrap items-center justify-between gap-2 text-sm">
        <p>{session.audio_purged_at ? "O áudio já foi apagado. A transcrição e os cartões continuam aqui." : days !== null && session.audio_paths.length ? `O áudio será apagado em ${days} ${days === 1 ? "dia" : "dias"}. A transcrição e os cartões ficam.` : ""}</p>
        <div className="flex flex-wrap gap-1">
          {items.length > 0 && <button type="button" disabled={organizing} onClick={() => setRedo(true)} className={cn(btn, "side-row")}>{organizing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />} {organizing ? "Organizando..." : "Organizar de novo"}</button>}
          <ConfirmDelete title="Excluir este round?" description="Saem o áudio, a transcrição e os cartões. As evoluções já escritas ficam. Não dá para desfazer."
            onConfirm={async () => { await deleteRound(session); toast.success("Round excluído."); navigate("/rotina/round", { replace: true }); }}
            trigger={<button type="button" className={cn(btn, "side-row text-destructive")}><Trash2 className="h-4 w-4" /> Excluir</button>} />
        </div>
      </footer>
      <ConfirmDelete open={redo} onOpenChange={setRedo} title="Organizar de novo?" action="Organizar" description="Os cartões deste round são refeitos a partir da transcrição. Edições, aprovações e pendências marcadas aqui se perdem; as evoluções já escritas ficam."
        onConfirm={async () => { void reorganize(); }} />

      {playing !== null && (
        <div className="round-player glass" role="status"><span className="font-semibold tabular-nums">Ouvindo {formatClock(playing)}</span><button type="button" onClick={stop} className="glass-cta flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold"><Square className="h-3.5 w-3.5" aria-hidden="true" /> Parar</button></div>
      )}
    </div>
  );
}

export default function RoundResult() {
  const { id = "" } = useParams();
  return <PremiumConsultorioGuard><Result key={id} id={id} /></PremiumConsultorioGuard>;
}
