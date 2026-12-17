import { ROUND_TEAM, type RoundItem, type RoundSession } from "./data";
import { formatClock, ROUND_TOPICS } from "@/lib/wardRound";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Tira o nome do paciente de um texto: nome completo e combinações do primeiro com os outros nomes. */
export function withoutName(text: string, name: string | null): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return text;
  const safe = parts.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return text.replace(new RegExp(`(?<![\\p{L}])${safe[0]}(?:\\s+(?:${safe.slice(1).join("|") || "(?!)"}))*(?![\\p{L}])`, "giu"), "paciente");
}

/** Ata do round para imprimir ou salvar em PDF. */
export function ataHtml(s: RoundSession, items: RoundItem[], opts: { names: boolean }): string {
  const t = (x: string, it: RoundItem) => esc(opts.names ? x : withoutName(x, it.patient_label));
  const li = (list: string[], it: RoundItem) => `<ul>${list.map((l) => `<li>${t(l, it)}</li>`).join("")}</ul>`;
  const date = s.round_date.split("-").reverse().join("/");
  const beds = items.map((it) => {
    const topics = ROUND_TOPICS.filter((k) => it.topics[k.key]?.length).map((k) => `<p><b>${esc(k.title.charAt(0) + k.title.slice(1).toLowerCase())}:</b> ${it.topics[k.key]!.map((l) => t(l, it)).join("; ")}</p>`).join("");
    const tasks = it.tasks.map((k) => `<li>${k.done ? "☑" : "☐"} ${t(k.text, it)} <i>${esc([k.who || "responsável a definir", k.due || "prazo a definir"].join(", "))}</i></li>`).join("");
    const who = it.admission_id ? `Leito ${esc(it.bed_label ?? "")}${opts.names ? ` · ${esc(it.patient_label ?? "")}` : ""}` : "Paciente não identificado";
    return `<section><h2>${who}${it.unit_label ? `<small>${esc(it.unit_label)}</small>` : ""}</h2>${it.goal ? `<p class="goal"><b>Meta do dia:</b> ${t(it.goal, it)}</p>` : ""}${it.alerts.length ? `<div class="al"><b>Alertas</b>${li(it.alerts, it)}</div>` : ""}${topics}${tasks ? `<b>Pendências</b><ul class="tk">${tasks}</ul>` : ""}</section>`;
  }).join("");
  const team = s.team.map((k) => ROUND_TEAM.find((r) => r.key === k)?.title).filter(Boolean).join(", ");
  const unchecked = items.some((i) => !i.approved_at);
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Ata do round ${date}</title><style>
@page{size:A4;margin:12mm}*{box-sizing:border-box}body{font:9.5pt/1.35 system-ui,sans-serif;color:#10231c;margin:0;padding:12px}
header{display:flex;justify-content:space-between;gap:16px;border-bottom:1.5px solid #1c6b4e;padding-bottom:6px;margin-bottom:8px}h1{font-size:15pt;margin:0}header p{margin:2px 0 0;color:#41574e}
main{columns:2;column-gap:8mm}section{break-inside:avoid;border:1px solid #c9d8d1;border-radius:6px;padding:6px 8px;margin:0 0 7px}h2{font-size:10.5pt;margin:0 0 3px;display:flex;justify-content:space-between;gap:8px}small{font-weight:400;color:#41574e}
p{margin:2px 0}ul{margin:1px 0 3px;padding-left:14px}.tk{list-style:none;padding:0}.goal{background:#e9f4ee;padding:3px 5px;border-radius:4px}.al b{color:#9a3412}i{color:#41574e}footer{margin-top:6px;color:#41574e;font-size:8pt}
@media(max-width:600px){main{columns:1}}</style></head><body><header><div><h1>Ata do round multidisciplinar</h1><p>${esc(s.unit_name ?? "")}${team ? ` · Equipe: ${esc(team)}` : ""}</p></div><p>${date}<br>${formatClock(s.duration_seconds)} de discussão</p></header><main>${beds}</main><footer>Documento de apoio feito a partir da gravação do round na MedStation.${unchecked ? " Há leitos ainda não revisados pelo médico." : " Revisado pelo médico."}</footer></body></html>`;
}
