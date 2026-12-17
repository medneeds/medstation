// Compara IAs nos textos clínicos da MedStation, só com casos fictícios.
// Uso, na raiz do repositório e com OPENROUTER_API_KEY no ambiente:
//   npx -y esbuild@0.21.5 ops/compare-ia/run.mjs --bundle --platform=node --format=esm --outfile=/tmp/c.mjs && node /tmp/c.mjs modelo1,modelo2 [repetições] [textos]
// "deve" e "nao" são sinais automáticos: a decisão de trocar é de quem lê os textos.
import fs from "fs";
import { documentPromptFor, cleanDocument } from "../../supabase/functions/structure-anamnesis/clinical-context.ts";
import { prescriptionPromptFor, cleanPrescription } from "../../supabase/functions/structure-anamnesis/prescription.ts";
import { ROUND_CARD_PROMPT, buildCardPrompt, formatCard, validateCards } from "../../supabase/functions/round-structure/card.ts";
import { extractJsonObject } from "../../supabase/functions/round-structure/topics.ts";
import { MEDISCUSS_FIDELITY_RULES } from "../../supabase/functions/agent-chat/mediscuss.ts";
import { ESCUTA, RECEITA, ROUND, MEDISCUSS } from "./cases.ts";

const [models = "openai/gpt-6-astra,openai/gpt-6.2-sol", reps = "1", show] = process.argv.slice(2);
const src = fs.readFileSync("supabase/functions/agent-chat/index.ts", "utf8");
const start = src.indexOf("mediscuss: `MEDISCUSS") + "mediscuss: `".length;
const mediscussPrompt = src.slice(start, src.indexOf("${contextData}", start)) + MEDISCUSS_FIDELITY_RULES;
const P = [["P1", "01", "Marina Exemplo", "Pneumonia", 4], ["P2", "02", "João Teste", "Pós-operatório", 2]].map(([ref, bed, name, diagnosis, dayOfStay]) => ({ ref, admissionId: ref, bed, unit: "UTI", name, diagnosis, dayOfStay, prior: [] }));
const L = [[0, "1A", "Começando pelo leito um, dona Marina, quarto dia de pneumonia. A meta de hoje é testar a respiração espontânea. Enfermagem, colher hemocultura antes do antibiótico de hoje à tarde."], [15, "1B", "Fisioterapia aqui. Reduzi a PEEP de oito para seis e ela tolerou bem. Secreção ainda espessa."], [24, "1A", "Próximo. Leito dois, seu João, dor controlada, liberar dieta líquida. Precisa repetir o potássio."]].map(([t, voice, text]) => ({ t, voice, ref: null, text }));
const talk = (t) => `Transcrição da consulta (Médico / Paciente / Acompanhante):\n\n${t}`;
const TASKS = [
  { name: "Escuta, documento", cases: ESCUTA, system: documentPromptFor("consultorio"), user: (c) => talk(c.text), out: cleanDocument },
  { name: "Escuta, receita", cases: RECEITA, system: prescriptionPromptFor("consultorio"), user: (c) => talk(c.text), out: cleanPrescription },
  { name: "Round", cases: ROUND, system: ROUND_CARD_PROMPT, user: () => buildCardPrompt({ roundDate: "2026-12-16", team: ["Medicina", "Enfermagem", "Fisioterapia"], all: P, focus: P, first: true, lines: L }),
    out: (t) => { let n = 0; return validateCards(extractJsonObject(t), P, { duration: 60, newId: () => `i${++n}`, allowUnknown: true }).map((c) => `LEITO ${c.bedLabel ?? "?"}\n${formatCard(c)}`).join("\n\n"); } },
  { name: "Mediscuss", cases: MEDISCUSS, system: mediscussPrompt, user: (c) => c.text, out: (t) => t },
];
const total = {};
for (const task of TASKS) for (const c of task.cases) for (const model of models.split(",")) for (let i = 0; i < +reps; i++) {
  const t0 = Date.now();
  const r = await fetch("https://openrouter.ai/api/v1/chat/completions", { method: "POST", headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, max_tokens: 4000, messages: [{ role: "system", content: task.system }, { role: "user", content: task.user(c) }] }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { console.log(`${task.name} | ${model} | recusado ${r.status}`); continue; }
  const text = task.out(String(d.choices?.[0]?.message?.content ?? ""));
  const faltou = c.deve.filter((x) => !x.test(text)).map(String), inventou = c.nao.filter((x) => x.test(text)).map(String);
  const s = (total[model] ??= { ok: 0, faltou: 0, inventou: 0, custo: 0, ms: 0, n: 0 });
  s.n++; s.ok += +(!faltou.length && !inventou.length); s.faltou += faltou.length; s.inventou += inventou.length; s.custo += d.usage?.cost ?? 0; s.ms += Date.now() - t0;
  console.log(`${task.name} | ${model} | faltou ${faltou.join(" ") || "nada"} | suspeita ${inventou.join(" ") || "nada"} | US$ ${(d.usage?.cost ?? 0).toFixed(4)} | ${Date.now() - t0} ms`);
  if (show) console.log(text + "\n");
}
console.log(JSON.stringify(total));
