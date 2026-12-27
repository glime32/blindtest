// Garde une copie de l'appli qui tourne sur la télé, lue par son inspecteur, et dit ce qui change par rapport à un commit.
//   node tools/copier-tele.mjs PORT DOSSIER [COMMIT]     (code 3 : la télé a autre chose que ce commit)
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
const [port, dossier, commit = "HEAD"] = process.argv.slice(2);
const R = new URL("..", import.meta.url).pathname;

const pages = await fetch(`http://127.0.0.1:${port}/json`).then(r => r.json());
const ws = new WebSocket(pages.find(p => p.type === "page").webSocketDebuggerUrl);
await new Promise((ok, non) => { ws.onopen = ok; ws.onerror = non; });
let n = 0;
const attentes = new Map(), fichiers = new Map();
ws.onmessage = m => {
  const d = JSON.parse(m.data), x = d.params;
  if (attentes.has(d.id)) attentes.get(d.id)(d);
  if (d.method === "Debugger.scriptParsed" && x.url) fichiers.set(x.url, async () => (await appel("Debugger.getScriptSource", { scriptId: x.scriptId })).scriptSource);
  if (d.method === "CSS.styleSheetAdded" && x.header.sourceURL) fichiers.set(x.header.sourceURL, async () => (await appel("CSS.getStyleSheetText", { styleSheetId: x.header.styleSheetId })).text);
};
const appel = (method, params = {}) => new Promise((ok, non) => {
  attentes.set(++n, d => d.error ? non(new Error(d.error.message)) : ok(d.result));
  setTimeout(() => non(new Error(method + " : pas de réponse")), 15000).unref();
  ws.send(JSON.stringify({ id: n, method, params }));
});
for (const x of ["Page", "Debugger", "DOM", "CSS"]) await appel(x + ".enable");
await new Promise(r => setTimeout(r, 500));
const { frame } = (await appel("Page.getResourceTree")).frameTree;
const base = frame.url.split(/[?#]/)[0].replace(/[^/]*$/, "");
fichiers.delete(frame.url);
const page = await appel("Runtime.evaluate", { expression: "document.documentElement.outerHTML", returnByValue: true });
fichiers.set(base + "index.html", async () => page.result.value);
const autres = [];
let lus = 0;
for (const [url, texteDe] of fichiers) {
  const nom = url.split(/[?#]/)[0].slice(base.length);
  if (!url.startsWith(base) || nom.includes("..") || nom === "wifi.local.js") continue;
  const texte = await texteDe();
  mkdirSync(dirname(join(dossier, nom)), { recursive: true });
  writeFileSync(join(dossier, nom), texte);
  lus++;
  if (nom === "index.html") continue; // la page telle qu'affichée, pas le fichier
  let ici = null;
  try { ici = execFileSync("git", ["-C", R, "show", `${commit}:${nom}`], { encoding: "utf8", maxBuffer: 1e8, stdio: ["ignore", "pipe", "ignore"] }); } catch {}
  if (ici !== texte) autres.push(nom);
}
ws.close();
if (lus < 5) { console.log(`Copie incomplète : ${lus} fichiers`); process.exit(1); }
console.log(`${lus} fichiers copiés dans ${dossier}`);
console.log(autres.length ? `Différents de ${commit} : ${autres.join(", ")}` : `Identiques à ${commit}`);
process.exit(autres.length ? 3 : 0);
