// Bateria da Admissão 2.0 e da Enfermaria na IA real (casos fictícios de cases.mjs).
// Uso, na raiz do repositório, com OPENROUTER_API_KEY no ambiente:
//   npx -y esbuild@0.21.5 ops/bateria-admissao/run.mjs --bundle --platform=node --format=esm --outfile=/tmp/b.mjs && node /tmp/b.mjs
// Cada caso imprime uma linha "RESULTADO" (regras conferidas) e uma linha "TEXTO" (JSON com o documento).
import { admissaoEmergenciaV2Prompt, admissaoEnfermariaPrompt, splitDataAlert } from "../../supabase/functions/_shared/admissao-emergencia-v2.ts";
import { CLINICAL_MODEL } from "../../supabase/functions/_shared/ai-models.ts";
import { CASES } from "./cases.mjs";

const TODAY = "22/12/2026";
const HEADER = { emergencia: "Medicina de Emergência | Admissão:", enfermaria: "Enfermaria | Admissão:" };
const TITLES = ["História da doença atual (HDA):", "Antecedentes mórbidos pessoais (AMP):", "Medicações de uso contínuo (MUC):", "Sinais vitais (SSVV):", "Exame físico (EF):", "Pareceres e avaliações:", "Impressão clínica:", "Plano terapêutico:"];
const EF_ORDER = ["EG", "ACV", "AR", "ABD", "NEURO", "EXT"];

function check(c, doc) {
  const falhas = [];
  const lines = doc.split("\n").map((l) => l.trim());
  if (!lines[0]?.startsWith(HEADER[c.setting])) falhas.push(`cabeçalho: "${lines[0]?.slice(0, 40)}"`);
  for (const t of TITLES) if (!doc.includes(t)) falhas.push(`sem título "${t}"`);
  if (/Paciente do sexo/i.test(doc)) falhas.push('"Paciente do sexo"');
  if (/^[^\n]*\b(feminina|masculina)\b/m.test(lines[3] ?? "")) falhas.push('"feminina/masculina" na abertura');
  if (c.nome && doc.includes(c.nome)) falhas.push("nome completo");
  if (c.nome && !doc.includes(c.iniciais)) falhas.push(`sem iniciais ${c.iniciais}`);
  const ef = lines.map((l) => l.split(":")[0]).filter((k) => EF_ORDER.includes(k));
  if (ef.join() !== EF_ORDER.filter((k) => ef.includes(k)).join()) falhas.push(`ordem do EF ${ef.join("/")}`);
  if (/(hor[áa]rio|data|hora) n[ãa]o informad[ao]/i.test(doc)) falhas.push('"horário não informado"');
  if (/^Leitura:/m.test(doc)) falhas.push('linha "Leitura:"');
  const esp = doc.match(/[→←↑↓≥≤±—–°•…]/g);
  if (esp) falhas.push(`caracteres especiais ${[...new Set(esp)].join("")}`);
  if (/^\d+\..*\(HD\)\s*$/m.test(doc)) falhas.push('"(HD)" nos itens');
  if (/^(Dispositivos|Antropometria):\s*N[ãa]o informado/im.test(doc)) falhas.push("campo vazio escrito");
  if (/discrep[âa]ncia/i.test(doc)) falhas.push('"discrepância"');
  for (const v of c.valores) if (!new RegExp(`(^|[^\\d,.])${v.replace(/[.,]/g, "\\$&")}(?![\\d])`).test(doc)) falhas.push(`valor ausente ${v}`);
  for (const v of c.gasoSo) {
    const fora = lines.filter((l) => new RegExp(`(^|[^\\d,.])${v.replace(/[.,]/g, "\\$&")}(?![\\d,])`).test(l) && !/^GASO/i.test(l));
    if (fora.length) falhas.push(`valor da gaso ${v} fora da linha da gaso`);
  }
  for (const re of c.proibido) if (re.test(doc)) falhas.push(`proibido ${re}`);
  if (doc.length > 4000) falhas.push(`tamanho ${doc.length}`);
  return falhas;
}

const total = { ok: 0, n: 0, custo: 0 };
for (const c of CASES) {
  const system = c.setting === "enfermaria" ? admissaoEnfermariaPrompt(TODAY) : admissaoEmergenciaV2Prompt(TODAY);
  const t0 = Date.now();
  const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: CLINICAL_MODEL, max_tokens: 6000, messages: [{ role: "system", content: system }, { role: "user", content: c.text }] }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { console.log(`RESULTADO ${c.id} | recusado ${r.status} ${JSON.stringify(d).slice(0, 200)}`); continue; }
  const { document, alert } = splitDataAlert(String(d.choices?.[0]?.message?.content ?? ""));
  const falhas = check(c, document);
  total.n++; total.ok += +!falhas.length; total.custo += d.usage?.cost ?? 0;
  console.log(`RESULTADO ${c.id} | ${falhas.length ? "FALHAS: " + falhas.join("; ") : "OK"} | ${document.length} car | US$ ${(d.usage?.cost ?? 0).toFixed(4)} | ${Date.now() - t0} ms`);
  console.log("TEXTO " + JSON.stringify({ caso: c.id, document, alert }));
}
console.log(`TOTAL ${total.ok}/${total.n} sem falha | modelo ${CLINICAL_MODEL} | US$ ${total.custo.toFixed(4)}`);
