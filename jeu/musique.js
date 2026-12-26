// Trouve les extraits de 30 s : Deezer d'abord, iTunes en secours.
// tirer(url) rend les octets ; preparer(octets, pochette) les transforme en son prêt à jouer.
const creerMusique = (Texte => {
"use strict";
const { comparer, nettoyer } = Texte;

const REFUS = /karaok|tribute|made famous|originally performed|instrumental|remix|\blive\b|en concert|8[- ]?bit|lullaby|sped up|slowed|nightcore|ringtone|workout|a cappella/i;

return function creerMusique({ tirer, preparer }) {
async function insister(f, fois = 3) {
  for (let i = 1; ; i++) {
    try { return await f(); } catch (e) {
      if (i >= fois) throw e;
      await new Promise(r => setTimeout(r, 300 * i));
    }
  }
}

const json = url => insister(async () => {
  const d = JSON.parse(new TextDecoder().decode(await tirer(url)));
  if (d.error) throw new Error(d.error.message || "Deezer");
  return d;
});
const deezer = chemin => json("https://api.deezer.com/" + chemin);
const itunes = chemin => json("https://itunes.apple.com/" + chemin);

const deezer600 = t => String(t.album.cover_xl || t.album.cover_big || "").replace("1000x1000", "600x600");
const depuisItunes = t => ({ son: t.previewUrl, pochette: String(t.artworkUrl100 || "").replace("100x100", "600x600") });

async function adresses(p) {
  if (p.s === "i") {
    const t = (await itunes("lookup?country=FR&id=" + p.i)).results[0];
    if (t && t.previewUrl) return depuisItunes(t);
  } else {
    const t = await deezer("track/" + p.i);
    if (t.preview) return { son: t.preview, pochette: deezer600(t) };
  }
  throw new Error("pas d'extrait");
}

async function secours(p) {
  const q = encodeURIComponent(p.a + " " + p.t);
  const bon = (titre, artiste) => !REFUS.test(titre) && comparer(titre, p.t) === 2 && comparer(artiste, p.a) === 2;
  const d = await deezer("search?limit=10&q=" + q).catch(() => ({ data: [] }));
  const t = d.data.find(x => x.preview && x.id !== p.i && bon(x.title, x.artist.name));
  if (t) return { son: t.preview, pochette: deezer600(t) };
  const i = (await itunes("search?media=music&entity=song&country=FR&limit=10&term=" + q)).results.find(x => x.previewUrl && bon(x.trackName, x.artistName));
  if (i) return depuisItunes(i);
  throw new Error("introuvable");
}

async function charger(p) {
  let a;
  try { a = await adresses(p); } catch (e) { a = await secours(p); }
  const son = await insister(() => tirer(a.son));
  if (son.byteLength < 40000) throw new Error("extrait vide");
  return { son: await preparer(son, a.pochette), pochette: a.pochette };
}

function pistes(liste, th) {
  const vues = new Set(), out = [];
  for (const t of liste) {
    if (!t.preview || REFUS.test(t.title)) continue;
    const titre = nettoyer(t.title_short || t.title) || t.title;
    const cle = (t.artist.name + titre).toLowerCase();
    if (vues.has(cle)) continue;
    vues.add(cle);
    out.push({ th, g: "", s: "d", i: t.id, a: t.artist.name, t: titre });
  }
  return out;
}

async function liste(genre, id, th) {
  if (genre === "artiste") return pistes((await deezer(`artist/${id}/top?limit=60`)).data, th);
  const premiere = await deezer(`playlist/${id}/tracks?limit=100`);
  let tout = premiere.data;
  if (premiere.total > 100) {
    const debut = 100 + Math.floor(Math.random() * Math.max(1, premiere.total - 200));
    tout = tout.concat((await deezer(`playlist/${id}/tracks?limit=100&index=${debut}`)).data);
  }
  return pistes(tout, th);
}

async function chercher(q) {
  const lien = /playlist\/(\d+)/.exec(q);
  if (lien) {
    const p = await deezer("playlist/" + lien[1]);
    return [{ genre: "playlist", id: p.id, nom: p.title, detail: p.nb_tracks + " titres", image: p.picture_medium }];
  }
  const mot = encodeURIComponent(q);
  const [artistes, playlists] = await Promise.all([deezer("search/artist?limit=5&q=" + mot), deezer("search/playlist?limit=12&q=" + mot)]);
  const a = artistes.data.filter(x => x.nb_fan > 300 && comparer(x.name, q) === 2).slice(0, 3)
    .map(x => ({ genre: "artiste", id: x.id, nom: x.name, detail: "Artiste", image: x.picture_medium }));
  const p = playlists.data.filter(x => x.nb_tracks >= 15).slice(0, 8 - a.length)
    .map(x => ({ genre: "playlist", id: x.id, nom: x.title, detail: "Playlist, " + x.nb_tracks + " titres", image: x.picture_medium }));
  return a.concat(p);
}

return { charger, liste, chercher };
};
})(typeof Texte === "object" ? Texte : require("./texte.js"));
if (typeof module === "object") module.exports = creerMusique;
