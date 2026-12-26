// Confere uma pasta de vídeos de tutorial ANTES de subir ao armazenamento "tutoriais":
//   node ops/tutoriais-check.mjs <pasta>
// Para cada tutorial de src/lib/tutorials.ts exige vídeo 1920×1080, Stories 1080×1920 (H.264 + AAC,
// moov no início para tocar sem baixar tudo) e capa JPG; imprime tamanho, duração e md5 para o campo files.
// Só lê: não copia, não converte, não envia nada.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, openSync, readSync, closeSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const dir = process.argv[2];
if (!dir || !existsSync(dir)) { console.error("uso: node ops/tutoriais-check.mjs <pasta>"); process.exit(2); }
const src = readFileSync(new URL("../src/lib/tutorials.ts", import.meta.url), "utf8");
const ids = [...src.matchAll(/\{ id: "([0-9]{2}-[a-z-]+)"/g)].map(m => m[1]);

const md5 = f => createHash("md5").update(readFileSync(f)).digest("hex");
const probe = f => JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", f], { encoding: "utf8" }));
/** moov antes de mdat = "faststart": o navegador começa a tocar sem baixar o arquivo inteiro. */
function faststart(f) {
  const fd = openSync(f, "r"); const head = Buffer.alloc(8); let pos = 0; const size = statSync(f).size;
  try {
    while (pos < size) {
      if (readSync(fd, head, 0, 8, pos) < 8) return false;
      const len = head.readUInt32BE(0), type = head.toString("latin1", 4, 8);
      if (type === "moov") return true;
      if (type === "mdat") return false;
      let step = len;
      if (len === 1) { const big = Buffer.alloc(8); readSync(fd, big, 0, 8, pos + 8); step = Number(big.readBigUInt64BE(0)); }
      if (step < 8) return false;
      pos += step;
    }
    return false;
  } finally { closeSync(fd); }
}

let bad = 0; const manifest = {};
const fail = (m) => { bad++; console.log("  FALHA:", m); };
for (const id of ids) {
  console.log(id);
  const entry = {};
  for (const [kind, name, w, h] of [["video", `${id}.mp4`, 1920, 1080], ["stories", `${id}-stories.mp4`, 1080, 1920], ["poster", `${id}.jpg`, 0, 0]]) {
    const f = path.join(dir, name);
    if (!existsSync(f)) { fail(`${name} ausente`); continue; }
    const bytes = statSync(f).size, sum = md5(f);
    entry[kind] = { bytes, md5: sum };
    if (kind === "poster") {
      const v = probe(f).streams[0];
      if (v.codec_name !== "mjpeg") fail(`${name} não é JPG`);
      console.log(`  ${name}: ${v.width}×${v.height}, ${(bytes / 1024).toFixed(0)} KB`);
      continue;
    }
    const p = probe(f), v = p.streams.find(s => s.codec_type === "video"), a = p.streams.find(s => s.codec_type === "audio");
    const secs = Number(p.format.duration);
    if (!v || v.codec_name !== "h264") fail(`${name}: vídeo não é H.264`);
    if (v && (v.width !== w || v.height !== h)) fail(`${name}: ${v.width}×${v.height}, esperado ${w}×${h}`);
    if (!a || a.codec_name !== "aac") fail(`${name}: sem áudio AAC`);
    if (!faststart(f)) fail(`${name}: moov no fim (rodar ffmpeg -c copy -movflags +faststart numa CÓPIA)`);
    if (bytes > 95 * 1024 * 1024) fail(`${name}: acima de 95 MB`);
    if (kind === "video") entry.seconds = Math.round(secs);
    console.log(`  ${name}: ${v?.width}×${v?.height}, ${secs.toFixed(1)} s, ${(bytes / 1048576).toFixed(1)} MB, md5 ${sum}`);
  }
  manifest[id] = entry;
}
console.log("\nManifesto (campos seconds e files de cada tutorial):\n" + JSON.stringify(manifest, null, 1));
console.log(bad ? `\n${bad} problema(s): não suba ainda.` : "\nTudo conferido.");
process.exit(bad ? 1 : 0);
