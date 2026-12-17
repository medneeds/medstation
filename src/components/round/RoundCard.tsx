import { useState } from "react";
import { Check, ChevronDown, CircleHelp, Loader2, Pencil, Play, Plus, TriangleAlert, X } from "lucide-react";
import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";
import { approveCard, assignCard, ROUND_SAFETY, saveCard, setTaskDone, type RoundItem, type RoundTask } from "@/lib/round/data";
import type { RoundBed } from "@/lib/round/plan";
import { ROUND_TOPICS, type RoundTopics } from "@/lib/wardRound";
import { cn } from "@/lib/utils";

export type OnPlay = ((t: number) => void) | null;
const lines = (s: string) => s.split("\n").map((l) => l.replace(/^[\s\-•]+/, "").trim()).filter(Boolean);
const titleOf = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

/** Um item do cartão: texto, aviso de conferir e o botão de ouvir o momento em que foi dito. */
export function Said({ text, item, onPlay, className }: { text: string; item: RoundItem; onPlay: OnPlay; className?: string }) {
  const ev = item.evidence[text];
  return (
    <span className={cn("inline", className)}>
      {text}
      {ev?.check && <span className="ml-1.5 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[color:var(--work-warn)] px-2 py-0.5 align-[1px] text-xs font-semibold"><CircleHelp className="h-3 w-3" aria-hidden="true" />conferir</span>}
      {onPlay && ev?.t !== undefined && <button type="button" onClick={() => onPlay(ev.t!)} aria-label={`Ouvir: ${text}`} title="Ouvir este trecho" className="side-row -my-2 ml-0.5 inline-grid h-8 w-8 place-items-center rounded-full align-middle opacity-70 hover:opacity-100"><Play className="h-3.5 w-3.5" aria-hidden="true" /></button>}
    </span>
  );
}

export function TaskRow({ task, item, onPlay, onToggle, lead }: { task: RoundTask; item: RoundItem; onPlay: OnPlay; onToggle: () => void; lead?: string }) {
  return (
    <li className="flex items-start gap-1">
      <button type="button" role="checkbox" aria-checked={task.done} aria-label={task.text} onClick={onToggle} className="grid h-9 w-9 shrink-0 place-items-center rounded-full">
        <span className={cn("grid h-[1.35rem] w-[1.35rem] place-items-center rounded-md", task.done ? "glass-cta" : "ring-2 ring-inset ring-current opacity-60")}>{task.done && <Check className="h-3.5 w-3.5" aria-hidden="true" />}</span>
      </button>
      <div className="min-w-0 flex-1 py-1.5 leading-snug">
        {lead && <span className="mr-1.5 font-bold">{lead}</span>}
        <Said text={task.text} item={item} onPlay={onPlay} className={cn(task.done && "line-through opacity-60")} />
        <span className="glass-muted block text-sm">{task.who || "Responsável a definir"}{task.due ? `, ${task.due}` : ""}</span>
      </div>
    </li>
  );
}

interface Props { item: RoundItem; icu: boolean; beds: RoundBed[]; items: RoundItem[]; onPlay: OnPlay; onChange: (item: RoundItem, removed?: string) => void }

/** Cartão do leito: meta, alertas e pendências à vista; segurança e detalhes logo abaixo. */
export function RoundCard({ item, icu, beds, items, onPlay, onChange }: Props) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const known = !!item.admission_id;
  const topics = ROUND_TOPICS.filter((t) => item.topics[t.key]?.length);
  const missing = ROUND_SAFETY.filter((s) => !item.safety[s.key]);

  const toggle = async (id: string) => {
    const tasks = await setTaskDone(item.id, id, !item.tasks.find((t) => t.id === id)?.done);
    if (tasks) onChange({ ...item, tasks }); else toast.error("Não consegui salvar agora.");
  };
  const settle = async (taskId: string, done: boolean) => {
    const r = item.resolved.find((x) => x.taskId === taskId);
    if (!r) return;
    if (done && !(await setTaskDone(r.itemId, r.taskId, true))) { toast.error("Não consegui salvar agora."); return; }
    const next = await saveCard(item, { resolved: item.resolved.filter((x) => x.taskId !== taskId) });
    if (next) onChange(next);
  };
  const approve = async () => {
    setBusy(true);
    const r = await approveCard(item);
    setBusy(false);
    if (!r) { toast.error("Não consegui aprovar agora. Tente de novo."); return; }
    onChange(r.item);
    if (r.evolution === "draft") toast.success(`Leito ${item.bed_label}: evolução de hoje pronta, em rascunho.`);
    else if (r.evolution === "final") toast.info(`Leito ${item.bed_label} aprovado. A evolução de hoje já estava concluída e não foi alterada.`);
    else if (r.evolution === "failed") toast.warning(`Leito ${item.bed_label} aprovado, mas não consegui escrever a evolução. Abra o leito para usar o cartão.`);
  };
  const link = async (admissionId: string) => {
    const bed = beds.find((b) => b.admissionId === admissionId);
    if (!bed) return;
    const r = await assignCard(item, bed, items.find((i) => i.admission_id === admissionId && i.id !== item.id));
    if (r) { onChange(r.kept, r.removed ?? undefined); toast.success(`Ligado ao leito ${bed.bed}.`); } else toast.error("Não consegui ligar agora.");
  };

  return (
    <article id={`leito-${item.id}`} className={cn("glass scroll-mt-24 rounded-[1.75rem] p-5 md:p-6", !known && "ring-2 ring-inset ring-[color:var(--work-warn-ink)]")}>
      <header className="flex items-start gap-3.5">
        <span className="glass-orb min-w-14 rounded-2xl px-2 py-2 text-center text-2xl font-bold leading-none md:text-[1.7rem]">{known ? item.bed_label : "?"}</span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-xl leading-tight md:text-[1.4rem]">{known ? item.patient_label : "De quem é este trecho?"}</h2>
          <p className="glass-muted truncate text-sm">{known ? item.unit_label : `Pista na gravação: ${item.patient_label}`}</p>
        </div>
        {known && !editing && <button type="button" onClick={() => setEditing(true)} aria-label={`Editar leito ${item.bed_label}`} className="side-row grid h-11 w-11 shrink-0 place-items-center rounded-full"><Pencil className="h-4 w-4" /></button>}
      </header>

      {!known && (
        <label className="mt-3 block">
          <span className="sr-only">Ligar a um leito</span>
          <select defaultValue="" onChange={(e) => void link(e.target.value)} className="round-field h-12 w-full rounded-full px-4 font-semibold">
            <option value="" disabled>Ligar a um leito...</option>
            {beds.map((b) => <option key={b.admissionId} value={b.admissionId}>Leito {b.bed}, {b.name}</option>)}
          </select>
        </label>
      )}

      {editing ? <Editor item={item} onDone={(next) => { setEditing(false); if (next) onChange(next); }} /> : (
        <>
          {item.goal && <p className="mt-4 text-pretty text-lg font-semibold leading-snug"><span className="glass-muted mb-0.5 block text-sm font-medium">Meta do dia</span><Said text={item.goal} item={item} onPlay={onPlay} /></p>}
          {item.alerts.length > 0 && (
            <ul className="mt-3 space-y-1 rounded-2xl bg-[color:var(--work-warn)] px-4 py-3">
              {item.alerts.map((a) => <li key={a} className="flex gap-2 leading-snug"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-label="Alerta" /><span><Said text={a} item={item} onPlay={onPlay} /></span></li>)}
            </ul>
          )}
          {item.resolved.length > 0 && (
            <div className="glass-in mt-3 space-y-1 rounded-2xl p-3">
              <p className="glass-muted text-sm">A equipe disse que já foi feito. Confirma?</p>
              {item.resolved.map((r) => (
                <div key={r.taskId} className="flex items-center gap-1">
                  <span className="min-w-0 flex-1 leading-snug">{r.text}</span>
                  <button type="button" onClick={() => void settle(r.taskId, true)} className="glass-cta h-9 rounded-full px-3.5 text-sm font-semibold">Feito</button>
                  <button type="button" onClick={() => void settle(r.taskId, false)} aria-label="Manter pendente" className="side-row grid h-9 w-9 place-items-center rounded-full"><X className="h-4 w-4" /></button>
                </div>
              ))}
            </div>
          )}
          {item.tasks.length > 0 && (
            <div className="mt-3">
              <h3 className="text-base font-semibold">Pendências</h3>
              <ul className="-ml-2 mt-0.5">{item.tasks.map((t) => <TaskRow key={t.id} task={t} item={item} onPlay={onPlay} onToggle={() => void toggle(t.id)} />)}</ul>
            </div>
          )}
          {topics.length > 0 && (
            <details className="group mt-2" open={!item.goal && !item.tasks.length}>
              <summary className="side-row -mx-2 flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-2xl px-2 font-semibold [&::-webkit-details-marker]:hidden"><ChevronDown className="h-4 w-4 -rotate-90 transition-transform group-open:rotate-0" aria-hidden="true" /> Discussão completa <span className="glass-muted text-sm font-medium">{topics.reduce((n, t) => n + item.topics[t.key]!.length, 0)}</span></summary>
              <div className="space-y-3 pb-1 pt-1">
                {topics.map((t) => (
                  <div key={t.key}>
                    <h4 className="glass-muted text-sm font-semibold">{titleOf(t.title)}</h4>
                    <ul className="mt-0.5 space-y-1">{item.topics[t.key]!.map((l) => <li key={l} className="leading-snug"><Said text={l} item={item} onPlay={onPlay} /></li>)}</ul>
                  </div>
                ))}
              </div>
            </details>
          )}
          {icu && known && (
            <details className="group">
              <summary className="side-row -mx-2 flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-2xl px-2 font-semibold [&::-webkit-details-marker]:hidden"><ChevronDown className="h-4 w-4 -rotate-90 transition-transform group-open:rotate-0" aria-hidden="true" /> Segurança <span className={cn("text-sm font-medium", missing.length ? "rounded-full bg-[color:var(--work-warn)] px-2 py-0.5" : "glass-muted")}>{missing.length ? `${missing.length} não ${missing.length === 1 ? "discutido" : "discutidos"}` : "tudo discutido"}</span></summary>
              <ul className="grid gap-x-5 gap-y-1.5 pb-1 pt-1 sm:grid-cols-2">
                {ROUND_SAFETY.map((s) => (
                  <li key={s.key} className="flex gap-2 leading-snug">{item.safety[s.key] ? <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> : <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--work-warn-ink)]" aria-hidden="true" />}
                    <span><span className="block text-sm font-semibold">{s.title}</span><span className="glass-muted block text-sm">{item.safety[s.key] ?? "Não discutido"}</span></span></li>
                ))}
              </ul>
            </details>
          )}
          {known && (
            <div className="mt-4">
              {item.approved_at ? (
                <p className="glass-muted flex min-h-11 items-center gap-2 text-sm font-semibold"><Check className="h-4 w-4" aria-hidden="true" /> {item.applied_to_round_at ? "Aprovado, evolução de hoje em rascunho" : "Aprovado"}</p>
              ) : (
                <button type="button" disabled={busy} onClick={() => void approve()} className="glass-cta flex h-12 w-full items-center justify-center gap-2 rounded-full px-6 font-semibold disabled:opacity-70 sm:w-auto">{busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Check className="h-4 w-4" aria-hidden="true" />} {busy ? "Escrevendo a evolução..." : "Aprovar e evoluir"}</button>
              )}
            </div>
          )}
        </>
      )}
    </article>
  );
}

function Editor({ item, onDone }: { item: RoundItem; onDone: (next: RoundItem | null) => void }) {
  const [goal, setGoal] = useState(item.goal);
  const [alerts, setAlerts] = useState(item.alerts.join("\n"));
  const [tasks, setTasks] = useState(item.tasks);
  const [topics, setTopics] = useState<Record<string, string>>(() => Object.fromEntries(ROUND_TOPICS.map((t) => [t.key, (item.topics[t.key] ?? []).join("\n")])));
  const [saving, setSaving] = useState(false);
  const patch = (id: string, p: Partial<RoundTask>) => setTasks((l) => l.map((t) => (t.id === id ? { ...t, ...p } : t)));
  const save = async () => {
    setSaving(true);
    const nextTopics = Object.fromEntries(Object.entries(topics).map(([k, v]) => [k, lines(v)]).filter(([, v]) => v.length)) as RoundTopics;
    // Editar o texto é conferir: a marca de dúvida sai junto com o texto antigo. Mudou depois de aprovar, aprova de novo.
    const next = await saveCard(item, { goal: goal.trim(), alerts: lines(alerts), topics: nextTopics, tasks: tasks.filter((t) => t.text.trim()).map((t) => ({ ...t, text: t.text.trim(), who: t.who.trim(), due: t.due.trim() })), approved_at: null });
    setSaving(false);
    if (next) onDone(next); else toast.error("Não consegui salvar agora.");
  };
  const field = "round-field w-full rounded-2xl px-3.5 text-base";
  return (
    <div className="mt-4 space-y-3.5">
      <label className="block text-sm font-semibold">Meta do dia<input value={goal} onChange={(e) => setGoal(e.target.value)} className={cn(field, "mt-1 h-12 font-normal")} /></label>
      <label className="block text-sm font-semibold">Alertas, um por linha<Textarea value={alerts} onChange={(e) => setAlerts(e.target.value)} rows={2} className="mt-1 text-base font-normal" /></label>
      <fieldset>
        <legend className="text-sm font-semibold">Pendências</legend>
        <div className="mt-1 space-y-2">
          {tasks.map((t) => (
            <div key={t.id} className="glass-in grid grid-cols-[1fr_1fr_auto] gap-1.5 rounded-2xl p-1.5">
              <input aria-label="Pendência" value={t.text} onChange={(e) => patch(t.id, { text: e.target.value })} placeholder="O que falta fazer" className={cn(field, "col-span-3 h-11")} />
              <input aria-label="Responsável" value={t.who} onChange={(e) => patch(t.id, { who: e.target.value })} placeholder="Responsável" className={cn(field, "h-11 min-w-0")} />
              <input aria-label="Prazo" value={t.due} onChange={(e) => patch(t.id, { due: e.target.value })} placeholder="Prazo" className={cn(field, "h-11 min-w-0")} />
              <button type="button" aria-label="Remover pendência" onClick={() => setTasks((l) => l.filter((x) => x.id !== t.id))} className="side-row grid h-11 w-11 place-items-center rounded-full"><X className="h-4 w-4" /></button>
            </div>
          ))}
          <button type="button" onClick={() => setTasks((l) => [...l, { id: crypto.randomUUID(), text: "", who: "", due: "", t: null, done: false }])} className="side-row flex h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold"><Plus className="h-4 w-4" /> Nova pendência</button>
        </div>
      </fieldset>
      {ROUND_TOPICS.filter((t) => t.key !== "pendencias" || topics[t.key]).map((t) => (
        <label key={t.key} className="block text-sm font-semibold">{titleOf(t.title)}<Textarea value={topics[t.key]} onChange={(e) => setTopics((m) => ({ ...m, [t.key]: e.target.value }))} rows={Math.max(1, Math.min(6, topics[t.key].split("\n").length))} className="mt-1 min-h-11 text-base font-normal" /></label>
      ))}
      <div className="flex gap-2">
        <button type="button" disabled={saving} onClick={() => void save()} className="glass-cta h-12 rounded-full px-6 font-semibold">{saving ? "Salvando..." : "Salvar"}</button>
        <button type="button" onClick={() => onDone(null)} className="side-row h-12 rounded-full px-5 font-semibold">Cancelar</button>
      </div>
    </div>
  );
}
