// Cherche chaque ligne de morceaux/*.txt sur Deezer (puis iTunes), garde celles qui ont un extrait
// (« @d123 » en fin de ligne impose un numéro Deezer ; « # séries : serie » donne le mot affiché : film, serie, dessin, anime)
// et écrit jeu/morceaux.js. Avec des noms de thèmes (« pop jeux »), les autres restent tels quels. Relance sans risque : ce qui est déjà trouvé est gardé en mémoire.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const ici = new URL("..", import.meta.url).pathname;
const { comparer, normaliser, nettoyer } = createRequire(import.meta.url)("../jeu/texte.js");
const CACHE = ici + "tools/cache/recherches.json";
mkdirSync(ici + "tools/cache", { recursive: true });
const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, "utf8")) : {};
const pause = ms => new Promise(r => setTimeout(r, ms));
const garder = () => writeFileSync(CACHE, JSON.stringify(cache));
setInterval(garder, 5000).unref();
// Deezer accepte 50 demandes en 5 s, iTunes une vingtaine par minute.
const file = ecart => { let quand = 0; return () => { const t = Math.max(Date.now(), quand); quand = t + ecart; return pause(t - Date.now()); }; };
const tourDeezer = file(108), tourItunes = file(3100);
const AVEC_ITUNES = !process.argv.includes("--sans-itunes");
const SEULS = process.argv.slice(2).filter(x => !x.startsWith("--"));
const ORDRE = ["rapfr", "rapus", "pop", "soiree", "annees2000", "films", "animes", "jeux", "top"];
const REFUS = /karaok|tribute|made famous|in the style|originally performed|cover|instrumental|remix|\blive\b|en concert|en public|8[- ]?bit|lullaby|sped up|speed up|slowed|nightcore|acoustic|acoustique|piano version|music box|ringtone|workout|playback|a cappella|acapella|medley|mashup|\bdemo\b|reprise|orchestr.* version|\blofi\b|lo-fi/i;

const forme = x => { const a = comparer(x[0], x[1]), b = comparer(x[1], x[0]); return a === 2 && b === 2 ? 2 : a === 2 || b === 2 ? 1 : 0 };

function choisir(liste, artistes, titre) {
  let mieux = null;
  for (const c of liste) {
    if (!c.extrait) continue;
    const brut = c.titre + " " + c.album + " " + c.artiste;
    if (REFUS.test(brut) && !REFUS.test(titre)) continue;
    const t = Math.max(forme([c.titre, titre]), normaliser(c.titre) === normaliser(titre) ? 3 : 0);
    const a = Math.max(...artistes.map(x => forme([c.artiste, x])));
    if (!t || !a) continue;
    const note = t * 10 + a * 5 + c.rang / 1e6 * 6;
    if (!mieux || note > mieux.note) mieux = { ...c, note };
  }
  return mieux;
}

async function deezer(q) {
  if (cache["d:" + q]) return cache["d:" + q];
  for (let essai = 0; essai < 4; essai++) {
    await tourDeezer();
    const d = await fetch("https://api.deezer.com/search?limit=25&q=" + encodeURIComponent(q)).then(r => r.json()).catch(() => null);
    if (d?.data) return cache["d:" + q] = d.data.map(t => ({ s: "d", id: t.id, titre: t.title, artiste: t.artist.name, album: t.album.title, rang: t.rank, extrait: !!t.preview }));
    await pause(5000);
  }
  return [];
}

async function itunes(q) {
  if (cache["i:" + q]) return cache["i:" + q];
  if (!AVEC_ITUNES) return [];
  for (let essai = 0; essai < 3; essai++) {
    await tourItunes();
    const d = await fetch("https://itunes.apple.com/search?media=music&entity=song&country=FR&limit=25&term=" + encodeURIComponent(q)).then(r => r.json()).catch(() => null);
    if (d?.results) return cache["i:" + q] = d.results.map(t => ({ s: "i", id: t.trackId, titre: t.trackName, artiste: t.artistName, album: t.collectionName || "", rang: 5e5, extrait: !!t.previewUrl }));
    await pause(20000);
  }
  return [];
}

async function parNumero(cle) {
  if (cache[cle]) return cache[cle];
  await tourDeezer();
  const t = await fetch("https://api.deezer.com/track/" + cle.slice(1)).then(r => r.json());
  return cache[cle] = t.preview ? { s: "d", id: t.id, titre: t.title, artiste: t.artist.name, album: t.album.title, rang: t.rank, note: 99 } : null;
}

async function chercher(x) {
  const { a, t, o, net, artistes } = x;
  if (x.force) return parNumero(x.force);
  return choisir(await deezer(`${a} ${net}`), artistes, t)
    || choisir(await deezer(`artist:"${a}" track:"${net}"`), artistes, t)
    || (o && choisir(await deezer(`${o} ${net}`), [a, o], t))
    || choisir(await itunes(`${a} ${net}`), artistes, t);
}

const themes = [], demandes = [];
for (const f of ORDRE) {
  const [entete, ...lignes] = readFileSync(`${ici}morceaux/${f}.txt`, "utf8").trim().split("\n");
  const [id, nom, type, connus] = entete.replace(/^=\s*/, "").split("|").map(x => x.trim());
  themes.push({ id, nom, type, ...(connus && { connus: true }) });
  if (SEULS.length && !SEULS.includes(id)) continue;
  let groupe = "", genre = "";
  for (let ligne of lignes) {
    const force = (/ @(d\d+)$/.exec(ligne) || [])[1];
    ligne = ligne.replace(/ @d\d+$/, "");
    if (ligne.startsWith("#")) { [groupe, genre = ""] = ligne.slice(1).split(" : ").map(x => x.trim()); continue; }
    const c = ligne.split("|").map(x => x.trim());
    const o = type === "oeuvre" ? c.shift() : "";
    const [a, t, al = ""] = c;
    const alias = al.split(";").map(x => x.trim()).filter(Boolean);
    demandes.push({ force, genre, id, groupe, ligne, a, t, o, alias, artistes: o ? [a] : [a, ...alias], net: nettoyer(t) || t });
  }
}
let suivante = 0;
await Promise.all(Array.from({ length: 12 }, async () => {
  while (suivante < demandes.length) { const x = demandes[suivante++]; x.p = await chercher(x); }
}));
garder();

const pistes = [], absents = [], douteux = [], vus = new Set();
for (const { id, groupe, genre, ligne, a, t, o, alias, net, p } of demandes) {
  if (!p) { absents.push(`${id} : ${ligne}`); continue; }
  const cle = id + p.s + p.id;
  if (vus.has(cle)) continue;
  vus.add(cle);
  if (process.argv.includes("--voir") || p.note < 25) douteux.push(`${id} : ${o ? o + " = " : ""}${a} / ${t}  ->  ${p.artiste} / ${p.titre} [${p.album}] ${p.s}${p.id} ${p.rang}`);
  pistes.push({ th: id, g: groupe, s: p.s, i: p.id, a, t: net, ...(o && { o, e: genre }), ...(alias.length && { al: alias }) });
}
if (SEULS.length) {
  const avant = createRequire(import.meta.url)("../jeu/morceaux.js").pistes, neuves = pistes.splice(0);
  for (const { id } of themes) pistes.push(...(SEULS.includes(id) ? neuves : avant).filter(p => p.th === id));
}
for (const { id } of themes) console.log(id, pistes.filter(p => p.th === id).length, "gardés");
// Une longue liste se lit deux fois plus vite en JSON qu'écrite comme un objet.
const texte = JSON.stringify({ themes, pistes }).replace(/\},\{/g, "},\n{").replace(/[\\`$]/g, "\\$&");
writeFileSync(ici + "jeu/morceaux.js", "// Fait par tools/verifier-morceaux.mjs, à partir de morceaux/*.txt.\nconst MORCEAUX = JSON.parse(`" + texte + "`);\nif (typeof module === \"object\") module.exports = MORCEAUX;\n");
console.log(`\n${pistes.length} morceaux, dont ${pistes.filter(p => p.s === "i").length} iTunes`);
console.log(`\nDOUTEUX (${douteux.length})\n` + douteux.join("\n"));
console.log(`\nABSENTS (${absents.length})\n` + absents.join("\n"));
