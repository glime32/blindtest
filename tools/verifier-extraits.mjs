// Demande le début de chaque extrait : la liste ne doit contenir que des morceaux qui jouent vraiment.
//   node tools/verifier-extraits.mjs [thème]
import { createRequire } from "node:module";
const { pistes } = createRequire(import.meta.url)("../jeu/morceaux.js");
const l = pistes.filter(p => !process.argv[2] || p.th === process.argv[2]);
const pause = ms => new Promise(r => setTimeout(r, ms));
let quand = 0, i = 0;
const rates = [];
async function un(p) {
  for (let essai = 0; essai < 3; essai++) {
    const t = Math.max(Date.now(), quand);
    quand = t + 115;
    await pause(Math.max(1, t - Date.now()));
    try {
      const d = await fetch(p.s === "d" ? "https://api.deezer.com/track/" + p.i : "https://itunes.apple.com/lookup?country=FR&id=" + p.i).then(r => r.json());
      const u = p.s === "d" ? d.preview : d.results[0].previewUrl;
      if (u === "") return "pas d'extrait";
      const r = await fetch(u, { headers: { Range: "bytes=0-2000" } });
      const taille = Number((r.headers.get("content-range") || "").split("/")[1]);
      await r.arrayBuffer();
      if (r.status === 206 && taille > 200000) return "";
      if (r.status === 206) return "trop court : " + taille;
    } catch {}
    await pause(3000);
  }
  return "ne répond pas";
}
await Promise.all(Array.from({ length: 10 }, async () => {
  while (i < l.length) { const p = l[i++], e = await un(p); if (e) rates.push(`${p.th} : ${p.o || p.a} / ${p.t} ${p.s}${p.i} : ${e}`); }
}));
console.log(`${l.length - rates.length} extraits sur ${l.length} répondent`);
if (rates.length) console.log(rates.join("\n"));
