// Uso: node scripts/render.mjs <composição> [--stills 30,60,...] [--out arquivo.mp4]
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const id = process.argv[2] ?? "modo-escuta";
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const stills = arg("--stills");
const out = arg("--out") ?? path.resolve(__dirname, `../out/${id}.mp4`);
const browserExecutable = "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell";

const serveUrl = await bundle({ entryPoint: path.resolve(__dirname, "../src/index.ts"), publicDir: path.resolve(__dirname, "../public") });
const chromiumOptions = { gl: "swangle" };
const composition = await selectComposition({ serveUrl, id, browserExecutable, chromiumOptions });

if (stills) {
  const dir = arg("--dir") ?? path.resolve(__dirname, "../out/stills");
  fs.mkdirSync(dir, { recursive: true });
  for (const fr of stills.split(",").map(Number)) {
    await renderStill({ composition, serveUrl, frame: fr, output: `${dir}/${id}-${fr}.png`, browserExecutable, chromiumOptions, overwrite: true, scale: 0.5 });
    console.log("still", fr);
  }
} else {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  let last = -1;
  await renderMedia({
    composition, serveUrl, codec: "h264", crf: 18, outputLocation: out, browserExecutable, chromiumOptions,
    concurrency: 2, timeoutInMilliseconds: 180000, audioCodec: "aac", audioBitrate: "192k",
    onProgress: ({ progress }) => { const p = Math.floor(progress * 10); if (p !== last) { last = p; console.log("progress", p * 10, "%"); } },
  });
  console.log("ok", out);
}
