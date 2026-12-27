// Ce que les gens mettent vraiment dans leurs playlists de soirée : lit des centaines de playlists publiques de Deezer
// et compte dans combien chaque chanson revient (une seule fois par auteur). Écrit tools/cache/connus.json.
// « n » ne compte que les playlists sans époque : sinon les années les plus cherchées gagneraient.
//   node tools/plus-connus.mjs [PLAYLISTS_PAR_RECHERCHE]
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const ici = new URL("..", import.meta.url).pathname;
const { normaliser, nettoyer } = createRequire(import.meta.url)("../jeu/texte.js");
const PAR = Number(process.argv[2]) || 9;
const RECHERCHES = {
  soiree: ["soirée étudiante", "soirée entre potes", "soirée française", "soirée 2024", "soirée 2025", "soirée 2026", "boîte de nuit", "before soirée", "anniversaire 18 ans", "anniversaire 20 ans", "musique soirée", "ambiance soirée", "soirée nouvel an", "mariage ambiance", "soirée dansante", "soirée karaoké"],
  blind: ["blind test", "blindtest", "blind test soirée", "blind test français", "blind test pop", "blind test années 2000", "blind test facile", "blind test musique", "blind test chansons", "blind test variété", "blind test anniversaire", "blind test noël", "blind test mariage", "blind test amis", "blind test années 80", "blind test années 90", "blind test années 2010", "blind test rock", "blind test rap", "blind test rap français", "blind test rnb", "blind test international", "blind test tubes", "blindtest 2025", "blindtest 2024", "blindtest années 80", "blindtest années 2000", "blindtest rap", "blindtest soirée", "blind test 60 70 80", "quiz musical"],
  oeuvres: ["blind test films", "blind test séries", "blind test cinéma", "blind test disney", "blind test dessins animés", "blind test génériques", "blind test anime", "blind test manga", "blind test jeux vidéo", "blindtest films", "blindtest disney", "blindtest jeux vidéo", "blindtest anime", "génériques dessins animés", "musiques de films cultes"],
  francais: ["karaoké français", "chansons françaises connues", "variété française", "tubes français", "classiques français", "chanson française 2010", "pop française"],
  famille: ["fête de famille", "repas de famille", "soirée en famille", "mariage", "mariage dj", "soirée mariage", "anniversaire 30 ans", "anniversaire 40 ans", "anniversaire 50 ans", "anniversaire 60 ans", "blind test famille", "blind test toutes générations", "tubes de toujours", "tubes incontournables", "chansons cultes", "soirée camping", "fête de village", "réveillon"],
  a2000: ["années 2000", "tubes 2000", "hits 2000", "boum 2000", "années 2000 2010", "enfance 2000", "tubes 2008", "hits 2009", "soirée années 2000", "nostalgie 2000"],
  a2010: ["années 2010", "tubes 2010", "hits 2010", "hits 2015", "nostalgie 2010", "enfance 2010", "été 2016", "tubes 2012", "collège 2014"],
  pop: ["pop hits 2010s", "pop internationale", "hits internationaux", "tubes pop", "pop anglaise", "hits 2020", "hits tiktok", "hits du moment"],
  a80: ["années 80", "tubes années 80", "années 90", "tubes années 90", "dance années 90", "disco"],
  snep: ["snep diamant", "single de diamant", "disque de diamant"],
};
const EPOQUE = ["a2000", "a2010", "a80", "snep", "oeuvres"];
const REFUS = /karaok|tribute|made famous|originally performed|cover|instrumental|\blive\b|en concert|en public|8[- ]?bit|lullaby|sped up|speed up|slowed|nightcore|acoustic|acoustique|piano version|ringtone|workout|a cappella|acapella|medley|mashup|\bdemo\b|lo-?fi|\bmixed\b|hardstyle|techno version/i;

// « Maître Gims », « GIMS » et « Gims », « Téléphone » et « Telephone » : la même chanson.
const serrer = x => normaliser(x).replace(/^maitre /, "").replace(/[^a-z0-9]/g, "");
mkdirSync(ici + "tools/cache", { recursive: true });
const CACHE = ici + "tools/cache/playlists.json";
const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, "utf8")) : {};
const pause = ms => new Promise(r => setTimeout(r, ms));
let quand = 0;
async function deezer(chemin, garde) {
  if (cache[chemin]) return cache[chemin];
  for (let essai = 0; essai < 4; essai++) {
    const t = Math.max(Date.now(), quand);
    quand = t + 105; // Deezer accepte 50 demandes en 5 s
    await pause(t - Date.now());
    const d = await fetch("https://api.deezer.com/" + chemin).then(r => r.json()).catch(() => null);
    if (d?.data) return cache[chemin] = garde(d);
    await pause(3000);
  }
  return [];
}
const listes = new Map();
const mots = Object.entries(RECHERCHES).flatMap(([g, l]) => l.map(q => [g, q]));
await Promise.all(mots.map(async ([g, q]) => {
  const l = await deezer("search/playlist?limit=60&q=" + encodeURIComponent(q), d => d.data.map(p => [p.id, p.nb_tracks, p.user.id]));
  const auteurs = new Set();
  for (const [id, n, qui] of l) {
    if (n < 18 || n > 300 || auteurs.has(qui)) continue;
    auteurs.add(qui);
    if (!listes.has(id)) listes.set(id, { id, qui, g });
    if (auteurs.size === (g === "blind" || g === "oeuvres" ? 2 * PAR : PAR)) break;
  }
}));
const chansons = new Map();
const fil = [...listes.values()];
let i = 0, lues = 0;
await Promise.all(Array.from({ length: 10 }, async () => {
  while (i < fil.length) {
    const { id, qui, g } = fil[i++];
    const l = await deezer(`playlist/${id}/tracks?limit=300`, d => d.data.map(t => [t.id, t.title, t.artist.name, t.rank, t.preview ? 1 : 0]));
    if (l.length) lues++;
    for (const [num, titre, artiste, rang, extrait] of l) {
      const net = nettoyer(titre) || titre, cle = serrer(artiste) + "/" + serrer(net);
      let c = chansons.get(cle);
      if (!c) chansons.set(cle, c = { a: artiste, t: net, qui: new Set(), ou: {}, versions: {} });
      if (!c.qui.has(qui)) { c.qui.add(qui); c.ou[g] = (c.ou[g] || 0) + 1; }
      if (extrait && !REFUS.test(titre)) { const x = c.versions[num] = c.versions[num] || { titre, rang, n: 0 }; x.n++; }
    }
  }
}));
writeFileSync(CACHE, JSON.stringify(cache));
const sortie = [...chansons.values()].map(c => ({ a: c.a, t: c.t, n: Object.entries(c.ou).reduce((s, [g, x]) => s + (EPOQUE.includes(g) ? 0 : x), 0), tout: c.qui.size, ou: c.ou, v: Object.entries(c.versions).map(([id, x]) => ({ id: Number(id), ...x })).sort((x, y) => y.n - x.n || y.rang - x.rang).slice(0, 4) }))
  .filter(c => c.v.length).sort((x, y) => y.n - x.n);
writeFileSync(ici + "tools/cache/connus.json", JSON.stringify(sortie));
console.log(`${lues} playlists de ${new Set(fil.map(x => x.qui)).size} personnes, ${sortie.length} chansons ; dans 5 ou plus : ${sortie.filter(c => c.n >= 5).length}, 10 ou plus : ${sortie.filter(c => c.n >= 10).length}`);
