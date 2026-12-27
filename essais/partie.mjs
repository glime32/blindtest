// Des parties entières sans écran ni réseau, 40 fois plus vite que la vraie : points, buzz, hôte, fuites de réponse.
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const require = createRequire(import.meta.url);
const creerPartie = require("../jeu/partie.js");
const morceaux = require("../jeu/morceaux.js");
const V = 40;
const pause = ms => new Promise(r => setTimeout(r, ms));
const attendre = async (f, quoi) => {
  for (let i = 0; i < 800; i++) { if (f()) return; await pause(5); }
  throw new Error("jamais arrivé : " + quoi);
};

function table(charger = async () => ({ son: "son", pochette: "image" }), vitesse = V) {
  const faux = Array.from({ length: 30 }, (_, i) => ({ th: "x", g: "", s: "d", i: 9e9 + i, a: "Artiste " + i, t: "Titre " + i }));
  const musique = { charger, liste: async (genre, id, th) => faux.map(p => ({ ...p, th })), chercher: async () => [] };
  let dernier = null;
  const p = creerPartie({ musique, morceaux, vitesse, diffuser: () => { dernier = p.vue(); fuite(dernier); } });
  const t = { p, get v() { return dernier; } };
  t.faire = (id, a) => p.demander(id, { s: "secret" + id, ...a });
  t.entrer = (id, nom) => p.demander(id, { type: "entrer", secret: "secret" + id, nom, avatar: 0 });
  t.phase = f => attendre(() => dernier.phase === f, f);
  return t;
}

// Tant que ce n'est pas révélé, rien dans l'état ne doit distinguer la bonne réponse.
function fuite(v) {
  if (!["compte", "ecoute", "buzz", "chargement"].includes(v.phase)) return;
  assert.equal(v.solution, undefined);
  assert.equal(v.bonne, undefined);
  if (v.phase !== "ecoute") assert.equal(v.options, undefined, "les propositions n'arrivent aux téléphones qu'avec la musique");
  for (const j of v.joueurs) assert.equal(j.choix, undefined);
}
const bonne = t => t.p.triche().bonne;

async function qcm() {
  const t = table();
  assert.deepEqual(t.entrer("lea111", "  Léa  "), { ok: true, avatar: 0 });
  assert.equal(t.entrer("tom111", "lea").avatar, 1);
  t.entrer("ines11", "Inès");
  assert.deepEqual(t.v.joueurs.map(j => j.nom), ["Léa", "lea 2", "Inès"]);
  assert.ok(t.p.demander("tom111", { type: "choix", s: "faux", i: 0 }).inconnu);
  t.faire("tom111", { type: "regler", cle: "manches", v: 30 });
  assert.equal(t.v.reglages.manches, 15, "un joueur ordinaire ne règle rien");
  t.faire("tom111", { type: "hote", id: "tom111" });
  assert.equal(t.v.hote, "lea111", "un joueur ordinaire ne se nomme pas hôte");
  t.p.commander({ type: "hote", id: "personne" });
  assert.equal(t.v.hote, "lea111");
  t.p.commander({ type: "hote", id: "ines11" });
  assert.equal(t.v.hote, "ines11", "la télécommande choisit l'hôte");
  t.p.commander({ type: "hote", id: "lea111" });
  t.faire("lea111", { type: "regler", cle: "manches", v: 10 });
  t.faire("lea111", { type: "lancer" });
  const vus = new Set();
  let annonce = "";
  for (let n = 1; n <= 10; n++) {
    await attendre(() => t.v.phase === "ecoute" && t.v.manche === n, "manche " + n);
    assert.equal(t.v.options.length, 4);
    assert.equal(new Set(t.v.options.map(o => o.join())).size, 4);
    if (n > 1) assert.equal(t.v.theme, annonce, "le thème annoncé est le bon");
    annonce = t.v.suite;
    assert.ok(n === 10 ? t.v.dernier && !annonce : annonce && !t.v.dernier, "le prochain thème est là dès le début du morceau");
    const b = bonne(t);
    t.faire("lea111", { type: "choix", i: b });
    t.faire("lea111", { type: "choix", i: (b + 1) % 4 });
    await pause(60);
    if (n % 2) t.faire("tom111", { type: "choix", i: b }); else t.faire("tom111", { type: "choix", i: (b + 1) % 4 });
    if (n === 3) t.p.signe("ines11", false);
    if (n !== 3) t.faire("ines11", { type: "choix", i: (b + 2) % 4 });
    assert.equal(t.v.phase, "revele", "tout le monde a répondu");
    const [lea, tom, ines] = t.v.joueurs;
    assert.ok(lea.juste && lea.gain > (tom.gain || 0) && !ines.juste);
    assert.equal(lea.fois, n >= 5 ? 2 : n >= 3 ? 1.5 : 1);
    assert.equal(lea.rang, 1);
    assert.ok(!vus.has(t.v.solution.cle));
    vus.add(t.v.solution.cle);
    if (n === 3) t.p.signe("ines11", true);
    t.faire("lea111", { type: "suivant" });
    if (n === 5) { assert.equal(t.v.phase, "classement"); t.faire("lea111", { type: "suivant" }); }
  }
  await t.phase("podium");
  assert.equal(t.v.podium.morceaux.length, 10);
  assert.equal(t.v.podium.stats.length, 3);
  t.faire("lea111", { type: "lancer" });
  assert.ok(t.v.joueurs.every(j => j.score === 0) && t.v.joueurs.length === 3);
  await t.phase("ecoute");
  t.p.fermer();
}

async function ecriture() {
  const t = table();
  t.entrer("lea111", "Léa"); t.entrer("tom111", "Tom");
  for (const x of ["pop", "soiree"]) t.faire("lea111", { type: "regler", cle: "theme", v: x });
  t.faire("lea111", { type: "regler", cle: "mode", v: "texte" });
  t.faire("lea111", { type: "regler", cle: "duree", v: 30 });
  t.faire("lea111", { type: "lancer" });
  await t.phase("ecoute");
  const { piste } = t.p.triche();
  assert.deepEqual(t.v.cibles, ["artiste", "titre"]);
  assert.deepEqual(t.faire("lea111", { type: "texte", v: "n'importe quoi de faux" }).trouve, []);
  await pause(160);
  assert.deepEqual(t.faire("lea111", { type: "texte", v: piste.a }).trouve, ["artiste"]);
  await pause(160);
  assert.equal(t.v.phase, "ecoute");
  assert.deepEqual([...t.faire("tom111", { type: "texte", v: piste.a + " " + piste.t }).trouve].sort(), ["artiste", "titre"]);
  t.faire("lea111", { type: "passer" });
  assert.equal(t.v.phase, "revele");
  assert.ok(t.v.joueurs[1].gain > t.v.joueurs[0].gain && t.v.joueurs[0].gain > 100);
  t.p.fermer();
}

async function buzzer() {
  const t = table(undefined, 12);
  t.entrer("lea111", "Léa"); t.entrer("tom111", "Tom"); t.entrer("ines11", "Inès");
  t.faire("lea111", { type: "regler", cle: "mode", v: "buzzer" });
  t.faire("lea111", { type: "lancer" });
  await t.phase("ecoute");
  assert.equal(t.v.options, undefined, "pas de propositions au buzzer");
  await pause(100);
  const h = Date.now();
  t.faire("tom111", { type: "buzz", n: 0, quand: h });
  t.faire("tom111", { type: "buzz", quand: h - 5000 });
  assert.equal(t.v.phase, "ecoute", "un appui de la manche d'avant ne compte pas");
  t.faire("tom111", { type: "buzz", n: 1, quand: h + 9000 });
  assert.equal(t.v.buzz.id, "tom111", "l'horloge du tel ne compte pas");
  t.faire("ines11", { type: "buzz", n: 1, quand: h - 60 });
  await pause(60);
  assert.equal(t.v.buzz.id, "tom111", "le premier reçu garde la main");
  t.faire("tom111", { type: "juger", v: "tout" });
  assert.equal(t.v.phase, "buzz", "seul l'hôte tranche");
}

// La réponse tombe toute seule dix secondes après le buzz, ou dès que l'hôte la demande ; il ne tranche qu'ensuite.
async function dixSecondes() {
  const t = table(undefined, 12);
  t.entrer("lea111", "Léa"); t.entrer("tom111", "Tom");
  t.faire("lea111", { type: "regler", cle: "mode", v: "buzzer" });
  t.faire("lea111", { type: "lancer" });
  await t.phase("ecoute");
  t.faire("tom111", { type: "buzz" });
  const d = Date.now();
  await attendre(() => t.v.buzz && t.v.buzz.id === "tom111", "Tom a la main");
  await t.phase("revele");
  const attendu = Date.now() - d;
  assert.ok(attendu > 700 && attendu < 1100, "dix secondes, douze fois plus vite : " + attendu);
  assert.equal(t.v.attend, "tom111");
  assert.ok(t.v.solution.titre);
  assert.equal(t.v.joueurs[1].score, 0);
  t.faire("lea111", { type: "juger", v: "tout" });
  assert.equal(t.v.attend, "tom111", "un double appui ne tranche pas");
  await pause(2200);
  assert.deepEqual([t.v.phase, t.v.attend], ["revele", "tom111"], "la réponse reste tant que l'hôte n'a pas tranché");
  t.faire("lea111", { type: "suivant" });
  assert.equal(t.v.phase, "revele", "il faut trancher avant de passer");
  t.faire("lea111", { type: "juger", v: "moitie" });
  assert.equal(t.v.attend, null);
  assert.deepEqual([t.v.joueurs[1].score, t.v.joueurs[1].serie, t.v.joueurs[1].rang], [500, 1, 1]);
  t.faire("lea111", { type: "juger", v: "tout" });
  assert.equal(t.v.joueurs[1].score, 500, "on ne tranche qu'une fois");
  t.faire("lea111", { type: "suivant" });
  await attendre(() => t.v.phase === "ecoute" && t.v.manche === 2, "manche 2");
  t.faire("lea111", { type: "buzz" });
  t.faire("lea111", { type: "suivant" });
  assert.equal(t.v.phase, "buzz", "un Suivant parti trop tôt ne coupe pas le buzz");
  await pause(80);
  for (const x of ["tout", "moitie", "non"]) t.faire("lea111", { type: "juger", v: x });
  assert.equal(t.v.phase, "buzz", "on ne tranche pas avant la réponse");
  t.faire("tom111", { type: "suivant" });
  assert.equal(t.v.phase, "buzz", "seul l'hôte montre la réponse");
  t.faire("lea111", { type: "suivant" });
  assert.deepEqual([t.v.phase, t.v.attend], ["revele", "lea111"], "la réponse tout de suite");
  t.faire("tom111", { type: "buzz" });
  assert.equal(t.v.phase, "revele", "la manche est finie pour tout le monde");
  await pause(60);
  t.faire("lea111", { type: "juger", v: "non" });
  assert.deepEqual(t.v.joueurs.map(j => [j.score, j.gain, j.juste, j.rang]), [[-500, -500, false, 2], [500, 0, false, 1]]);
  const f = Date.now();
  await attendre(() => t.v.phase === "ecoute" && t.v.manche === 3, "manche 3");
  assert.ok(Math.abs(Date.now() - f - 908) < 120, "neuf secondes pour voir les points, puis l'annonce : " + (Date.now() - f));
  t.faire("tom111", { type: "buzz" });
  await pause(80);
  t.faire("lea111", { type: "suivant" });
  t.faire("tom111", { type: "sortir" });
  assert.equal(t.v.attend, null, "le buzzeur parti ne bloque pas la partie");
  await attendre(() => t.v.phase === "ecoute" && t.v.manche === 4, "manche 4");
  t.p.fermer();
}

// Ni buzz ni propositions, et même sans aucun téléphone.
async function voix() {
  const t = table();
  t.p.commander({ type: "lancer" });
  assert.equal(t.v, null, "les autres jeux demandent un joueur");
  t.p.commander({ type: "regler", cle: "mode", v: "voix" });
  t.p.commander({ type: "lancer" });
  await t.phase("ecoute");
  assert.equal(t.v.options, undefined);
  t.entrer("lea111", "Léa");
  t.faire("lea111", { type: "buzz" });
  t.faire("lea111", { type: "choix", i: 0 });
  assert.equal(t.v.phase, "ecoute");
  await t.phase("revele");
  for (let i = 0; i < 5; i++) { t.p.commander({ type: "suivant" }); await attendre(() => t.v.phase === "ecoute", "suite"); t.p.commander({ type: "suivant" }); assert.equal(t.v.phase, "revele"); }
  t.p.commander({ type: "finir" });
  assert.equal(t.v.phase, "podium");
  assert.ok(t.v.podium.morceaux.length === 6 && t.v.joueurs[0].score === 0 && !t.v.podium.stats.length);
  t.p.fermer();
}

async function pannes() {
  let n = 0;
  const t = table(async () => { if (n++ % 2 === 0) throw new Error("panne"); return { son: "s", pochette: "" }; });
  t.entrer("lea111", "Léa"); t.entrer("tom111", "Tom");
  t.faire("lea111", { type: "lancer" });
  await t.phase("ecoute");
  t.faire("lea111", { type: "pause" });
  const r = t.v.reste;
  await pause(120);
  assert.ok(t.v.pause && t.v.reste === r && t.v.phase === "ecoute");
  t.faire("lea111", { type: "pause" });
  await t.phase("revele");
  t.faire("lea111", { type: "sortir" });
  assert.equal(t.v.hote, "tom111");
  t.faire("tom111", { type: "finir" });
  await t.phase("podium");
  t.p.fermer();
  const u = table(async () => { throw new Error("pas de réseau"); });
  u.entrer("lea111", "Léa");
  u.faire("lea111", { type: "lancer" });
  await attendre(() => u.v.phase === "salon" && u.v.erreur, "message d'erreur au salon");
}

// Une seconde de musique, puis dix pour répondre : le buzz et les points comptent sur les onze.
async function court() {
  const t = table(undefined, 12);
  t.entrer("lea111", "Léa"); t.entrer("tom111", "Tom");
  t.faire("lea111", { type: "regler", cle: "duree", v: 1 });
  t.faire("lea111", { type: "lancer" });
  await t.phase("compte");
  assert.ok(t.v.theme, "le premier thème est connu avant la musique");
  await t.phase("ecoute");
  assert.deepEqual([t.v.duree, t.v.apres], [11000, 10000]);
  await pause(300);
  assert.equal(t.v.phase, "ecoute", "la musique est finie, on répond encore");
  t.faire("lea111", { type: "choix", i: bonne(t) });
  t.faire("tom111", { type: "choix", i: (bonne(t) + 1) % 4 });
  assert.ok(t.v.joueurs[0].gain > 600 && t.v.joueurs[0].gain < 850, "points " + t.v.joueurs[0].gain);
  t.faire("lea111", { type: "suivant" });
  await attendre(() => t.v.phase === "ecoute" && t.v.manche === 2, "manche 2");
  const d = Date.now();
  await t.phase("revele");
  assert.ok(Math.abs(Date.now() - d - 917) < 80, "onze secondes en tout : " + (Date.now() - d));
  t.p.fermer();
  const b = table(undefined, 12);
  b.entrer("lea111", "Léa");
  b.faire("lea111", { type: "regler", cle: "duree", v: 5 });
  b.faire("lea111", { type: "regler", cle: "mode", v: "buzzer" });
  b.faire("lea111", { type: "lancer" });
  await b.phase("ecoute");
  assert.deepEqual([b.v.duree, b.v.apres], [5000, 0], "au buzzer, rien après la musique");
  await pause(100);
  b.faire("lea111", { type: "pause" });
  await pause(500);
  assert.equal(b.v.phase, "ecoute", "la pause laisse le temps de réfléchir");
  b.faire("lea111", { type: "pause" });
  const e = Date.now();
  await b.phase("revele");
  assert.ok(Date.now() - e < 400, "la réponse tombe à la fin de la musique : " + (Date.now() - e));
  b.p.fermer();
  const s = table(undefined, 12);
  s.entrer("lea111", "Léa");
  for (const [cle, v] of [["duree", 1], ["mode", "buzzer"], ["theme", "rapfr"], ["theme", "soiree"]]) s.faire("lea111", { type: "regler", cle, v });
  assert.deepEqual(s.v.reglages.themes, ["pop"]);
  s.faire("lea111", { type: "lancer" });
  await s.phase("ecoute");
  assert.deepEqual([s.v.duree, s.v.apres], [6000, 5000], "une seconde, puis cinq pour buzzer");
  await pause(250);
  s.faire("lea111", { type: "buzz", n: 1 });
  assert.equal(s.v.phase, "buzz", "on buzze encore après la musique");
  const pop = {};
  for (const p of morceaux.pistes) if (p.th === "pop") (pop[p.g] ||= []).push(p);
  const p = s.p.triche().piste;
  assert.ok(pop[p.g].indexOf(p) < Math.max(15, pop[p.g].length * 0.4 + 1), "à une seconde, un des plus connus");
  s.p.fermer();
  const a = table(undefined, 12);
  a.entrer("lea111", "Léa");
  await a.faire("lea111", { type: "ajouter", genre: "artiste", id: 1, nom: "Queen" });
  for (const [cle, v] of [["mode", "buzzer"], ["theme", "rapfr"], ["theme", "soiree"], ["theme", "pop"]]) a.faire("lea111", { type: "regler", cle, v });
  a.faire("lea111", { type: "lancer" });
  await a.phase("ecoute");
  assert.deepEqual(a.v.cibles, ["titre"]);
  a.faire("lea111", { type: "buzz", n: 1 });
  await pause(80);
  a.faire("lea111", { type: "suivant" });
  await pause(60);
  a.faire("lea111", { type: "juger", v: "moitie" });
  assert.equal(a.v.attend, "lea111", "un thème d'artiste : bon ou raté, pas de moitié");
  a.faire("lea111", { type: "juger", v: "tout" });
  assert.equal(a.v.joueurs[0].score, 1000);
  a.p.fermer();
}

// Tous les morceaux avec TOUT=1, un sur six sinon (long sur un petit processeur).
function choix() {
  const pas = process.env.TOUT ? 1 : 6;
  const t = table();
  const parTheme = {};
  for (const p of morceaux.pistes) (parTheme[p.th] ||= []).push(p);
  for (const l of Object.values(parTheme)) for (let i = Math.floor(Math.random() * pas); i < l.length; i += pas) {
    const p = l[i];
    const { options, bonne } = t.p.triche().proposer(p, p.o ? morceaux.pistes : l);
    assert.equal(options.length, 4);
    assert.equal(options[bonne][0], p.o || p.t);
    if (p.o) for (const o of options) assert.ok(morceaux.pistes.some(q => q.o === o[0] && q.e === p.e), `${o[0]} n'est pas un ${p.e} comme ${p.o}`);
    if (p.o) assert.equal(options.filter(o => o[0].includes(p.o) || p.o.includes(o[0])).length, 1, p.o + " : " + options.map(o => o[0]).join(", "));
  }
}

const essais = { qcm, ecriture, buzzer, dixSecondes, voix, court, pannes, choix };
const res = await Promise.allSettled(Object.values(essais).map(f => f()));
res.forEach((r, i) => console.log(Object.keys(essais)[i].padEnd(12), r.status === "fulfilled" ? "ok" : "RATÉ " + r.reason.stack.split("\n").slice(0, 4).join("\n   ")));
process.exit(res.every(r => r.status === "fulfilled") ? 0 : 1);
