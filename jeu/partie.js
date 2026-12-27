// Les règles du jeu, sans écran ni réseau : la télé l'appelle, les essais aussi.
const creerPartie = (Texte => {
"use strict";
const { normaliser, comparer, meilleur } = Texte;

const MODES = ["qcm", "buzzer", "texte", "voix"];
const MANCHES = [10, 15, 20, 30];
const DUREES = [1, 5, 10, 15, 20, 30];
const APRES = 10000; // après 1, 5 ou 10 secondes de musique, le temps qui reste pour répondre 
const APRES_BUZZER = 5000; // au buzzer, seulement après une seconde ; sinon la réponse tombe, l'hôte a la pause
const AVATARS = 12;
const REPONDRE = 10000; // le temps de parler après un buzz
const REPONSE = 18000; // la réponse à l'écran ; la moitié une fois que l'hôte a tranché un buzz
const BUZZ = { tout: 1000, moitie: 500, non: -500 };

const melanger = l => {
  const m = l.slice();
  for (let i = m.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [m[i], m[j]] = [m[j], m[i]]; }
  return m;
};
const cleDe = p => p.s + p.i;
const nomDe = p => p.o || p.a;
const dizaine = n => Math.round(n / 10) * 10;
const alea = () => Math.random().toString(36).slice(2, 10);

const solutionDe = p => ({
  titre: p.t, artiste: p.a, oeuvre: p.o || "",
  detail: p.o && normaliser(p.o) !== normaliser(p.t) ? p.t + ", " + p.a : p.a,
});
const lignes = p => p.o ? [p.o, ""] : [p.t, p.a];

function memes(p, q) {
  if (p.o || q.o) {
    if (!p.o || !q.o) return false;
    const a = [p.o].concat(p.al || []), b = [q.o].concat(q.al || []);
    return a.some(x => b.some(y => comparer(x, y) === 2 || comparer(y, x) === 2));
  }
  return normaliser(p.a) === normaliser(q.a) && normaliser(p.t) === normaliser(q.t);
}

// Trois mauvaises réponses du même genre (un film parmi des films), de la même époque d'abord ;
// parfois un autre titre du même artiste.
function proposer(p, tous) {
  const autres = melanger(tous.filter(q => q !== p && (p.o ? q.e === p.e : q.th === p.th)));
  let ordre = autres.filter(q => q.g === p.g).concat(autres.filter(q => q.g !== p.g));
  if (!p.o) {
    const memeArtiste = ordre.filter(q => q.a === p.a), reste = ordre.filter(q => q.a !== p.a);
    ordre = (Math.random() < 0.5 ? memeArtiste.slice(0, 1) : []).concat(reste, memeArtiste);
  }
  const choix = [p];
  for (const q of ordre) {
    if (choix.length === 4) break;
    if (!choix.some(c => memes(c, q) || lignes(c).join() === lignes(q).join())) choix.push(q);
  }
  const m = melanger(choix);
  return { options: m.map(lignes), bonne: m.indexOf(p) };
}

function ciblesDe(p, type) {
  if (p.o) return [{ cle: "oeuvre", valeurs: [p.o].concat(p.al || []) }];
  const titre = { cle: "titre", valeurs: [p.t] };
  if (type === "artiste") return [titre];
  return [{ cle: "artiste", valeurs: p.a.split(/\s(?:&|et|and|x|feat\.?|ft\.?)\s|, /i).concat(p.a, p.al || []) }, titre];
}

// Une liste rangée du plus connu au moins connu, par époques : les plus connus d'abord, à peu près, et une époque après l'autre.
function parEpoques(l) {
  const epoques = new Map();
  l.forEach(p => epoques.set(p.g, (epoques.get(p.g) || []).concat(p)));
  const files = melanger([...epoques.values()].map(e => e.map((p, i) => [i + Math.random() * 25, p]).sort((a, b) => a[0] - b[0]).map(x => x[1])));
  return l.map((_, i) => files.map(f => f[i])).flat().filter(Boolean);
}

// Une seconde de musique : seulement le haut de chaque époque.
function faciles(l) {
  const epoques = new Map();
  l.forEach(p => epoques.set(p.g, (epoques.get(p.g) || []).concat(p)));
  return [...epoques.values()].flatMap(e => e.slice(0, Math.max(15, Math.ceil(e.length * 0.4))));
}

function tirage(listes, vus) {
  const files = melanger(listes).map(m => {
    return m.filter(p => !vus.has(cleDe(p))).concat(m.filter(p => vus.has(cleDe(p))));
  });
  const pris = [], tard = [], noms = new Set(), cles = new Set();
  while (files.some(f => f.length)) {
    for (const f of files) {
      while (f.length) {
        const p = f.shift();
        const chanson = normaliser(p.a + " " + p.t);
        if (cles.has(cleDe(p)) || cles.has(chanson)) continue;
        cles.add(cleDe(p)).add(chanson);
        const n = normaliser(nomDe(p));
        if (noms.has(n)) { tard.push(p); continue; }
        noms.add(n);
        pris.push(p);
        break;
      }
    }
  }
  return pris.concat(tard);
}

return function creerPartie({ musique, morceaux, diffuser, vitesse = 1, noter = () => {} }) {
  const joueurs = new Map();
  const vus = new Set();
  const reglages = { themes: ["rapfr", "pop", "soiree"], libres: [], manches: 15, duree: 20, mode: "qcm" };
  let phase = "salon", hote = null, erreur = "", passage = 0;
  let manches = [], n = 0, total = 0, file = [], pool = [], jouees = [], podium = null;
  let buzz = null, pause = false, minuteur = null;

  const { themes } = morceaux;
  const themeDe = id => themes.find(t => t.id === id) || reglages.libres.find(t => t.id === id);
  const manche = () => manches[n];
  const apres = () => reglages.mode === "buzzer" ? (reglages.duree === 1 ? APRES_BUZZER : 0) : reglages.duree < 15 ? APRES : 0;
  const duree = () => reglages.duree * 1000 + apres();
  const enJeu = () => [...joueurs.values()];
  const actifs = () => enJeu().filter(j => j.ici);

  // Un seul minuteur, qui sait s'arrêter et repartir.
  function dans(ms, suite) {
    arreter();
    ms /= vitesse;
    minuteur = { fin: Date.now() + ms, reste: ms, suite, id: null };
    if (!pause) minuteur.id = setTimeout(suite, ms);
  }
  function arreter() {
    if (minuteur) clearTimeout(minuteur.id);
    minuteur = null;
  }
  const reste = () => !minuteur ? 0 : Math.max(0, minuteur.id ? minuteur.fin - Date.now() : minuteur.reste);
  function geler() {
    if (!minuteur || !minuteur.id) return;
    clearTimeout(minuteur.id);
    minuteur.reste = minuteur.fin - Date.now();
    minuteur.id = null;
  }
  function degeler() {
    if (!minuteur || minuteur.id) return;
    minuteur.fin = Date.now() + minuteur.reste;
    minuteur.id = setTimeout(minuteur.suite, minuteur.reste);
  }

  function rangs() {
    const l = enJeu();
    for (const j of l) j.rang = 1 + l.filter(k => k.score > j.score).length;
  }

  async function lancer() {
    if (!reglages.themes.length || (!joueurs.size && reglages.mode !== "voix")) return;
    const moi = ++passage;
    arreter();
    phase = "chargement"; erreur = ""; pause = false; buzz = null; podium = null;
    manches = []; n = 0; jouees = [];
    total = reglages.manches;
    for (const j of joueurs.values()) Object.assign(j, neuf());
    diffuser();
    const listes = await Promise.all(reglages.themes.map(async id => {
      const t = themeDe(id);
      if (!t) return [];
      return t.pistes || morceaux.pistes.filter(p => p.th === id);
    }));
    if (moi !== passage) return;
    pool = [].concat(...listes);
    const genres = new Set(pool.filter(p => p.o).map(p => p.e));
    const deja = new Set(pool);
    pool = pool.concat(morceaux.pistes.filter(p => genres.has(p.e) && !deja.has(p)));
    file = tirage(listes.filter(l => l.length).map(l => (themeDe(l[0].th) || {}).connus ? parEpoques(reglages.duree === 1 ? faciles(l) : l) : melanger(l)), vus);
    total = Math.min(total, file.length);
    if (!total) return echouer("Impossible de charger la musique. Vérifie la connexion de la télé.");
    preparer(0, moi);
    preparer(1, moi);
  }

  function echouer(message) {
    passage++;
    arreter();
    phase = "salon";
    erreur = message;
    diffuser();
  }

  async function preparer(i, moi) {
    if (i >= total || manches[i]) return;
    const m = manches[i] = { pret: false, reponses: new Map() };
    let ratees = 0;
    while (file.length && ratees < 12) {
      const p = file.shift(), t = themeDe(p.th) || { nom: "", type: "chanson" };
      m.theme = t.nom;
      if (ratees) diffuser();
      try {
        const son = await musique.charger(p);
        if (moi !== passage) return;
        Object.assign(m, son, proposer(p, pool), {
          piste: p, pret: true,
          genre: p.o ? p.e : t.type === "artiste" ? "titre" : "chanson",
          cibles: ciblesDe(p, t.type),
        });
        if (phase === "chargement" && i === n) compter();
        return;
      } catch (e) {
        ratees++;
        if (moi !== passage) return;
      }
    }
    if (i === 0) return echouer("Impossible de charger la musique. Vérifie la connexion de la télé.");
    total = i;
    manches.length = i;
    if (phase === "chargement" && n >= total) terminer();
    else diffuser();
  }

  function ouvrir(i) {
    n = i;
    buzz = null;
    if (i && manches[i - 1]) manches[i - 1].son = null;
    preparer(i, passage);
    preparer(i + 1, passage);
    if (manches[i] && manches[i].pret) return compter();
    arreter();
    phase = "chargement";
    diffuser();
  }

  function compter() {
    phase = "compte";
    dans(n === 0 ? 3600 : 1900, ecouter);
    diffuser();
  }

  function ecouter() {
    phase = "ecoute";
    const m = manche();
    m.trouvees = {};
    m.debut = Date.now();
    dans(duree(), reveler);
    diffuser();
  }

  // « quand » est l'heure d'appui dite par le téléphone : au mieux trois dixièmes de seconde avant sa réception.
  const temps = quand => {
    const retard = Number.isFinite(quand) ? Math.min(300, Math.max(0, Date.now() - quand)) : 0;
    return Math.max(0, duree() - (reste() + retard) * vitesse);
  };
  const reponse = j => {
    const r = manche().reponses;
    if (!r.has(j.id)) r.set(j.id, { trouve: {}, passe: false });
    return r.get(j.id);
  };
  const fini = j => {
    const r = manche().reponses.get(j.id);
    if (!r) return false;
    if (reglages.mode === "qcm") return r.choix !== undefined;
    if (reglages.mode === "buzzer" || reglages.mode === "voix") return false;
    return r.passe || Object.keys(r.trouve).length === manche().cibles.length;
  };
  function peutEtreFinir() {
    const l = actifs();
    if (phase === "ecoute" && l.length && l.every(fini)) return reveler();
    diffuser();
  }

  function choisir(j, i, quand) {
    if (phase !== "ecoute" || pause || reglages.mode !== "qcm" || !(i >= 0 && i < manche().options.length)) return;
    const r = reponse(j);
    if (r.choix !== undefined) return;
    r.choix = i;
    r.temps = temps(quand);
    peutEtreFinir();
  }

  function ecrire(j, saisie, quand) {
    if (phase !== "ecoute" || pause || reglages.mode !== "texte" || Date.now() - (j.dernier || 0) < 150) return { trouve: [] };
    j.dernier = Date.now();
    const r = reponse(j), m = manche(), neuves = [], t = temps(quand);
    let presque = false;
    for (const c of m.cibles) {
      if (r.trouve[c.cle]) continue;
      const v = meilleur(saisie, c.valeurs);
      if (v === 1) presque = true;
      if (v !== 2) continue;
      r.trouve[c.cle] = { temps: t, premier: !m.trouvees[c.cle] };
      m.trouvees[c.cle] = true;
      r.temps = t;
      neuves.push(c.cle);
    }
    if (neuves.length) peutEtreFinir();
    return { trouve: neuves, presque: presque && !neuves.length };
  }

  function passer(j) {
    if (phase !== "ecoute" || pause || reglages.mode !== "texte") return;
    reponse(j).passe = true;
    peutEtreFinir();
  }

  // Le premier buzz reçu gagne, tout de suite. L'heure donnée par un téléphone ne compte pas : une horloge mal réglée
  // volait le buzz des autres. « n » est la manche que le téléphone affichait : un appui d'avant arrivé en retard est refusé.
  // Le gagnant a dix secondes pour parler, moins si l'hôte montre la réponse avant ; l'hôte dit ensuite si c'était bon.
  function buzzer(j, vue, quand) {
    const vieux = phase === "ecoute" && (vue === undefined ? quand < manche().debut - 2000 : vue !== n + 1);
    const refus = pause ? "pause" : reglages.mode !== "buzzer" || phase !== "ecoute" ? phase + (buzz ? " de " + joueurs.get(buzz.id).nom : "") : vieux ? "manche d'avant" : "";
    noter(`buzz ${j.nom} ${refus ? "refusé (" + refus + ")" : "gagne"}, manche du tel ${vue}, horloge ${Math.round(Date.now() - quand)} ms`);
    if (refus) return;
    buzz = { id: j.id, debut: Date.now(), temps: Math.max(0, duree() - reste() * vitesse), reste: reste() };
    phase = "buzz";
    dans(REPONDRE, reveler);
    diffuser();
  }

  function reprendre() {
    const { reste } = buzz;
    buzz = null;
    phase = "ecoute";
    dans(reste * vitesse, reveler);
    diffuser();
  }

  function juger(verdict) {
    if (!["tout", "moitie", "non"].includes(verdict) || phase !== "revele" || !manche().attend) return;
    if (verdict === "moitie" && manche().cibles.length < 2) return;
    // Un double appui sur « Voir la réponse » ne doit pas tomber sur « Tout bon ».
    if (Date.now() - manche().montree < 600 / vitesse) return;
    const j = joueurs.get(manche().attend);
    manche().attend = null;
    reponse(j).verdict = verdict;
    crediter(j);
    rangs();
    dans(REPONSE / 2, suivant);
    diffuser();
  }

  function points(r, m) {
    if (!r) return { gain: 0, juste: false };
    const part = t => 1 - Math.min(1, t / duree());
    if (reglages.mode === "qcm") {
      const juste = r.choix === m.bonne;
      return { gain: juste ? dizaine(300 + 700 * part(r.temps)) : 0, juste };
    }
    if (reglages.mode === "buzzer") return { gain: BUZZ[r.verdict] || 0, juste: BUZZ[r.verdict] > 0 };
    if (reglages.mode === "voix") return { gain: 0, juste: false };
    const l = Object.values(r.trouve), nb = m.cibles.length;
    const gain = l.reduce((s, x) => s + dizaine((300 + 700 * part(x.temps)) / nb) + (x.premier ? 100 : 0), 0);
    return { gain, juste: l.length > 0 };
  }

  function crediter(j) {
    const m = manche(), r = m.reponses.get(j.id);
    const { gain, juste } = points(r, m);
    j.serie = juste ? j.serie + 1 : 0;
    j.fois = reglages.mode === "qcm" && juste ? (j.serie >= 5 ? 2 : j.serie >= 3 ? 1.5 : 1) : 1;
    j.gain = dizaine(gain * j.fois);
    j.juste = juste;
    j.temps = juste ? r.temps : null;
    j.score += j.gain;
    if (!juste) return;
    j.bons++;
    j.serieMax = Math.max(j.serieMax, j.serie);
    if (r.temps < j.rapide.temps) j.rapide = { temps: r.temps, titre: lignes(m.piste)[0] };
  }

  function reveler() {
    const m = manche(), parle = phase === "buzz" && buzz && joueurs.get(buzz.id);
    m.attend = parle ? parle.id : null;
    if (parle) Object.assign(reponse(parle), { temps: buzz.temps });
    buzz = null;
    phase = "revele";
    pause = false;
    for (const j of enJeu()) if (j !== parle) crediter(j);
    if (parle) Object.assign(parle, { gain: 0, juste: false, temps: null });
    rangs();
    vus.add(cleDe(m.piste));
    jouees.push({ cle: cleDe(m.piste), titre: m.piste.t, artiste: m.piste.a, oeuvre: m.piste.o || "", pochette: m.pochette });
    m.montree = Date.now();
    // Après un buzz, la réponse reste tant que l'hôte n'a pas tranché.
    if (m.attend) arreter(); else dans(REPONSE, suivant);
    diffuser();
  }

  function suivant() {
    if (phase === "revele" && reglages.mode !== "voix" && (n + 1) % 5 === 0 && n + 1 < total) {
      phase = "classement";
      dans(7000, suivant);
      return diffuser();
    }
    if (phase === "classement") for (const j of joueurs.values()) j.avant = j.rang;
    if (n + 1 < total) ouvrir(n + 1);
    else terminer();
  }

  function terminer() {
    arreter();
    passage++;
    buzz = null;
    pause = false;
    rangs();
    const l = enJeu().sort((a, b) => b.score - a.score);
    const mieux = (f, garde) => l.filter(garde).sort(f)[0];
    const rapide = mieux((a, b) => a.rapide.temps - b.rapide.temps, j => j.rapide.temps < Infinity);
    const serie = mieux((a, b) => b.serieMax - a.serieMax, j => j.serieMax > 1);
    const bons = mieux((a, b) => b.bons - a.bons, j => j.bons > 0);
    podium = {
      stats: [
        rapide && { nom: "Le plus rapide", id: rapide.id, valeur: (rapide.rapide.temps / 1000).toFixed(1).replace(".", ",") + " s", detail: rapide.rapide.titre },
        serie && { nom: "La plus longue série", id: serie.id, valeur: String(serie.serieMax), detail: "bonnes réponses de suite" },
        bons && { nom: "L'oreille de la soirée", id: bons.id, valeur: bons.bons + " / " + jouees.length, detail: "morceaux trouvés" },
      ].filter(Boolean),
    };
    phase = "podium";
    diffuser();
  }

  function salon() {
    passage++;
    arreter();
    pause = false; buzz = null; podium = null; manches = [];
    phase = "salon"; erreur = "";
    for (const j of [...joueurs.values()]) if (!j.ici) joueurs.delete(j.id);
    diffuser();
  }

  const neuf = () => ({ score: 0, serie: 0, serieMax: 0, bons: 0, gain: 0, fois: 1, juste: false, temps: null, rang: 1, avant: 0, rapide: { temps: Infinity, titre: "" } });

  function entrer({ id, secret, nom, avatar }) {
    const connu = joueurs.get(id);
    if (connu && connu.secret !== secret) return { erreur: "Ce joueur existe déjà." };
    nom = String(nom || "").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 14);
    if (!nom) return { erreur: "Choisis un pseudo." };
    const autres = [...joueurs.values()].filter(j => j !== connu);
    if (!connu && autres.length >= AVATARS) return { erreur: "La partie est pleine (12 joueurs)." };
    const base = nom;
    for (let i = 2; autres.some(j => normaliser(j.nom) === normaliser(nom)); i++) nom = base.slice(0, 12) + " " + i;
    const pris = new Set(autres.map(j => j.avatar));
    avatar = Number.isInteger(avatar) && avatar >= 0 && avatar < AVATARS ? avatar : 0;
    while (pris.has(avatar)) avatar = (avatar + 1) % AVATARS;
    if (connu) Object.assign(connu, { nom, avatar, ici: true });
    else {
      if (!/^[a-z0-9]{6,12}$/.test(id) || !/^[a-z0-9]{6,20}$/.test(secret)) return { erreur: "Recharge la page." };
      joueurs.set(id, { id, secret, nom, avatar, ici: true, parti: Date.now(), ...neuf() });
      if (phase !== "salon") rangs();
    }
    noter(`${nom} entre`);
    if (!hote || !joueurs.has(hote)) hote = id;
    diffuser();
    return { ok: true, avatar };
  }

  function sortir(id) {
    if (!joueurs.has(id)) return;
    noter(joueurs.get(id).nom + " sort");
    joueurs.delete(id);
    if (phase === "buzz" && buzz.id === id) reprendre();
    if (phase === "revele" && manche().attend === id) { manche().attend = null; dans(REPONSE / 2, suivant); }
    if (hote === id) nouvelHote();
    peutEtreFinir();
  }

  function nouvelHote() {
    const l = [...joueurs.values()];
    const j = l.find(x => x.ici) || l[0];
    hote = j ? j.id : null;
  }

  function signe(id, ici) {
    const j = joueurs.get(id);
    if (!j || j.ici === ici) return;
    j.ici = ici;
    noter(j.nom + (ici ? " revient" : " ne répond plus"));
    j.parti = Date.now();
    peutEtreFinir();
  }

  function tic() {
    let change = false;
    const vieux = (j, ms) => j && !j.ici && Date.now() - j.parti > ms;
    if (vieux(joueurs.get(hote), 20000) && [...joueurs.values()].some(j => j.ici)) { nouvelHote(); change = true; }
    if (phase === "salon") for (const j of [...joueurs.values()]) if (vieux(j, 60000)) { joueurs.delete(j.id); change = true; }
    if (joueurs.size && !joueurs.has(hote)) { nouvelHote(); change = true; }
    if (change) diffuser();
  }

  function regler(cle, v) {
    if (phase !== "salon" && phase !== "podium") return;
    if (cle === "manches" && MANCHES.includes(v)) reglages.manches = v;
    else if (cle === "duree" && DUREES.includes(v)) reglages.duree = v;
    else if (cle === "mode" && MODES.includes(v)) reglages.mode = v;
    else if (cle === "theme" && themeDe(v)) {
      const i = reglages.themes.indexOf(v);
      if (i < 0) reglages.themes.push(v); else reglages.themes.splice(i, 1);
    } else return;
    erreur = "";
    diffuser();
  }

  async function ajouterLibre({ genre, id, nom }) {
    if (!["artiste", "playlist"].includes(genre) || !Number.isInteger(id)) return { erreur: "Choix inconnu." };
    const cle = "libre-" + genre + id;
    if (!reglages.libres.some(t => t.id === cle)) {
      const pistes = await musique.liste(genre, id, cle).catch(() => []);
      if (pistes.length < 8) return { erreur: "Pas assez de morceaux avec extrait dans ce choix." };
      // Une playlist d'un seul artiste compte comme un artiste : on ne cherche que le titre, donc jamais de « moitié ».
      const seul = genre === "artiste" || pistes.filter(p => normaliser(p.a) === normaliser(pistes[0].a)).length > pistes.length * 0.7;
      reglages.libres.push({ id: cle, nom: String(nom || "Thème libre").slice(0, 40), type: seul ? "artiste" : "chanson", connus: genre === "artiste", pistes });
      while (reglages.libres.length > 4) retirer(reglages.libres[0].id);
    }
    if (!reglages.themes.includes(cle)) reglages.themes.push(cle);
    diffuser();
    return { ok: true };
  }

  function retirer(id) {
    reglages.libres = reglages.libres.filter(t => t.id !== id);
    reglages.themes = reglages.themes.filter(t => t !== id);
    diffuser();
  }

  function mettreEnPause() {
    if (!["ecoute", "revele", "classement"].includes(phase)) return;
    pause = !pause;
    if (pause) geler(); else degeler();
    diffuser();
  }

  function avancer() {
    // Un « Suivant » parti juste avant le buzz ne doit pas couper celui qui vient de buzzer.
    if (phase === "buzz" && Date.now() - buzz.debut < 800 / vitesse) return noter("suivant ignoré, buzz trop récent");
    if (phase === "ecoute" || phase === "buzz") return reveler();
    if (phase === "revele" && manche().attend) return;
    if (phase === "revele" || phase === "classement") { pause = false; return suivant(); }
  }

  // Ce que l'hôte et la télécommande ont le droit de faire.
  function commander(a, qui = "télé") {
    if (a.type !== "chercher") noter(`${qui} : ${a.type} ${a.cle || ""} ${a.v ?? ""}`);
    switch (a.type) {
      case "regler": return regler(a.cle, a.v);
      case "lancer": return ["salon", "podium"].includes(phase) ? lancer() : undefined;
      case "suivant": return avancer();
      case "pause": return mettreEnPause();
      case "juger": return juger(a.v);
      case "finir": return jouees.length && !["salon", "podium"].includes(phase) ? terminer() : salon();
      case "salon": return salon();
      case "hote": if (joueurs.has(a.id)) { hote = a.id; diffuser(); } return;
      case "exclure": return a.id !== hote ? sortir(a.id) : undefined;
      case "retirer": return retirer(a.id);
      case "ajouter": return ajouterLibre(a);
      case "chercher": return musique.chercher(String(a.q || "").trim().slice(0, 120)).then(l => ({ liste: l }), () => ({ erreur: "La recherche n'a pas répondu." }));
    }
  }

  function demander(id, a) {
    if (a.type === "entrer") return entrer({ ...a, id });
    const j = joueurs.get(id);
    if (!j || j.secret !== a.s) return { inconnu: true };
    switch (a.type) {
      case "choix": return choisir(j, a.i, a.quand);
      case "texte": return ecrire(j, String(a.v || "").slice(0, 100), a.quand);
      case "passer": return passer(j);
      case "buzz": return buzzer(j, a.n, a.quand);
      case "sortir": return sortir(j.id);
      default: return j.id === hote ? commander(a, j.nom) : undefined;
    }
  }

  // « tele » : l'écran reçoit les propositions dès le compte à rebours, pour les dessiner d'avance. Jamais les téléphones.
  function vue(tele) {
    const m = ["compte", "ecoute", "buzz", "revele", "classement"].includes(phase) ? manche() : null;
    const ouverte = m && phase !== "compte";
    const montre = m && (phase === "revele" || phase === "classement");
    const v = {
      phase, erreur, hote, pause, manche: n + 1, total, reste: Math.round(reste()), gele: !!minuteur && !minuteur.id,
      duree: duree(), apres: apres(),
      reglages: { ...reglages, libres: reglages.libres.map(({ id, nom, type }) => ({ id, nom, type })) },
      themes: themes.map(({ id, nom }) => ({ id, nom })),
      joueurs: [...joueurs.values()].map(j => {
        const r = ouverte ? m.reponses.get(j.id) : null;
        return {
          id: j.id, nom: j.nom, avatar: j.avatar, score: j.score, rang: j.rang, avant: j.avant, ici: j.ici, serie: j.serie,
          fini: ouverte ? fini(j) : false, trouve: r ? Object.keys(r.trouve) : [],
          ...(montre && { gain: j.gain, juste: j.juste, temps: j.temps, fois: j.fois, choix: r ? r.choix : undefined }),
        };
      }),
    };
    if (m) Object.assign(v, { theme: m.theme, genre: m.genre, cibles: m.cibles.map(c => c.cle), dernier: n + 1 >= total, suite: n + 1 < total && manches[n + 1] ? manches[n + 1].theme : "" });
    if ((ouverte || (m && tele)) && reglages.mode === "qcm") v.options = m.options;
    if (phase === "buzz") v.buzz = { id: buzz.id };
    if (montre) Object.assign(v, { bonne: m.bonne, attend: m.attend || null, solution: { ...solutionDe(m.piste), pochette: m.pochette, cle: cleDe(m.piste) } });
    if (podium) v.podium = { ...podium, morceaux: jouees };
    return v;
  }

  return {
    demander, signe, tic, commander, vue,
    reponse: () => { const m = manche(); return m && m.piste ? { cle: passage + "/" + n, solution: solutionDe(m.piste), son: m.son } : null; },
    son: () => { const m = manche(); return m ? { n, son: m.son, pochette: m.pochette } : null; },
    triche: () => ({ ...manche(), proposer, tous: manches }), // pour les essais
    dejaVus: l => { for (const c of l) vus.add(String(c)); },
    fermer() { passage++; arreter(); },
  };
};
})(typeof Texte === "object" ? Texte : require("./texte.js"));
if (typeof module === "object") module.exports = creerPartie;
