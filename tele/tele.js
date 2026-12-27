"use strict";
const BASE = "blindtest-x7k2/";
const PAGE = "glime32.github.io/blindtest";
const SERVICE = "http://127.0.0.1:" + (new URLSearchParams(location.search).get("port") || 8130);
const tele = typeof tizen !== "undefined";

const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const garde = {
  lire(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  ecrire(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const COCHE = '<svg class="marque" viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="#3ddc84"/><path d="M11 21l6 6 12-13" fill="none" stroke="#000" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

let navigue = false, v = null, avant = null, enService = false, fin = 0, demande = false, envoi = null, envoye = "", envoyeA = 0, passe = 0;

/* musique : directement si la télé le permet, sinon par le petit service, qui n'est lancé que là */
const lire = async (u, ms = 12000) => {
  const r = await fetch(u, { signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.arrayBuffer();
};
const parService = url => lire(SERVICE + "/tirer?u=" + encodeURIComponent(url));
let service = null, rates = 0;
function ouvrirService() {
  return service = service || (async () => {
    if (tele) {
      const id = tizen.application.getCurrentApplication().appInfo.packageId + ".BlindTestService";
      try {
        tizen.application.launchAppControl(new tizen.ApplicationControl("http://tizen.org/appcontrol/operation/service"), id, () => {}, e => console.log("service", e.message));
      } catch (e) { console.log("service", e.message); }
    }
    for (let i = 0; i < (tele ? 40 : 3); i++) {
      if (await lire(SERVICE + "/vie", 1000).then(() => true, () => false)) {
        setInterval(() => fetch(SERVICE + "/vie").catch(() => {}), 5000);
        return enService = true;
      }
      await new Promise(r => setTimeout(r, 250));
    }
    service = null;
    return false;
  })();
}
const prete = lire("https://api.deezer.com/infos", 5000).then(() => true, () => ouvrirService());
async function tirer(url) {
  await prete;
  if (enService) return parService(url);
  try {
    const d = performance.now(), b = await lire(url);
    if (!url.startsWith("https://api.")) noter(`extrait tiré en ${Math.round(performance.now() - d)} ms, ${b.byteLength >> 10} Ko`);
    rates = 0;
    return b;
  } catch (e) {
    if (++rates < 3 || !(await ouvrirService())) throw e;
    return parService(url);
  }
}
// La pochette est décodée d'avance : à la révélation, il n'y a plus qu'à la poser.
async function image(url) {
  const i = new Image();
  i.crossOrigin = "anonymous"; // sans quoi ses couleurs ne se lisent pas
  i.src = url;
  await Promise.race([i.decode().catch(() => {}), new Promise(ok => setTimeout(ok, 5000))]);
  return i;
}
const petite = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
petite.canvas.width = petite.canvas.height = 16;
function couleurs(i) {
  try {
    petite.clearRect(0, 0, 16, 16);
    petite.drawImage(i, 0, 0, 16, 16);
    return Couleurs.choisir(petite.getImageData(0, 0, 16, 16).data);
  } catch { return { fond: ORANGE, encre: "#000000", accent: "#000000" }; }
}
const musique = creerMusique({
  tirer,
  async preparer(octets, pochette) {
    // Décoder prend une seconde sur un petit processeur : jamais pendant un passage d'écran.
    while (v && v.phase !== "chargement" && performance.now() - passe < 900) await new Promise(ok => setTimeout(ok, 150));
    const d = performance.now(), [son, i] = await Promise.all([Son.preparer(octets), image(pochette)]);
    noter(`extrait décodé en ${Math.round(performance.now() - d)} ms`);
    son.pochette = i;
    son.couleurs = couleurs(i);
    return son;
  },
});

// Le journal de la partie : en mémoire pendant le jeu, écrit dans la télé une fois la réponse affichée.
const journal = garde.lire("bt-journal") || [];
let noter = texte => { journal.push(new Date().toISOString().slice(5, 23) + " " + texte); };
let ranger = () => { journal.splice(0, Math.max(0, journal.length - 1500)); garde.ecrire("bt-journal", journal); };
// Un blocage ne coûte rien à relever ; les images, elles, ne sont comptées qu'à l'arrivée de chaque écran.
try {
  new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.duration > 100) noter(`BLOCAGE ${Math.round(e.duration)} ms, ${v ? v.phase : "ouverture"} + ${Math.round(e.startTime - passe)} ms`); }).observe({ entryTypes: ["longtask"] });
} catch {}
function chronometrer(phase) {
  const d = passe;
  let n = 0, pire = 0, hier = d;
  requestAnimationFrame(function image(t) {
    pire = Math.max(pire, t - hier);
    hier = t;
    n++;
    if (t - d < 1500 && passe === d) return requestAnimationFrame(image);
    noter(`perf ${phase} ${Math.round(n * 1000 / (t - d))} images/s, pire ${Math.round(pire)} ms${performance.memory ? ", " + (performance.memory.usedJSHeapSize / 1e6).toFixed(1) + " Mo" : ""}`);
  });
}
noter("version " + document.querySelector("meta[name=version]").content + " " + navigator.userAgent);
addEventListener("error", e => noter("ERREUR " + e.message + " " + e.lineno));
addEventListener("unhandledrejection", e => noter("ERREUR " + (e.reason && e.reason.message)));

/* la partie et la salle */
const partie = creerPartie({ musique, morceaux: MORCEAUX, diffuser, noter });
function diffuser() {
  if (demande) return;
  demande = true;
  // L'écran d'abord, les téléphones juste après. Dans une même manche, au plus quatre envois par seconde :
  // celui qui répond a déjà sa confirmation, les autres peuvent attendre un peu.
  queueMicrotask(() => {
    demande = false;
    const e = partie.vue(true), ou = e.phase + e.manche + e.pause + (e.buzz ? e.buzz.id : "") + (e.attend || "");
    afficher(e);
    if (envoi && ou === envoye) return;
    clearTimeout(envoi);
    const attente = ou === envoye ? Math.max(0, 250 - (performance.now() - envoyeA)) : 0;
    envoye = ou;
    envoi = setTimeout(() => { envoi = null; envoyeA = performance.now(); salle.publier(partie.vue()); }, attente);
  });
}
const vieux = garde.lire("bt-code");
const salle = Salle.ouvrir({
  base: BASE,
  code: vieux && Date.now() - vieux.t < 6 * 3600e3 ? vieux.code : "",
  surDemande: (id, a) => partie.demander(id, a),
  surSigne: (id, la) => partie.signe(id, la),
  surLien: ok => { noter(ok ? "liaison ouverte" : "LIAISON COUPÉE"); document.body.classList.toggle("sans-reseau", !ok && !!v); if (ok && !v) chaude.then(diffuser); },
});
garde.ecrire("bt-code", { code: salle.code, t: Date.now() });
partie.dejaVus(garde.lire("bt-vus") || []);
setInterval(partie.tic, 1000);

/* petits outils d'affichage */
function liste(ul, items, creer, regler) {
  const la = new Map([...ul.children].map(e => [e.dataset.id, e]));
  items.forEach((x, i) => {
    let e = la.get(String(x.id));
    if (!e) { e = creer(x); e.dataset.id = x.id; }
    la.delete(String(x.id));
    if (ul.children[i] !== e) ul.insertBefore(e, ul.children[i] || null);
    regler(e, x, i);
  });
  for (const e of la.values()) e.remove();
}
const elem = (balise, html = "", classe = "") => { const e = document.createElement(balise); e.innerHTML = html; e.className = classe; return e; };
// Les personnages sont dessinés une fois en images : les montrer ne coûte presque plus rien.
const tetes = [];
(function suivante(n) {
  if (n === Avatars.nombre) return;
  const i = new Image();
  i.onload = () => {
    const c = document.createElement("canvas");
    c.width = c.height = 280;
    c.getContext("2d").drawImage(i, 0, 0, 280, 280);
    c.toBlob(b => { if (b) tetes[n] = `<img class="avatar" alt="" src="${URL.createObjectURL(b)}">`; requestIdleCallback(() => suivante(n + 1)); });
  };
  i.src = "data:image/svg+xml," + encodeURIComponent(Avatars.dessin(n).replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg" width="280" height="280"'));
})(0);
const tete = n => `<div class="tete">${tetes[n] || Avatars.dessin(n)}</div>`;
// Récrire le même texte oblige quand même la télé à tout remettre en place.
const ecrire = (e, t) => { if (e.textContent !== t) e.textContent = t; };
const nombre = n => n.toLocaleString("fr-FR");
const joueur = id => v.joueurs.find(j => j.id === id);
const minuteurs = new Set();
const plusTard = (ms, f) => { const m = setTimeout(() => { minuteurs.delete(m); f(); }, ms); minuteurs.add(m); };

function boutons(boite, choix, actif, action) {
  liste(boite, choix, x => {
    const b = elem("button");
    b.dataset.f = "";
    b.onclick = () => action(b.valeur);
    return b;
  }, (b, x) => {
    b.valeur = x.id;
    if (b.textContent !== x.nom) b.textContent = x.nom;
    b.setAttribute("aria-pressed", actif(x.id));
  });
}
const regler = (cle, valeur) => { Son.effet.choix(); partie.commander({ type: "regler", cle, v: valeur }); };

// L'aplat est une image de disque qu'on agrandit : la puce n'a rien à redessiner en route.
const aplat = $("inonde").getContext("2d");
const ORANGE = "#ff4f2e";
let teinte = "";
function teindre(couleur) {
  if (couleur === teinte) return;
  teinte = aplat.fillStyle = couleur;
  aplat.beginPath();
  aplat.arc(200, 200, 199, 0, 7);
  aplat.fill();
}

/* écrans */
const MODES = [{ id: "qcm", nom: "4 choix" }, { id: "buzzer", nom: "Buzzer" }, { id: "texte", nom: "Clavier" }, { id: "voix", nom: "Voix haute" }];
const AIDES = {
  qcm: "Quatre réponses sur ton tel. Le plus rapide marque le plus.",
  buzzer: "Buzze : la musique s'arrête, tu as 10 secondes.",
  texte: "Écris la réponse sur ton tel. Les petites fautes passent.",
  voix: "Personne ne buzze. La télé donne la réponse à la fin.",
};

let deroule = false;
// À la télécommande, OK sur un joueur en fait l'hôte.
function nouveau(id) {
  const li = elem("li", '<div class="tete"></div><span class="nom"></span>', "neuf");
  li.dataset.f = "";
  li.tabIndex = -1;
  li.onclick = () => { Son.effet.choix(); partie.commander({ type: "hote", id }); };
  li.onfocus = li.onblur = () => setTimeout(() => { if (v.phase === "salon") salon(); });
  return li;
}
function salon() {
  const r = v.reglages, ici = v.joueurs;
  $("combien").textContent = ici.length ? `${ici.length} joueur${ici.length > 1 ? "s" : ""}` : "On attend les joueurs";
  const places = ici.concat(Array.from({ length: 12 - ici.length }, (_, i) => ({ id: "libre" + i, libre: true })));
  liste($("places"), places, x => x.libre ? elem("li", '<div class="libre"></div>') : nouveau(x.id), (li, x) => {
    if (x.libre) return;
    if (li.avatar !== x.avatar) { li.avatar = x.avatar; li.firstChild.innerHTML = tetes[x.avatar] || Avatars.dessin(x.avatar); }
    li.lastChild.textContent = x.nom;
    li.classList.toggle("parti", !x.ici);
    li.classList.toggle("hote", x.id === v.hote);
  });
  // Les thèmes perso restent repliés derrière un seul bouton.
  const perso = r.libres.length ? [{ id: "perso", nom: "Thèmes perso" }] : [];
  boutons($("themes"), v.themes.concat(perso, deroule ? r.libres : []),
    id => id === "perso" ? r.libres.some(t => r.themes.includes(t.id)) : r.themes.includes(id),
    id => { if (id !== "perso") return regler("theme", id); deroule = !deroule; salon(); });
  boutons($("modes"), MODES, id => r.mode === id, id => regler("mode", id));
  boutons($("manches"), [10, 15, 20, 30].map(n => ({ id: n, nom: String(n) })), id => r.manches === id, id => regler("manches", id));
  boutons($("durees"), [1, 5, 10, 15, 20, 30].map(n => ({ id: n, nom: String(n) })), id => r.duree === id, id => regler("duree", id));
  const eteint = $("lancer").disabled;
  $("lancer").disabled = (!ici.length && r.mode !== "voix") || !r.themes.length;
  if (eteint && !$("lancer").disabled && !navigue && !fenetre.ouverte) viser();
  $("salon-aide").classList.toggle("erreur", !!v.erreur);
  const vise = joueur((document.activeElement.closest("#places li") || { dataset: {} }).dataset.id);
  $("salon-aide").textContent = v.erreur || (vise ? vise.id === v.hote ? `${vise.nom} est l'hôte.` : `OK : ${vise.nom} devient l'hôte.` : !r.themes.length ? "Choisis un thème." : AIDES[r.mode] + (v.apres ? ` ${r.duree} s de musique, puis ${v.apres / 1000} s pour répondre.` : ""));
}

const DIRE = { chanson: "Artiste et titre", titre: "Titre", film: "Film", serie: "Série", dessin: "Dessin animé", anime: "Anime", jeu: "Jeu vidéo" };
const REDIT = ["anime", "jeu"]; // le nom du thème le dit déjà
// Un film, un anime, un jeu : un seul mot suffit. Une chanson : le nom du thème, et dessous ce qu'il faut trouver.
const OEUVRES = ["film", "serie", "dessin", "anime", "jeu"];
const themeDit = () => OEUVRES.includes(v.genre) ? DIRE[v.genre] : v.theme;
const CIBLES = { artiste: "Artiste", titre: "Titre", oeuvre: "Trouvé" };
const CONSIGNES = { buzzer: "", texte: "Écris sur ton tel.", voix: "Dis-le à voix haute." };

function manche() {
  const mode = v.reglages.mode;
  ecrire($("numero"), `${v.manche} / ${v.total}`);
  const theme = themeDit();
  ecrire($("theme"), theme);
  $("theme").className = theme.length > 18 ? "long" : "";
  ecrire($("question"), OEUVRES.includes(v.genre) ? "" : DIRE[v.genre]);
  $("jeu").dataset.mode = mode;
  ecrire($("reponds"), v.apres ? v.apres / 1000 + " secondes pour répondre" : "");
  $("butee").hidden = !v.apres;
  $("butee").style.left = v.apres / v.duree * 100 + "%";
  const cle = v.manche + mode;
  const p = $("propositions");
  if (p.dataset.cle !== cle) {
    p.dataset.cle = cle;
    p.innerHTML = mode === "qcm" ? v.options.map((o, i) => `<div class="prop"><b>${"ABCD"[i]}</b><div><strong>${esc(o[0])}</strong>${o[1] ? `<span>${esc(o[1])}</span>` : ""}</div></div>`).join("")
: `${mode === "texte" ? v.cibles.map(c => `<div class="cible" data-c="${c}">${CIBLES[c]}<span></span></div>`).join("") : ""}<p class="consigne">${CONSIGNES[mode]}</p>`;
  }
  if (mode === "texte") for (const e of p.querySelectorAll(".cible")) ecrire(e.lastChild, `${v.joueurs.filter(j => j.trouve.includes(e.dataset.c)).length} / ${v.joueurs.length}`);
}

// Sans aucun tel, un petit groupe joue quand même.
const GROUPE = [1, 4, 7, 2, 10, 3].map(avatar => ({ id: "groupe" + avatar, avatar, nom: "", ici: true, trouve: [] }));
const acteurs = () => v.joueurs.length ? v.joueurs : GROUPE;
function personnages() {
  const l = acteurs(), n = Math.min(210, 1500 / l.length), s = $("scene"), ecoute = v.phase === "ecoute";
  if (s.nombre !== l.length) {
    s.nombre = l.length;
    s.style.setProperty("--n", n + "px");
    s.style.setProperty("--g", Math.min(150, 1740 / l.length - n) + "px");
  }
  liste(s, l, j => elem("div", `<b class="gain"></b><div class="points"></div>${COCHE}<div class="geste"><div class="danse">${tete(j.avatar)}</div></div><p class="nom"></p>`, "perso"), (d, j) => {
    const c = d.classList;
    c.toggle("pret", ecoute && !!j.fini);
    c.toggle("parti", !j.ici);
    if (v.phase !== "revele") c.remove("gagne", "perd", "moins");
    ecrire(d.lastChild, j.nom);
    const p = ecoute && v.reglages.mode === "texte" && v.cibles.length > 1 && !j.fini ? v.cibles.map(x => `<i class="${j.trouve.includes(x) ? "oui" : ""}"></i>`).join("") : "";
    if (d.points !== p) d.querySelector(".points").innerHTML = d.points = p;
  });
}
// La force du son est connue d'avance : tout ce qui bouge avec la musique est écrit pendant l'annonce, puis la puce
// graphique le joue seule. Un tiers des personnages saute sur les attaques, un tiers suit la force, un tiers a un temps de retard.
let danses = [];
function preparerDanse() {
  const son = (partie.son() || {}).son;
  for (const a of danses) a.cancel();
  danses = [];
  if (!son) return;
  const p = son.profil, fort = Debut.force(p) || 1, depart = Math.round(Debut.choisir(p, v.reglages.duree) / Debut.PAS), n = v.reglages.duree * 10;
  const force = k => p[(depart + 2 * Math.max(0, k)) % p.length] / fort, borne = x => Math.min(1, Math.max(0, x));
  const suites = [k => borne((force(k) - force(k - 1)) * 1.3), k => borne(force(k) / 1.7) ** 2, k => borne((force(k - 1) - force(k - 2)) * 1.1 + 0.15 * force(k))];
  const jouer = (e, suite, dessin) => {
    const a = e.animate(Array.from({ length: n + 1 }, (_, k) => ({ transform: dessin(k && k < n ? suite(k) : 0) })), n * 100);
    a.pause();
    danses.push(a);
  };
  [...$("scene").querySelectorAll(".danse")].forEach((d, i) => jouer(d, suites[i % 3], h => `translateY(${(-h * 46).toFixed(0)}px) scale(${(1.03 - h * 0.08).toFixed(3)},${(0.96 + h * 0.14).toFixed(3)}) rotate(${((i % 2 ? 1 : -1) * h * 7).toFixed(1)}deg)`));
  couronnes.forEach((c, i) => jouer(c, k => borne(force(k - i) / 1.6) ** 2, h => `scale(${(0.75 + h * 0.25).toFixed(3)})`));
}
// Peu d'étapes : chaque nombre écrit oblige la télé à le redessiner.
const compter = (e, de, a, signe = "") => { const n = v.joueurs.length > 6 ? 2 : 6; for (let k = 1; k <= n; k++) plusTard(k * 660 / n, () => { e.textContent = signe + nombre(Math.round((de + (a - de) * (1 - (1 - k / n) ** 2)) / 10) * 10); }); };

function compte() {
  const c = $("chiffre"), premier = v.manche === 1;
  const montrer = t => { c.textContent = t; c.className = ""; c.offsetWidth; c.className = "bat"; };
  $("compte-theme").textContent = premier ? v.theme : "";
  $("compte-theme").className = v.theme.length > 18 ? "long" : "";
  $("compte-dire").textContent = !premier || REDIT.includes(v.genre) ? "" : DIRE[v.genre];
  $("pancarte").hidden = premier;
  $("pancarte").className = v.dernier ? "long" : "";
  $("pancarte").firstChild.textContent = v.dernier ? "Dernière manche" : "Manche " + v.manche;
  $("pancarte-theme").textContent = premier ? "" : themeDit();
  c.textContent = "";
  if (!premier) return plusTard(1000, () => Son.effet.compte());
  [3, 2, 1].forEach((n, i) => plusTard(200 + i * 1100, () => { montrer(n); Son.effet.compte(); }));
}

function buzz() {
  const id = v.buzz.id, j = joueur(id), q = $("buzz-qui");
  if (j && q.joueur !== id) {
    q.joueur = id;
    teindre(Avatars.couleur(j.avatar));
    q.innerHTML = Avatars.dessin(j.avatar);
    $("buzz-nom").textContent = j.nom;
  }
  if (!fenetre.ouverte) $("voir").focus();
}
function rebours() {
  const e = $("buzz-reste"), fin = performance.now() + v.reste;
  for (let s = Math.ceil(v.reste / 1000); s >= 0; s--) plusTard(fin - performance.now() - s * 1000, () => { e.textContent = s; if (s && s <= 3) Son.effet.compte(); });
  e.textContent = Math.ceil(v.reste / 1000);
}
// Bon, la moitié (artiste ou titre seulement) ou raté, une fois la réponse montrée.
function verdict() {
  const boite = $("attend-boutons");
  const l = v.cibles.length === 2 ? [["tout", "Tout bon"], ["moitie", "La moitié"], ["non", "Raté"]] : [["tout", "Bon"], ["non", "Raté"]];
  const deja = boite.contains(document.activeElement);
  liste(boite, l.map(([id, nom]) => ({ id, nom })), x => {
    const b = elem("button", x.nom);
    b.dataset.f = "";
    b.onclick = () => partie.commander({ type: "juger", v: x.id });
    return b;
  }, () => {});
  if (!deja && !fenetre.ouverte) boite.firstElementChild.focus();
}

// La réponse est mise en place hors de l'écran pendant l'écoute : pochette et textes sont déjà dessinés
// quand il faut la montrer. Rien n'en part vers les téléphones.
let preparee = -1, habit = null;
function preparerReponse() {
  const m = partie.reponse();
  if (!m || preparee === m.cle) return;
  preparee = m.cle;
  const titre = m.solution.oeuvre || m.solution.titre;
  if (m.son) { m.son.pochette.id = "pochette"; $("pochette").replaceWith(m.son.pochette); }
  $("rv-titre").textContent = titre;
  $("rv-titre").className = titre.length > 44 ? "enorme" : titre.length > 20 ? "long" : "";
  $("rv-artiste").textContent = m.solution.detail;
  $("attend").hidden = true;
  habit = m.son && m.son.couleurs || { fond: ORANGE, encre: "#000000", accent: "#000000" };
  for (const e of [$("revele"), $("ensuite"), $("scene")]) for (const c of ["fond", "encre", "accent"]) e.style.setProperty("--" + c, habit[c]);
  if (v.reglages.mode !== "buzzer") return teindre(habit.fond);
  $("buzz-reste").textContent = 10;
}
function revele() {
  preparerReponse();
  teindre(habit.fond);
}
function trouves() {
  const j = v.attend && joueur(v.attend);
  $("attend").hidden = !j;
  if (j) { $("attend-qui").innerHTML = tete(j.avatar) + `<span>${esc(j.nom)}</span>`; return verdict(); }
  const voix = v.reglages.mode === "voix";
  for (const d of $("scene").children) {
    const j = joueur(d.dataset.id), gagne = voix || !!(j && j.juste);
    d.classList.remove("perd", "gagne");
    d.classList.add(gagne ? "gagne" : "perd");
    d.classList.toggle("moins", !!j && j.gain < 0);
    d.firstChild.textContent = "";
    if (!voix && gagne) compter(d.firstChild, 0, j.gain, "+");
    else if (j && j.gain < 0) compter(d.firstChild, 0, j.gain);
  }
  if (!voix) plusTard(250, () => v.joueurs.some(j => j.juste) ? Son.effet.bravo() : Son.effet.rate());
}

// Les colonnes poussent, puis ceux qui montent sautent par-dessus les autres.
function classement() {
  const l = v.joueurs, n = l.length, pas = Math.min(420, 1776 / n), w = Math.min(380, pas - 24), max = Math.max(1, ...l.map(j => Math.max(j.score, j.score - j.gain)));
  const debut = [...l].sort((a, b) => (a.avant || a.rang) - (b.avant || b.rang)), apres = [...l].sort((a, b) => a.rang - b.rang);
  const y = s => Math.min(890 - 500 * s / max, 640) - w; // le nom et le score restent à l'écran, même à zéro point
  const x = i => (1776 - pas * (n - 1) - w) / 2 + i * pas;
  const serie = Math.max(...l.map(j => j.serie)), noms = l.filter(j => j.serie === serie).map(j => j.nom);
  $("serie").textContent = serie < 2 ? "" : `${noms.join(", ").replace(/, ([^,]*)$/, " et $1")} : ${serie} bonnes réponses de suite`;
  $("rangs").className = n > 6 ? "serre" : "";
  $("rangs").style.setProperty("--w", w + "px");
  $("rangs").innerHTML = "";
  for (const j of debut) {
    const de = x(debut.indexOf(j)), a = x(apres.indexOf(j)), haut = y(j.score), bas = y(j.score - j.gain), monte = a < de;
    const li = elem("li", `${tete(j.avatar)}<div class="col">${j.avant || j.rang}<span>${esc(j.nom)}</span><span>${nombre(j.score - j.gain)}</span></div>`), t = li.firstChild, col = li.lastChild;
    li.style.cssText = `--c:${Avatars.couleur(j.avatar)};transform:translate(${de}px,${bas}px)`;
    $("rangs").append(li);
    plusTard(600, () => {
      li.animate([{ transform: `translate(${de}px,${bas}px)` }, { transform: `translate(${de}px,${haut}px)` }], { duration: 800, easing: "cubic-bezier(.3,0,.2,1)", fill: "forwards" });
      if (j.gain) compter(col.lastChild, j.score - j.gain, j.score);
    });
    plusTard(1500, () => {
      li.style.zIndex = monte ? 3 : 1;
      li.animate([{ transform: `translate(${de}px,${haut}px)` }, { transform: `translate(${a}px,${haut}px)` }], { duration: 600, easing: "cubic-bezier(.5,0,.2,1)", fill: "forwards" });
      if (monte) t.animate([{ transform: "scale(1.15,.8)" }, { transform: "translateY(-150px) rotate(-340deg)" }, { transform: "rotate(-360deg)" }], { duration: 600 });
      col.firstChild.textContent = j.rang;
    });
    plusTard(2150, () => li.classList.toggle("roi", j.rang === 1));
  }
}

const MARCHES = [[2, 800, 300, 220, 0.1], [1, 40, 430, 250, 0.4], [0, 420, 580, 330, 0.9]]; // place, gauche, hauteur, personnage, départ
function podium() {
  const voix = v.reglages.mode === "voix", l = [...v.joueurs].sort((a, b) => a.rang - b.rang);
  $("podium").classList.toggle("sans-points", voix);
  $("marches").innerHTML = $("generique").innerHTML = $("suite").innerHTML = $("stats").innerHTML = "";
  Son.effet.podium();
  if (voix) return generique();
  for (const [i, x, h, t, d] of MARCHES) {
    const j = l[i];
    if (!j) continue;
    const e = elem("div", `${tete(j.avatar)}${j.rang}<span>${esc(j.nom)}</span><span>${nombre(j.score)} points</span>`, "marche"), c = e.firstChild, cote = i === 2 ? 1 : -1;
    e.style.cssText = `left:${x}px;--h:${h}px;--t:${t}px;--c:${Avatars.couleur(j.avatar)}`;
    $("marches").append(e);
    e.animate([{ transform: `translateY(${h + 20}px)` }, { transform: "none" }], { duration: 500, delay: d * 1000, easing: "cubic-bezier(.2,1.2,.4,1)", fill: "backwards" });
    c.animate([{ transform: `translate(${cote * 1300}px,300px) rotate(${cote * 400}deg)` }, { transform: `translate(${cote * 300}px,-420px) rotate(${cote * 120}deg)`, offset: 0.55 }, { transform: "none" }], { duration: 900, delay: d * 1000 + 300, easing: "cubic-bezier(.3,.2,.6,1)", fill: "backwards" });
    if (!i) c.animate([{ transform: "scale(1.1,.86)" }, { transform: "translateY(-120px) scale(.95,1.07)" }, { transform: "scale(1.1,.86)" }], { duration: 620, delay: d * 1000 + 1250, iterations: Infinity });
  }
  $("suite").className = l.length > 7 ? "beaucoup" : "";
  $("suite").innerHTML = l.slice(3).map(j => `<li><span>${j.rang}</span>${tete(j.avatar)}<span>${esc(j.nom)}</span><span>${nombre(j.score)}</span></li>`).join("");
  $("stats").innerHTML = v.podium.stats.map(s => { const j = joueur(s.id); return j ? `<li>${tete(j.avatar)}<div><small>${esc(s.nom)}</small><strong>${esc(j.nom)}</strong></div><span class="valeur">${esc(s.valeur)}</span></li>` : ""; }).join("");
  if (l.length) plusTard(1700, confettis);
}
function generique() {
  const m = v.podium.morceaux, tourne = m.length > 4; // cinq pochettes tiennent à l'écran
  const l = acteurs(), groupe = l.concat(GROUPE.filter(g => !l.some(j => j.avatar === g.avatar))).slice(0, Math.max(6, l.length));
  $("generique").innerHTML = `<h1>Les morceaux de ce soir</h1><ul>${m.concat(tourne ? m.slice(0, 5) : []).map(x => `<li><img alt="" decoding="async" src="${esc(x.pochette.replace("600x600", "264x264"))}"><p>${esc(x.oeuvre || x.titre)}<span>${esc(x.oeuvre ? x.titre : x.artiste)}</span></p></li>`).join("")}</ul><div class="sol"></div><div class="foule">${groupe.map((j, k) => `<div class="tete" style="--k:${k}">${tetes[j.avatar] || Avatars.dessin(j.avatar)}</div>`).join("")}</div>`;
  const ul = $("generique").querySelector("ul");
  ul.style.transform = "translateX(72px)";
  ul.animate([{ transform: "translateX(1920px)" }, { transform: "translateX(72px)" }], { duration: 900, easing: "cubic-bezier(.1,.8,.2,1)" });
  if (tourne) ul.animate([{ transform: "translateX(72px)" }, { transform: `translateX(${72 - m.length * 384}px)` }], { duration: m.length * 2600, delay: 900, iterations: Infinity });
}

/* ce qui bouge */
function barre() {
  const b = $("barre"), total = v.duree;
  for (const a of b.getAnimations()) a.cancel();
  fin = performance.now() + v.reste;
  b.style.transform = `scaleX(${v.reste / total})`;
  if (!v.gele) b.animate([{ transform: `scaleX(${v.reste / total})` }, { transform: "scaleX(0)" }], { duration: v.reste, fill: "forwards" });
}

// Six couronnes de barres, dessinées une seule fois. Les agrandir fait sortir leurs bouts de sous le disque :
// la puce graphique s'en charge.
const COURONNES = 6;
const couronnes = Array.from({ length: COURONNES }, (_, g) => {
  const c = elem("canvas"), x = c.getContext("2d");
  c.width = c.height = 420; // la taille affichée
  x.translate(210, 210);
  x.scale(420 / 900, 420 / 900);
  x.strokeStyle = "#fff";
  x.lineCap = "round";
  x.lineWidth = 10;
  for (let i = 0; i < 72; i++) {
    const m = i % (2 * COURONNES), a = i / 36 * Math.PI;
    if ((m < COURONNES ? m : 2 * COURONNES - 1 - m) !== g) continue;
    x.moveTo(Math.cos(a) * 180, Math.sin(a) * 180);
    x.lineTo(Math.cos(a) * 394, Math.sin(a) * 394);
  }
  x.stroke();
  $("ondes").append(c);
  return c;
});
let ecrit = "", presse = false, tu = false, battement = null;
const muet = oui => $("jeu").classList.toggle("silence", tu = oui);
function battre() {
  if (!v || v.phase !== "ecoute") {
    clearInterval(battement);
    battement = null;
    return muet(false);
  }
  const reste = v.gele ? v.reste : fin - performance.now();
  const silence = v.apres > 0 && reste <= v.apres;
  if (silence !== tu) muet(silence);
  const n = String(Math.max(0, Math.ceil((silence ? reste : reste - v.apres) / 1000)));
  if (n !== ecrit) $("secondes").textContent = ecrit = n;
  if (reste < 5000 !== presse) $("jeu").classList.toggle("presse", presse = !presse);
}

// Trois rideaux de confettis dessinés d'avance, qui tombent à des vitesses différentes.
function confettis() {
  const boite = elem("div");
  boite.id = "confettis";
  for (let r = 0; r < 3; r++) {
    const toile = elem("canvas"), c = toile.getContext("2d");
    toile.width = 960;
    toile.height = 540;
    for (let i = 0; i < 34; i++) {
      const a = Math.random() * 6, n = 7 + Math.random() * 9;
      c.setTransform(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 15 + Math.random() * 930, 15 + Math.random() * 510);
      c.fillStyle = Avatars.couleur((i + r) % 12);
      c.fillRect(-n / 2, -n / 3, n, n * 0.66);
    }
    toile.style.animationDuration = 3.6 + r * 0.9 + "s";
    boite.append(toile);
  }
  $("podium").prepend(boite);
  boite.lastChild.onanimationend = () => boite.remove();
}

function sons(change) {
  const p = v.phase, a = avant ? avant.phase : "";
  if (change) {
    if (p === "ecoute" && a !== "buzz") { const s = partie.son(); if (s && s.son) Son.jouer(s.son, v.reglages.duree); }
    else if (p === "ecoute" || p === "revele") Son.reprendre(p === "revele");
    else if (p === "buzz") { Son.pause(); Son.effet.buzz(); }
    else Son.couper(0.5);
  }
  if (avant && avant.pause !== v.pause) { if (v.pause) Son.pause(); else if (p === "ecoute" || p === "revele") Son.reprendre(); }
  if (!avant) return;
  const finis = x => x.joueurs.filter(j => j.fini).length;
  if (p === "ecoute" && a === "ecoute" && finis(v) > finis(avant)) Son.effet.repondu();
  if (p === "salon" && v.joueurs.length > avant.joueurs.length) Son.effet.arrivee();
}

function afficher(e) {
  avant = v;
  v = e;
  const change = !avant || avant.phase !== v.phase || avant.manche !== v.manche;
  if (change) {
    passe = performance.now();
    noter(`${v.phase} ${v.manche}/${v.total}${v.solution ? " " + v.solution.artiste + " / " + v.solution.titre : ""}`);
    chronometrer(v.phase);
    for (const m of minuteurs) clearTimeout(m);
    minuteurs.clear();
    document.body.dataset.ecran = v.phase;
    navigue = false;
  }
  document.body.classList.toggle("en-pause", v.pause);
  document.body.classList.toggle("arret", v.pause || v.phase !== "ecoute");
  sons(change);
  for (const a of danses) if (v.phase === "ecoute" && !v.pause) a.playState === "paused" && a.play(); else if (v.phase === "ecoute" || v.phase === "buzz") a.pause(); else if (change) a.cancel();
  if (v.phase === "salon") salon();
  ecrire($("ensuite"), v.dernier ? "Dernier morceau" : v.suite ? "Prochain : " + v.suite : "");
  if (["ecoute", "revele"].includes(v.phase)) personnages();
  if (v.phase === "ecoute") {
    manche();
    if (change || avant.gele !== v.gele) barre();
    if (change) {
      battre();
      if (!battement) battement = setInterval(battre, 90);
      if (avant.phase !== "buzz") plusTard(1300, preparerReponse);
    }
  }
  if (v.phase === "buzz") { buzz(); if (change) rebours(); }
  if (change) {
    if (["revele", "podium", "salon"].includes(v.phase)) plusTard(4000, ranger);
    if (v.phase === "chargement") $("ouverture-texte").textContent = v.manche > 1 ? "Le prochain morceau arrive" : "On choisit les morceaux";
    if (v.phase === "compte") { compte(); plusTard(450, () => { manche(); personnages(); preparerDanse(); }); }
    if (v.phase === "revele") {
      revele();
      garde.ecrire("bt-vus", (garde.lire("bt-vus") || []).filter(c => c !== v.solution.cle).concat(v.solution.cle).slice(-500));
    }
    if (v.phase === "classement") classement();
    if (v.phase === "podium") podium();
    if (!fenetre.ouverte && v.phase !== "buzz") viser();
  }
  // Les personnages réagissent une fois l'aplat passé, pour ne pas tout calculer dans la même image.
  if (v.phase === "revele" && change && !v.attend) plusTard(480, trouves);
  else if (v.phase === "revele" && (change || avant.attend !== v.attend)) trouves();
  if (v.phase === "salon" && !fenetre.ouverte && !document.activeElement.closest("#salon")) viser();
}

/* fenêtres : QR Wi-Fi, quitter */
const fenetre = {
  ouverte: false,
  ouvrir(html, l) {
    this.ouverte = true;
    $("fenetre-corps").innerHTML = html;
    $("fenetre-boutons").innerHTML = "";
    l.forEach(([nom, f], i) => {
      const b = elem("button", esc(nom), i ? "" : "principal");
      b.dataset.f = "";
      b.onclick = f;
      $("fenetre-boutons").append(b);
    });
    $("fenetre").hidden = false;
    $("fenetre").querySelector("input, .principal").focus();
  },
  fermer() { this.ouverte = false; $("fenetre").hidden = true; $("fenetre-corps").innerHTML = ""; viser(); },
};
const fermer = () => fenetre.fermer();

function wifi() {
  const w = garde.lire("bt-wifi") || window.WIFI_LOCAL;
  if (!w || !w.nom) return reglerWifi({ nom: "", cle: "" });
  const e = s => String(s).replace(/([\\;,:"])/g, "\\$1");
  fenetre.ouvrir(`<div class="wifi"><div class="carre">${Salle.qr(`WIFI:T:${w.cle ? "WPA" : "nopass"};S:${e(w.nom)};P:${e(w.cle)};;`)}</div><div><h2>Wi-Fi de la maison</h2><p>Scanne pour te connecter à « ${esc(w.nom)} ». Le jeu marche aussi en 4G.</p></div></div>`,
    [["Fermer", fermer], ["Modifier", () => reglerWifi(w)]]);
}
function reglerWifi(w) {
  fenetre.ouvrir(`<h2>QR code du Wi-Fi</h2><p>Le nom et le mot de passe restent dans la télé.</p>
    <label>Nom du Wi-Fi<input id="w-nom" maxlength="32" autocomplete="off" data-f value="${esc(w.nom)}"></label>
    <label>Mot de passe<input id="w-cle" maxlength="63" autocomplete="off" data-f value=""></label>`,
    [["Enregistrer", () => {
      const nom = $("w-nom").value.trim();
      if (!nom) return $("w-nom").focus();
      garde.ecrire("bt-wifi", { nom, cle: $("w-cle").value });
      wifi();
    }], ["Fermer", fermer]]);
}

function retour() {
  if (fenetre.ouverte) return fermer();
  if (v && !["salon", "podium"].includes(v.phase)) {
    if (!v.pause && ["ecoute", "revele", "classement"].includes(v.phase)) partie.commander({ type: "pause" });
    const reprendre = () => { fermer(); if (v.pause) partie.commander({ type: "pause" }); };
    return fenetre.ouvrir("<h2>Arrêter la partie ?</h2><p>Les scores de cette partie seront affichés.</p>",
      [["Continuer", reprendre], ["Arrêter la partie", () => { fermer(); partie.commander({ type: "finir" }); }], ["Quitter le blind test", quitter]]);
  }
  fenetre.ouvrir("<h2>Quitter le blind test ?</h2><p>La salle se ferme sur tous les tels.</p>", [["Rester", fermer], ["Quitter", quitter]]);
}

let parti = false;
function quitter() {
  if (parti) return;
  parti = true;
  ranger();
  Son.couper(0.05);
  partie.fermer();
  salle.fermer();
  if (enService) navigator.sendBeacon(SERVICE + "/quitter");
  if (tele) setTimeout(() => tizen.application.getCurrentApplication().exit(), document.hidden ? 0 : 350);
  else document.body.dataset.ecran = "ouverture", $("ouverture-texte").textContent = "Fermé";
}
// Le bouton Accueil cache l'appli sans la fermer : on ferme vraiment, pour ne rien laisser en mémoire.
if (tele) document.addEventListener("visibilitychange", () => { if (document.hidden) quitter(); });

/* télécommande */
const visibles = () => [...(fenetre.ouverte ? $("fenetre") : $(v ? v.phase : "ouverture") || document.body).querySelectorAll("[data-f]")].filter(e => !e.disabled && e.offsetParent && getComputedStyle(e).visibility !== "hidden");
const PREMIER = { salon: "lancer", podium: "rejouer" };
function viser() {
  const p = v && $(PREMIER[v.phase]);
  if (p && !p.disabled) p.focus({ preventScroll: true });
  else if (v && v.phase === "salon") $("themes").firstElementChild?.focus({ preventScroll: true });
  else if (document.activeElement !== document.body) document.activeElement.blur();
}
function bouger(dx, dy) {
  const de = document.activeElement, l = visibles();
  if (!l.includes(de)) return l[0]?.focus();
  const c = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r]; };
  const [x, y] = c(de);
  let mieux = null, note = Infinity;
  for (const e of l) {
    if (e === de) continue;
    const [ex, ey, r] = c(e);
    const long = dx ? (ex - x) * dx : (ey - y) * dy;
    const cote = dx ? Math.max(0, r.top - y, y - r.bottom) : Math.max(0, r.left - x, x - r.right);
    if (long < 10 || (dx && cote > 0)) continue;
    const n = long + cote * 2;
    if (n < note) { note = n; mieux = e; }
  }
  if (mieux) mieux.focus();
}

const FLECHES = { 37: [-1, 0], 38: [0, -1], 39: [1, 0], 40: [0, 1] };
document.addEventListener("keydown", e => {
  const k = e.keyCode, saisie = document.activeElement.tagName === "INPUT";
  const enCours = v && ["ecoute", "revele", "classement"].includes(v.phase) && !fenetre.ouverte && !v.attend;
  if (k === 10009 || k === 27) { e.preventDefault(); return retour(); }
  if (k === 65376 || k === 65385) return document.activeElement.blur();
  if (FLECHES[k]) {
    if (saisie && FLECHES[k][0]) return;
    e.preventDefault();
    navigue = true;
    if (enCours) return k === 39 ? partie.commander({ type: "suivant" }) : undefined;
    return bouger(...FLECHES[k]);
  }
  if (k === 13 && document.activeElement.closest("#places li")) return document.activeElement.click();
  if (k === 13 && enCours || k === 10252 || k === 415 || k === 19) {
    if (v && ["salon", "podium"].includes(v.phase) && !fenetre.ouverte) return partie.commander({ type: "lancer" });
    if (enCours) partie.commander({ type: "pause" });
  }
  if ((k === 10233 || k === 417) && !fenetre.ouverte) partie.commander({ type: "suivant" });
});

$("lancer").onclick = $("rejouer").onclick = () => partie.commander({ type: "lancer" });
$("changer").onclick = () => partie.commander({ type: "salon" });
$("voir").onclick = () => partie.commander({ type: "suivant" });
$("wifi").onclick = wifi;

// Chaque écran passe une fois sous le titre d'ouverture, à peine transparent : la puce graphique apprend à les
// dessiner maintenant, et pas au moment de la première réponse.
async function chauffer() {
  const c = document.body.classList;
  c.add("chauffe");
  teindre(ORANGE);
  $("rangs").innerHTML = `<li style="--c:#fff">${tete(1)}<div class="col">1</div></li>`;
  $("marches").innerHTML = `<div class="marche" style="--h:300px;--t:220px;--c:#fff">${tete(2)}1</div>`;
  $("scene").innerHTML = `<div class="perso" style="--n:210px">${tete(4)}</div>`;
  $("buzz-qui").innerHTML = Avatars.dessin(3);
  for (const [ou, texte] of [["buzz-nom", "Abc"], ["buzz-reste", "10"], ["rv-titre", "Abcdefg"], ["rv-artiste", "Hij"], ["chiffre", "3"], ["compte-theme", "Abc"], ["reponds", "10 secondes"], ["theme", "Film"], ["secondes", "20"]]) $(ou).textContent = texte;
  for (const p of ["salon", "compte", "ecoute", "revele", "buzz", "classement", "podium"]) {
    document.body.dataset.ecran = p;
    await new Promise(ok => setTimeout(ok, 90));
  }
  document.body.dataset.ecran = "ouverture";
  for (const ou of ["scene", "rangs", "marches", "buzz-qui", "buzz-nom", "rv-titre", "rv-artiste", "chiffre", "compte-theme", "reponds"]) $(ou).innerHTML = "";
  c.remove("chauffe");
}
const chaude = chauffer().catch(() => {});

$("qr").innerHTML = Salle.qr(`https://${PAGE}/#${salle.code}`);
$("code").textContent = salle.code;
$("adresse").textContent = PAGE;

if (tele) {
  for (const t of ["MediaPlayPause", "MediaPlay", "MediaPause", "MediaTrackNext", "MediaFastForward"]) try { tizen.tvinputdevice.registerKey(t); } catch {}
  try { webapis.appcommon.setScreenSaver(webapis.appcommon.AppCommonScreenSaverState.SCREEN_SAVER_OFF, () => {}, () => {}); } catch {}
}
setTimeout(() => { if (!v) $("ouverture-texte").textContent = "Pas de réponse. Vérifie que la télé a internet."; }, 9000);
