// Refaz o topo instantâneo da página de vendas em index.html a partir da própria página.
// Uso: com o app rodando em http://127.0.0.1:8080 (npx vite --port 8080), node ops/landing-shell.mjs
// O robô fica de fora (só o espaço): as imagens dele têm nome gerado na publicação.
import fs from "fs";
import { createRequire } from "module";
const { chromium } = createRequire(import.meta.url)("playwright");
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
await p.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded" });
await p.waitForSelector("#lead-form");
const html = await p.evaluate(() => {
  const root = document.querySelector(".sales").cloneNode(true);
  root.id = "ms-shell";
  const main = root.querySelector("main");
  [...main.children].slice(1).forEach((e) => e.remove());
  root.querySelector("footer")?.remove();
  [...root.children].slice(2).forEach((e) => e.remove()); // barra do telefone, dúvidas e janela
  root.querySelectorAll("[data-ms-robot]").forEach((e) => { e.innerHTML = ""; });
  // As fotos só carregam depois do React; um círculo do mesmo tamanho guarda o lugar.
  root.querySelectorAll("img").forEach((e) => {
    if (!e.closest("p")) return e.remove();
    const s = document.createElement("span");
    s.className = `block bg-foreground/10 ${e.className}`;
    e.replaceWith(s);
  });
  const google = [...root.querySelectorAll("#lead-form button")].find((e) => /Google/.test(e.textContent));
  google?.setAttribute("data-ms-action", "google");
  root.querySelectorAll("button").forEach((e) => e.removeAttribute("disabled"));
  return root.outerHTML;
});
await b.close();
const page = fs.readFileSync("index.html", "utf8");
const from = page.indexOf('<div id="root">'), to = page.indexOf("<script>", from);
if (from < 0 || to < 0 || !/data-ms-form/.test(html)) throw new Error("não encontrei o topo");
fs.writeFileSync("index.html", `${page.slice(0, from)}<div id="root">${html}</div>\n    ${page.slice(to)}`);
console.log("topo atualizado:", html.length, "letras");
