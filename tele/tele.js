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
const CROIX = '<svg class="marque" viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="#ff8a75"/><path d="M13 13l14 14M27 13L13 27" stroke="#000" stroke-width="5" stroke-linecap="round"/></svg>';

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
  try { const b = await lire(url); rates = 0; return b; } catch (e) {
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
    const [son, i] = await Promise.all([Son.preparer(octets), image(pochette)]);
    son.pochette = i;
    son.couleurs = couleurs(i);
    return son;
  },
});

/* la partie et la salle */
const partie = creerPartie({ musique, morceaux: MORCEAUX, diffuser });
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
  surLien: ok => { document.body.classList.toggle("sans-reseau", !ok && !!v); if (ok && !v) chaude.then(diffuser); },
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
const secondes = ms => (ms / 1000).toFixed(1).replace(".", ",") + " s";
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

function salon() {
  const r = v.reglages, ici = v.joueurs;
  $("combien").textContent = ici.length ? `${ici.length} joueur${ici.length > 1 ? "s" : ""}` : "On attend les joueurs";
  const places = ici.concat(Array.from({ length: 12 - ici.length }, (_, i) => ({ id: "libre" + i, libre: true })));
  liste($("places"), places, x => x.libre ? elem("li", '<div class="libre"></div>') : elem("li", '<div class="tete"></div><span class="nom"></span>', "neuf"), (li, x) => {
    if (x.libre) return;
    if (li.avatar !== x.avatar) { li.avatar = x.avatar; li.firstChild.innerHTML = tetes[x.avatar] || Avatars.dessin(x.avatar); }
    li.lastChild.textContent = x.nom;
    li.classList.toggle("parti", !x.ici);
    li.classList.toggle("hote", x.id === v.hote);
  });
  boutons($("themes"), v.themes.concat(r.libres), id => r.themes.includes(id), id => regler("theme", id));
  boutons($("modes"), MODES, id => r.mode === id, id => regler("mode", id));
  boutons($("manches"), [10, 15, 20, 30].map(n => ({ id: n, nom: String(n) })), id => r.manches === id, id => regler("manches", id));
  boutons($("durees"), [1, 5, 10, 15, 20, 30].map(n => ({ id: n, nom: String(n) })), id => r.duree === id, id => regler("duree", id));
  const eteint = $("lancer").disabled;
  $("lancer").disabled = (!ici.length && r.mode !== "voix") || !r.themes.length;
  if (eteint && !$("lancer").disabled && !navigue && !fenetre.ouverte) viser();
  $("salon-aide").classList.toggle("erreur", !!v.erreur);
  $("salon-aide").textContent = v.erreur || (!r.themes.length ? "Choisis un thème." : AIDES[r.mode] + (v.apres ? ` ${r.duree} s de musique, puis ${v.apres / 1000} s pour répondre.` : ""));
}

const DIRE = { chanson: "Artiste et titre", titre: "Titre", film: "Film", serie: "Série", dessin: "Dessin animé", anime: "Anime", jeu: "Jeu vidéo" };
const REDIT = ["anime", "jeu"]; // le nom du thème le dit déjà
const CIBLES = { artiste: "Artiste", titre: "Titre", oeuvre: "Trouvé" };
const CONSIGNES = { buzzer: "Buzze dès que tu sais.", texte: "Écris sur ton tel.", voix: "Dis-le à voix haute." };

function manche() {
  const mode = v.reglages.mode;
  $("numero").textContent = `${v.manche} / ${v.total}`;
  $("theme").textContent = v.theme;
  $("question").textContent = DIRE[v.genre];
  $("jeu").dataset.mode = mode;
  $("reponds").textContent = v.apres ? v.apres / 1000 + " secondes pour répondre" : "";
  $("butee").hidden = !v.apres;
  $("butee").style.left = v.apres / v.duree * 100 + "%";
  const cle = v.manche + mode;
  const p = $("propositions");
  if (p.dataset.cle !== cle) {
    p.dataset.cle = cle;
    p.innerHTML = mode === "qcm" ? v.options.map((o, i) => `<div class="prop"><b>${"ABCD"[i]}</b><div><strong>${esc(o[0])}</strong>${o[1] ? `<span>${esc(o[1])}</span>` : ""}</div></div>`).join("")
: `${mode === "texte" ? v.cibles.map(c => `<div class="cible" data-c="${c}">${CIBLES[c]}<span></span></div>`).join("") : ""}<p class="consigne">${CONSIGNES[mode]}</p>`;
  }
  const jouent = mode === "voix" ? [] : v.joueurs;
  if (mode === "texte") for (const e of p.querySelectorAll(".cible")) e.lastChild.textContent = `${jouent.filter(j => j.trouve.includes(e.dataset.c)).length} / ${jouent.length}`;
  liste($("joueurs"), jouent, j => elem("li", `${tete(j.avatar)}<div class="nom">${esc(j.nom)}</div><div class="points"></div>`), (li, j) => {
    const classe = (j.fini && !j.bloque ? "fait" : "") + (j.ici ? "" : " parti");
    if (li.className !== classe) li.className = classe;
    const etat = j.bloque ? "x" : j.fini ? "o" : "";
    if (li.etat !== etat) { li.etat = etat; li.querySelector(".marque")?.remove(); if (etat) li.firstChild.insertAdjacentHTML("beforeend", etat === "o" ? COCHE : CROIX); }
    const p = mode === "texte" && !j.fini ? v.cibles.map(c => `<i class="${j.trouve.includes(c) ? "oui" : ""}"></i>`).join("") : "";
    if (li.points !== p) li.lastChild.innerHTML = li.points = p;
  });
}

function compte() {
  const c = $("chiffre"), premier = v.manche === 1;
  const montrer = (t, texte) => { c.textContent = t; c.className = texte ? "texte" : ""; c.offsetWidth; c.classList.add("bat"); };
  $("compte-theme").textContent = premier ? v.theme : "";
  $("compte-theme").className = v.theme.length > 18 ? "long" : "";
  $("compte-dire").textContent = !premier || REDIT.includes(v.genre) ? "" : DIRE[v.genre];
  if (!premier) { montrer(v.dernier ? "Dernière manche" : "Manche " + v.manche, true); return plusTard(1000, () => Son.effet.compte()); }
  [3, 2, 1].forEach((n, i) => plusTard(200 + i * 1100, () => { montrer(n); Son.effet.compte(); }));
  c.textContent = "";
}

function buzz() {
  const id = v.buzz.id || v.buzz.premier, j = joueur(id), q = $("buzz-qui");
  if (j && q.joueur !== id) {
    q.joueur = id;
    teindre(Avatars.couleur(j.avatar));
    q.innerHTML = Avatars.dessin(j.avatar);
    $("buzz-nom").textContent = j.nom;
  }
  if (v.buzz.id) verdict($("verdict"), j, true);
}
function rebours() {
  const e = $("buzz-reste"), fin = performance.now() + v.reste;
  for (let s = Math.ceil(v.reste / 1000); s >= 0; s--) plusTard(fin - performance.now() - s * 1000, () => { e.textContent = s; if (s && s <= 3) Son.effet.compte(); });
  e.textContent = Math.ceil(v.reste / 1000);
}
// Bon, la moitié (artiste ou titre seulement) ou raté : au buzz comme après la réponse.
function verdict(boite, j, viser) {
  boite.style.visibility = j ? "visible" : "hidden";
  if (!j) return;
  const l = v.cibles.length === 2 ? [["tout", "Tout bon"], ["moitie", "La moitié"], ["non", "Raté"]] : [["tout", "Bon"], ["non", "Raté"]];
  const deja = boite.contains(document.activeElement);
  liste(boite, l.map(([id, nom]) => ({ id, nom })), x => {
    const b = elem("button", x.nom);
    b.dataset.f = "";
    b.onclick = () => partie.commander({ type: "juger", v: x.id });
    return b;
  }, () => {});
  if (viser && !deja && !fenetre.ouverte) boite.firstElementChild.focus();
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
  $("rv-suite").textContent = `${v.manche} / ${v.total}`;
  $("trouves").className = "";
  $("trouves").innerHTML = "";
  $("attend").hidden = true;
  habit = m.son && m.son.couleurs || { fond: ORANGE, encre: "#000000", accent: "#000000" };
  for (const e of [$("revele"), $("ensuite")]) for (const c of ["fond", "encre", "accent"]) e.style.setProperty("--" + c, habit[c]);
  if (v.reglages.mode !== "buzzer") return teindre(habit.fond);
  verdict($("verdict"), true);
  $("buzz-reste").textContent = 10;
}
function revele() {
  preparerReponse();
  teindre(habit.fond);
}
function trouves() {
  const j = v.attend && joueur(v.attend);
  $("attend").hidden = !j;
  if (j) { $("attend-qui").innerHTML = tete(j.avatar) + `<span>${esc(j.nom)}</span>`; return verdict($("attend-boutons"), j, true); }
  if (v.reglages.mode === "voix") return;
  const ok = v.joueurs.filter(j => j.juste).sort((a, b) => a.temps - b.temps);
  const l = $("trouves");
  l.className = ok.length > 5 ? "beaucoup" : "";
  l.innerHTML = ok.map(j => `<li>${tete(j.avatar)}<span class="nom">${esc(j.nom)}</span><span class="duree">${secondes(j.temps)}</span><span class="gain">${j.fois > 1 ? `<span class="fois">×${String(j.fois).replace(".", ",")}</span>` : ""}+${nombre(j.gain)}</span></li>`).join("") || '<li class="personne">Personne</li>';
  l.classList.add("entre");
  plusTard(250, () => ok.length ? Son.effet.bravo() : Son.effet.rate());
}

function classement() {
  const l = v.joueurs, serre = l.length > 6;
  const place = (e, i) => { e.style.transform = serre ? `translate(${i >= 6 ? 856 : 0}px,${(i % 6) * 134}px)` : `translateY(${i * 132}px)`; };
  const apres = [...l].sort((a, b) => a.rang - b.rang);
  const debut = [...l].sort((a, b) => a.avant - b.avant);
  $("rangs").className = serre ? "serre" : "";
  $("rangs").innerHTML = "";
  for (const j of debut) {
    const d = j.avant ? j.avant - j.rang : 0;
    const li = elem("li", `<span class="rang">${j.avant || ""}</span>${tete(j.avatar)}<span class="nom">${esc(j.nom)}</span><span class="bouge ${d > 0 ? "haut" : "bas"}"></span><span class="score">${nombre(j.score)}</span>`);
    $("rangs").append(li);
    place(li, debut.indexOf(j));
    plusTard(900, () => {
      place(li, apres.indexOf(j));
      li.firstChild.textContent = j.rang;
      li.classList.toggle("un", j.rang === 1);
      if (d) li.querySelector(".bouge").textContent = (d > 0 ? "▲ " : "▼ ") + Math.abs(d);
    });
  }
}

function podium() {
  const l = v.reglages.mode === "voix" ? [] : [...v.joueurs].sort((a, b) => a.rang - b.rang), m = v.podium.morceaux;
  $("podium").classList.toggle("sans-points", !l.length);
  $("ecoutes").className = m.length > 15 ? "deux" : m.length > 10 ? "" : "grand";
  $("ecoutes").innerHTML = l.length ? "" : m.map(x => `<li><strong>${esc(x.oeuvre || x.titre)}</strong> ${esc(x.oeuvre ? x.titre : x.artiste)}</li>`).join("");
  $("marches").innerHTML = [1, 0, 2].map(i => l[i] ? `<div class="marche p${i + 1}" style="--d:${[1.4, 0.7, 0.1][i]}">${tete(l[i].avatar)}<div class="nom">${esc(l[i].nom)}</div><div class="bloc">${l[i].rang}<span>${nombre(l[i].score)} pts</span></div></div>` : "<div></div>").join("");
  $("suite").className = l.length > 7 ? "beaucoup" : "";
  $("suite").innerHTML = l.slice(3).map(j => `<li><span>${j.rang}</span>${tete(j.avatar)}<span>${esc(j.nom)}</span><span>${nombre(j.score)}</span></li>`).join("");
  $("stats").innerHTML = v.podium.stats.map(s => { const j = joueur(s.id); return j ? `<li>${tete(j.avatar)}<div><small>${esc(s.nom)}</small><strong>${esc(j.nom)}</strong></div><span class="valeur">${esc(s.valeur)}</span></li>` : ""; }).join("");
  Son.effet.podium();
  if (l.length) plusTard(1700, confettis);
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
// la puce graphique s'en charge à chaque image, le processeur ne donne une taille que onze fois par seconde.
const COURONNES = 6, tailles = new Float32Array(COURONNES);
const couronnes = Array.from({ length: COURONNES }, (_, g) => {
  const c = elem("canvas"), x = c.getContext("2d");
  c.width = c.height = 640;
  x.translate(320, 320);
  x.scale(640 / 900, 640 / 900);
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
    tailles.fill(0);
    return muet(false);
  }
  const s = Son.joue() ? Son.spectre() : null;
  for (let k = 0; k < COURONNES; k++) {
    const h = s ? s[1 + k * 6] / 255 : 0;
    tailles[k] += (h - tailles[k]) * (h > tailles[k] ? 0.85 : 0.5);
    couronnes[k].style.transform = `scale(${(0.75 + tailles[k] * tailles[k] * 0.25).toFixed(3)})`;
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
    for (const m of minuteurs) clearTimeout(m);
    minuteurs.clear();
    document.body.dataset.ecran = v.phase;
    navigue = false;
  }
  document.body.classList.toggle("en-pause", v.pause);
  document.body.classList.toggle("arret", v.pause || v.phase !== "ecoute");
  sons(change);
  if (v.phase === "salon") salon();
  $("ensuite").textContent = v.dernier ? "Dernier morceau" : v.suite ? "Ensuite : " + v.suite : "";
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
    if (v.phase === "chargement") $("ouverture-texte").textContent = v.manche > 1 ? "Le prochain morceau arrive" : "On choisit les morceaux";
    if (v.phase === "compte") { compte(); plusTard(450, manche); }
    if (v.phase === "revele") {
      revele();
      garde.ecrire("bt-vus", (garde.lire("bt-vus") || []).filter(c => c !== v.solution.cle).concat(v.solution.cle).slice(-500));
    }
    if (v.phase === "classement") classement();
    if (v.phase === "podium") podium();
    if (!fenetre.ouverte) viser();
  }
  // La liste vient une fois l'aplat passé, pour ne pas tout calculer dans la même image.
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
  if (k === 13 && enCours || k === 10252 || k === 415 || k === 19) {
    if (v && ["salon", "podium"].includes(v.phase) && !fenetre.ouverte) return partie.commander({ type: "lancer" });
    if (enCours) partie.commander({ type: "pause" });
  }
  if ((k === 10233 || k === 417) && !fenetre.ouverte) partie.commander({ type: "suivant" });
});

$("lancer").onclick = $("rejouer").onclick = () => partie.commander({ type: "lancer" });
$("changer").onclick = () => partie.commander({ type: "salon" });
$("wifi").onclick = wifi;

// Chaque écran passe une fois sous le titre d'ouverture, à peine transparent : la puce graphique apprend à les
// dessiner maintenant, et pas au moment de la première réponse.
async function chauffer() {
  const c = document.body.classList, li = `<li>${tete(0)}<span class="nom">a</span><span class="duree">1</span><span class="gain">+1</span></li>`;
  c.add("chauffe");
  teindre(ORANGE);
  $("trouves").innerHTML = li;
  $("rangs").innerHTML = `<li class="un" style="transform:none"><span class="rang">1</span>${tete(1)}<span class="nom">a</span></li>`;
  $("marches").innerHTML = `<div class="marche p1">${tete(2)}<div class="bloc">1<span>1</span></div></div>`;
  $("buzz-qui").innerHTML = Avatars.dessin(3);
  for (const [ou, texte] of [["buzz-nom", "Abc"], ["buzz-reste", "10"], ["rv-titre", "Abcdefg"], ["rv-artiste", "Hij"], ["chiffre", "3"], ["compte-theme", "Abc"], ["reponds", "10 secondes"], ["question", "Film"], ["secondes", "20"]]) $(ou).textContent = texte;
  for (const p of ["salon", "compte", "ecoute", "revele", "buzz", "classement", "podium"]) {
    document.body.dataset.ecran = p;
    await new Promise(ok => setTimeout(ok, 90));
  }
  document.body.dataset.ecran = "ouverture";
  for (const ou of ["trouves", "rangs", "marches", "buzz-qui", "buzz-nom", "rv-titre", "rv-artiste", "chiffre", "compte-theme", "reponds"]) $(ou).innerHTML = "";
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
