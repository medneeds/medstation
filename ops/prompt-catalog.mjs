#!/usr/bin/env node
// Gera supabase/functions/admin-prompts/generated.ts para a Central de prompts do painel:
// - SOURCE_PROMPTS: todo texto longo (prompt) das funções do servidor, com arquivo, linha e nome;
// - DEV_DOCS: orientações e comandos de desenvolvimento (AGENTS.md, CLAUDE.md, ops/, CI, scripts).
// Rode depois de mudar um prompt ou uma orientação:  node ops/prompt-catalog.mjs
// O teste src/lib/__tests__/admin-prompts.test.ts falha se o arquivo gerado estiver desatualizado.
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ROOT = join(fileURLToPath(import.meta.url), "..", "..");
const FUNCTIONS = join(ROOT, "supabase/functions");
export const OUT = join(FUNCTIONS, "admin-prompts/generated.ts");
/** Texto a partir deste tamanho é tratado como prompt (os curtos são rótulos e mensagens). */
export const MIN_PROMPT_CHARS = 400;
/** Textos mais curtos entram quando o nome ou o começo mostram que são instrução para a IA. */
export const MIN_NAMED_PROMPT_CHARS = 120;
const PROMPT_NAME = /prompt|system|instru|rules|regras|^BASE$/i;
const PROMPT_START = /^\s*(Você (é|extrai|recebe|organiza|transforma|lê|corrige)|Responda|Transcreva|Extraia|Experimento|Analise|Gere)\b/;
const looksLikeSql = (s) => /^\s*(select|with|insert|update|delete)\b/i.test(s);

const SKIP_DIRS = new Set(["admin-prompts", "node_modules"]);
// E-mails e páginas em HTML não são prompts de IA.
const looksLikeMarkup = (s) => /^\s*</.test(s) || (s.match(/<\/?(div|table|td|tr|p|a|span|html|body)\b/gi) ?? []).length > 3;

function walk(dir, out = []) {
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { if (!SKIP_DIRS.has(name)) walk(p, out); continue; }
    if (name.endsWith(".ts") && !/_test\.ts$|\.test\.ts$|\.d\.ts$/.test(name)) out.push(p);
  }
  return out;
}

function nameOf(node) {
  for (let n = node.parent; n; n = n.parent) {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name)) return n.name.text;
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(n.left)) return n.left.text;
    if (ts.isPropertyAssignment(n) && (ts.isIdentifier(n.name) || ts.isStringLiteral(n.name))) return n.name.text;
    if ((ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n)) && n.name) return `${n.name.getText()}()`;
    if (ts.isReturnStatement(n)) {
      for (let f = n.parent; f; f = f.parent) {
        if (ts.isFunctionDeclaration(f) && f.name) return `${f.name.text}() (retorno)`;
        if (ts.isVariableDeclaration(f) && ts.isIdentifier(f.name)) return `${f.name.text}() (retorno)`;
      }
    }
    if (ts.isSourceFile(n)) break;
  }
  return "(texto sem nome)";
}

/** content de uma mensagem { role: "system", content: `...` } */
function isSystemContent(node) {
  const prop = node.parent;
  if (!prop || !ts.isPropertyAssignment(prop) || prop.name.getText() !== "content") return false;
  const obj = prop.parent;
  return ts.isObjectLiteralExpression(obj) && obj.properties.some((p) => ts.isPropertyAssignment(p) && p.name.getText() === "role" && /system/.test(p.initializer.getText()));
}

export function scanSourcePrompts() {
  const found = [];
  for (const file of walk(FUNCTIONS)) {
    const text = readFileSync(file, "utf8");
    const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
    const rel = relative(ROOT, file).split("\\").join("/");
    const visit = (node) => {
      const isLit = ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node) || ts.isStringLiteral(node);
      if (isLit && !(node.parent && (ts.isTemplateSpan(node.parent) || ts.isTemplateExpression(node.parent)))) {
        // Texto como está no código: ${...} aparece como escrito (são as partes que mudam).
        const raw = ts.isStringLiteral(node) ? node.text : text.slice(node.getStart(sf) + 1, node.getEnd() - 1);
        const name = nameOf(node);
        const isPrompt = raw.length >= MIN_PROMPT_CHARS
          || (raw.length >= MIN_NAMED_PROMPT_CHARS && (PROMPT_NAME.test(name.replace(/\(.*$/, "")) || PROMPT_START.test(raw) || isSystemContent(node)));
        if (isPrompt && !looksLikeMarkup(raw) && !looksLikeSql(raw)) {
          const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
          const fn = rel.split("/")[2];
          found.push({ id: `${rel}:${line}`, fn, file: rel, line, name, chars: raw.length, text: raw });
          return; // um texto longo não tem outro dentro que interesse
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  return found;
}

const DOC_FILES = [
  ["orientacoes", "AGENTS.md", "Regras gerais do projeto (lidas por toda IA que trabalha no código)"],
  ["orientacoes", "supabase/functions/AGENTS.md", "Regras das funções do servidor (pagamentos, acesso, admin)"],
  ["orientacoes", "supabase/functions/agent-chat/AGENTS.md", "Regras do chat dos assistentes"],
  ["orientacoes", "supabase/functions/structure-anamnesis/AGENTS.md", "Regras do Modo Escuta"],
  ["orientacoes", "remotion/CLAUDE.md", "Projeto de vídeos (Remotion)"],
  ["orientacoes", "README.md", "README do repositório"],
  ["orientacoes", "supabase/vps-setup/README.md", "Montagem do Supabase na VPS (produção): ordem dos SQL, cron e onde ficam as chaves (sem valores)"],
  ["orientacoes", "remotion/README.md", "README do projeto de vídeos"],
  ["comandos", "ops/sync-functions.sh", "Publica as funções na VPS (com cópia de segurança e conferência)"],
  ["comandos", "ops/deploy-zero-lovable.sh", "Migração sem Lovable: funções e chaves na VPS"],
  ["comandos", "ops/deploy-black-reaberta.sh", "Publicação da Black reaberta"],
  ["comandos", "ops/landing-shell.mjs", "Regera a cópia estática do topo da página inicial (index.html)"],
  ["comandos", "ops/compare-ia/run.mjs", "Compara modelos de IA com casos fictícios antes de trocar o modelo forte"],
  ["comandos", "ops/compare-ia/cases.ts", "Casos fictícios do compare-ia"],
  ["comandos", "ops/bateria-admissao/run.mjs", "Bateria de casos da Admissão"],
  ["comandos", "ops/bateria-admissao/cases.mjs", "Casos da bateria de Admissão"],
  ["comandos", "ops/prompt-catalog.mjs", "Gera esta Central de prompts"],
  ["comandos", ".github/workflows/validate.yml", "Verificação automática no GitHub (CI)"],
  ["comandos", "supabase/config.toml", "Configuração das funções (quem exige login)"],
  ["comandos", "supabase/functions/deno.jsonc", "Configuração do Deno das funções"],
  ["documentos", "docs/linha-de-planos.md", "Linha de planos"],
  ["documentos", "docs/p0-conversion-access-rollout.md", "Plano de conversão e acesso"],
  ["documentos", "docs/whatsapp-recuperacao.md", "Recuperação por WhatsApp"],
];

export function collectDevDocs() {
  const docs = DOC_FILES.flatMap(([kind, path, summary]) => {
    try { return [{ id: path, kind, path, summary, text: readFileSync(join(ROOT, path), "utf8") }]; }
    catch { return []; }
  });
  const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
  const scripts = Object.entries(pkg.scripts ?? {}).map(([k, v]) => `npm run ${k}\n  ${v}`).join("\n\n");
  docs.push({ id: "package.json#scripts", kind: "comandos", path: "package.json", summary: "Comandos do app (npm run ...)", text: scripts });
  docs.push({
    id: "ambiente-nuvem",
    kind: "orientacoes",
    path: "(fora do repositório)",
    summary: "Ambiente de nuvem do Claude Code",
    text: "A rede liberada, o script de instalação e as chaves do ambiente de nuvem do Claude Code ficam nas configurações do ambiente em claude.ai, não no repositório. Por isso não aparecem aqui; as regras que a IA segue no código são os AGENTS.md acima.",
  });
  return docs;
}

export function renderGenerated() {
  const source = scanSourcePrompts();
  const docs = collectDevDocs();
  return `// GERADO por ops/prompt-catalog.mjs. Não edite à mão: rode \`node ops/prompt-catalog.mjs\`.\n`
    + `// Textos longos das funções do servidor e orientações de desenvolvimento, para a Central de prompts.\n\n`
    + `export interface SourcePrompt { id: string; fn: string; file: string; line: number; name: string; chars: number; text: string }\n`
    + `export interface DevDoc { id: string; kind: "orientacoes" | "comandos" | "documentos"; path: string; summary: string; text: string }\n\n`
    + `export const SOURCE_PROMPTS: SourcePrompt[] = ${JSON.stringify(source, null, 1)};\n\n`
    + `export const DEV_DOCS: DevDoc[] = ${JSON.stringify(docs, null, 1)};\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const out = renderGenerated();
  writeFileSync(OUT, out);
  console.log(`OK: ${relative(ROOT, OUT)} (${(out.length / 1024).toFixed(0)} KB)`);
}
