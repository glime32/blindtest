// Écoute chaque extrait en entier (ffmpeg) et mesure la force du son là où le jeu le fait partir.
//   node tools/mesurer-debuts.mjs [thème|tous] [un sur N] [Mo par seconde]
// Ce qui est déjà écouté est gardé dans tools/cache/debuts.json : relancer ne reprend que le reste.
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const { pistes } = require("../jeu/morceaux.js"), Debut = require("../jeu/debut.js");
const [theme = "tous", pas = 1, debit = 1] = process.argv.slice(2);
const l = pistes.filter(p => theme === "tous" || p.th === theme).filter((_, i) => i % pas === 0);
const pause = ms => new Promise(r => setTimeout(r, ms));
const decoder = octets => new Promise((ok, non) => {
  const f = spawn("ffmpeg", ["-v", "error", "-i", "pipe:0", "-ac", "1", "-ar", "44100", "-f", "f32le", "pipe:1"], { stdio: ["pipe", "pipe", "ignore"] });
  const morceaux = [];
  f.stdout.on("data", d => morceaux.push(d));
  f.on("close", () => { const b = Buffer.concat(morceaux); ok(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length - b.length % 4))); });
  f.on("error", non);
  f.stdin.on("error", () => {});
  f.stdin.end(octets);
});
const part = (pr, de, s) => { const i = Math.round(de / Debut.PAS); return Debut.force(pr.slice(i, i + Math.round(s / Debut.PAS))) / (Debut.force(pr) || 1); };

const DEJA = new URL("cache/debuts.json", import.meta.url).pathname;
mkdirSync(new URL("cache", import.meta.url).pathname, { recursive: true });
const deja = existsSync(DEJA) ? JSON.parse(readFileSync(DEJA, "utf8")) : {};
let quand = 0, i = 0, faits = 0;
const garder = () => {
  writeFileSync(DEJA, JSON.stringify(deja));
  if (process.env.CALCUL_AVANCEMENT) writeFileSync(process.env.CALCUL_AVANCEMENT, `${faits} ${l.length} ${Math.round(l.length * 0.48 / debit)} extraits écoutés\n`);
};
const rates = [], mesures = [];
const faible = m => m[1][1] < 0.7 || m[5][1] < 0.6 || m[30][2] < 0.3 ? "départ faible : " + JSON.stringify(m) : "";
async function un(p) {
  const garde = deja[p.s + p.i];
  if (garde) { mesures.push(garde); return faible(garde); }
  for (let essai = 0; essai < 3; essai++) {
    const t = Math.max(Date.now(), quand);
    quand = t + 480 / debit; // un extrait pèse environ 480 Ko
    await pause(Math.max(1, t - Date.now()));
    try {
      const d = await fetch(p.s === "d" ? "https://api.deezer.com/track/" + p.i : "https://itunes.apple.com/lookup?country=FR&id=" + p.i, { signal: AbortSignal.timeout(15000) }).then(r => r.json());
      const u = p.s === "d" ? d.preview : d.results[0].previewUrl;
      if (u === "") return "pas d'extrait";
      const pr = Debut.profil(await decoder(Buffer.from(await (await fetch(u, { signal: AbortSignal.timeout(30000) })).arrayBuffer())), 44100);
      if (pr.length * Debut.PAS < 20) return "trop court : " + Math.round(pr.length * Debut.PAS) + " s";
      const m = { brut: part(pr, 0, 1) };
      for (const s of [1, 5, 10, 30]) { const de = Debut.choisir(pr, s); m[s] = [de, part(pr, de, Math.min(s, 1)), part(pr, de, 0.15)]; }
      mesures.push(deja[p.s + p.i] = m);
      return faible(m);
    } catch {}
    await pause(3000);
  }
  return "ne répond pas";
}
await Promise.all(Array.from({ length: 8 }, async () => {
  while (i < l.length) { const p = l[i++], e = await un(p); if (e) rates.push(`${p.th} : ${p.o || p.a} / ${p.t} ${p.s}${p.i} : ${e}`); if (++faits % 25 === 0) garder(); }
}));
garder();
const mi = f => { const x = mesures.map(f).sort((a, b) => a - b); return x.length ? `${x[0].toFixed(2)} au pire, ${x[x.length >> 1].toFixed(2)} au milieu` : ""; };
console.log(`${mesures.length} extraits écoutés sur ${l.length}. Force de la première seconde, 1 = la moyenne du morceau :`);
console.log(`  début brut de l'extrait : ${mi(m => m.brut)} ; ${mesures.filter(m => m.brut < 0.5).length} trop faibles`);
for (const s of [1, 5, 10, 30]) console.log(`  écoute de ${s} s : ${mi(m => m[s][1])} ; premiers dixièmes ${mi(m => m[s][2])}`);
console.log(rates.length ? rates.join("\n") : "rien à revoir");
