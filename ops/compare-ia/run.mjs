// Compara IAs nos textos clínicos da MedStation, só com casos fictícios.
// Uso, na raiz do repositório e com OPENROUTER_API_KEY no ambiente:
//   npx -y esbuild@0.21.5 ops/compare-ia/run.mjs --bundle --platform=node --format=esm --outfile=/tmp/c.mjs && node /tmp/c.mjs modelo1,modelo2 [repetições] [textos]
// "deve" e "nao" são sinais automáticos: a decisão de trocar é de quem lê os textos.
import fs from "fs";
import { documentPromptFor, cleanDocument } from "../../supabase/functions/structure-anamnesis/clinical-context.ts";
import { prescriptionPromptFor, cleanPrescription } from "../../supabase/functions/structure-anamnesis/prescription.ts";
import { ROUND_CARD_PROMPT, buildCardPrompt, formatCard, validateCards } from "../../supabase/functions/round-structure/card.ts";
import { extractJsonObject } from "../../supabase/functions/round-structure/topics.ts";
import { MEDISCUSS_FIDELITY_RULES, mediscussSpecialtyFocus } from "../../supabase/functions/agent-chat/mediscuss.ts";
import { admissaoEmergenciaV2Prompt } from "../../supabase/functions/_shared/admissao-emergencia-v2.ts";
import { EXAM_LINES_RULES, EXAM_NAMED_VALUES_RULE, examPlaceholders, unnamedExamValues } from "../../supabase/functions/_shared/exam-lines.ts";
import { ESCUTA, RECEITA, ROUND, MEDISCUSS, ADMISSAO } from "./cases.ts";

const [models = "openai/gpt-6-astra,openai/gpt-6.2-sol", reps = "1", show] = process.argv.slice(2);
const src = fs.readFileSync("supabase/functions/agent-chat/index.ts", "utf8");
const start = src.indexOf("mediscuss: `MEDISCUSS") + "mediscuss: `".length;
const mediscussPrompt = src.slice(start, src.indexOf("${contextData}", start)) + MEDISCUSS_FIDELITY_RULES;
// Admissão Completa do Clínicus, tirada do index.ts como o Mediscuss (sem o contexto do paciente).
const cStart = src.indexOf("const aheV2EmergenciaPrompt = `") + "const aheV2EmergenciaPrompt = `".length;
const completaPrompt = src.slice(cStart, src.indexOf("${contextData}`;", cStart)).replaceAll("${EXAM_NAMED_VALUES_RULE}", EXAM_NAMED_VALUES_RULE).replaceAll("${EXAM_LINES_RULES}", EXAM_LINES_RULES);
// Linhas de exame com valor sem sigla viram "suspeita" no resumo (relato de médicos, dez/2026).
const labLines = (t) => t.split("\n").filter((l) => /^(LAB|GASO)/i.test(l.trim()));
const unnamed = (t) => labLines(t).flatMap(unnamedExamValues);
const P = [["P1", "01", "Marina Exemplo", "Pneumonia", 4], ["P2", "02", "João Teste", "Pós-operatório", 2]].map(([ref, bed, name, diagnosis, dayOfStay]) => ({ ref, admissionId: ref, bed, unit: "UTI", name, diagnosis, dayOfStay, prior: [] }));
const toLines = (l) => l.map(([t, voice, text]) => ({ t, voice, ref: null, text }));
const talk = (t) => `Transcrição da consulta (Médico / Paciente / Acompanhante):\n\n${t}`;
const TASKS = [
  { name: "Escuta, documento", cases: ESCUTA, system: documentPromptFor("consultorio"), user: (c) => talk(c.text), out: cleanDocument },
  { name: "Escuta, receita", cases: RECEITA, system: prescriptionPromptFor("consultorio"), user: (c) => talk(c.text), out: cleanPrescription },
  { name: "Round", cases: ROUND, system: ROUND_CARD_PROMPT, user: (c) => buildCardPrompt({ roundDate: "2026-12-16", team: ["Medicina", "Enfermagem", "Fisioterapia"], all: P, focus: P, first: true, lines: toLines(c.lines) }),
    out: (t) => { let n = 0; return validateCards(extractJsonObject(t), P, { duration: 90, newId: () => `i${++n}`, allowUnknown: true }).map((c) => `LEITO ${c.bedLabel ?? "?"}\n${formatCard(c)}`).join("\n\n"); } },
  { name: "Admissão Completa", cases: ADMISSAO, system: completaPrompt, user: (c) => c.text, out: (t) => t },
  { name: "Admissão Emergência 2.0", cases: ADMISSAO, system: admissaoEmergenciaV2Prompt("20/12/2026"), user: (c) => c.text, out: (t) => t },
  { name: "Mediscuss", cases: MEDISCUSS, system: (c) => mediscussPrompt + mediscussSpecialtyFocus(c.specialty), user: (c) => c.text, out: (t) => t },
];
const total = {};
for (const task of TASKS) for (const c of task.cases) for (const model of models.split(",")) for (let i = 0; i < +reps; i++) {
  const t0 = Date.now();
  const r = await fetch("https://openrouter.ai/api/v1/chat/completions", { method: "POST", headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, max_tokens: 4000, messages: [{ role: "system", content: typeof task.system === "function" ? task.system(c) : task.system }, { role: "user", content: task.user(c) }] }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { console.log(`${task.name} | ${c.id} | ${model} | recusado ${r.status}`); continue; }
  const text = task.out(String(d.choices?.[0]?.message?.content ?? ""));
  const faltou = c.deve.filter((x) => !x.test(text)).map(String), inventou = c.nao.filter((x) => x.test(text)).map(String);
  const semSigla = unnamed(text);
  if (semSigla.length) inventou.push(`valor sem sigla: ${semSigla.slice(0, 5).join(", ")}`);
  const vazios = labLines(text).flatMap(examPlaceholders);
  if (vazios.length) inventou.push(`exame não registrado escrito: ${vazios.slice(0, 5).join(", ")}`);
  const s = (total[model] ??= { ok: 0, faltou: 0, inventou: 0, custo: 0, ms: 0, n: 0 });
  s.n++; s.ok += +(!faltou.length && !inventou.length); s.faltou += faltou.length; s.inventou += inventou.length; s.custo += d.usage?.cost ?? 0; s.ms += Date.now() - t0;
  console.log(`${task.name} | ${c.id} | ${model} | faltou ${faltou.join(" ") || "nada"} | suspeita ${inventou.join(" ") || "nada"} | US$ ${(d.usage?.cost ?? 0).toFixed(4)} | ${Date.now() - t0} ms`);
  if (show && i === 0) console.log("TEXTO " + JSON.stringify({ tarefa: task.name, caso: c.id, model, text }));
}
console.log(JSON.stringify(total));
