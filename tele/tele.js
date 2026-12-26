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

let navigue = false, v = null, avant = null, enService = false, fin = 0, demande = false;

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
  i.src = url;
  await Promise.race([i.decode().catch(() => {}), new Promise(ok => setTimeout(ok, 5000))]);
  return i;
}
const musique = creerMusique({
  tirer,
  async preparer(octets, pochette) {
    const [son, i] = await Promise.all([Son.preparer(octets), image(pochette)]);
    son.pochette = i;
    return son;
  },
});

/* la partie et la salle */
const partie = creerPartie({ musique, morceaux: MORCEAUX, diffuser });
function diffuser() {
  if (demande) return;
  demande = true;
  queueMicrotask(() => { demande = false; const e = partie.vue(); salle.publier(e); afficher(e); });
}
const vieux = garde.lire("bt-code");
const salle = Salle.ouvrir({
  base: BASE,
  code: vieux && Date.now() - vieux.t < 6 * 3600e3 ? vieux.code : "",
  surDemande: (id, a) => partie.demander(id, a),
  surSigne: (id, la) => partie.signe(id, la),
  surLien: ok => { document.body.classList.toggle("sans-reseau", !ok && !!v); if (ok && !v) diffuser(); },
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
  boutons($("durees"), [15, 20, 30].map(n => ({ id: n, nom: String(n) })), id => r.duree === id, id => regler("duree", id));
  const eteint = $("lancer").disabled;
  $("lancer").disabled = (!ici.length && r.mode !== "voix") || !r.themes.length;
  if (eteint && !$("lancer").disabled && !navigue && !fenetre.ouverte) viser();
  $("salon-aide").classList.toggle("erreur", !!v.erreur);
  $("salon-aide").textContent = v.erreur || (!r.themes.length ? "Choisis un thème." : AIDES[r.mode]);
}

const DIRE = { chanson: "Artiste et titre", titre: "Titre", film: "Film", serie: "Série", dessin: "Dessin animé", anime: "Anime" };
const CIBLES = { artiste: "Artiste", titre: "Titre", oeuvre: "Trouvé" };
const CONSIGNES = { buzzer: "Buzze dès que tu sais.", texte: "Écris sur ton tel.", voix: "Dis-le à voix haute." };

function manche() {
  const mode = v.reglages.mode;
  $("numero").textContent = `${v.manche} / ${v.total}`;
  $("theme").textContent = v.theme;
  $("question").textContent = DIRE[v.genre];
  $("jeu").dataset.mode = mode;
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
    li.className = (j.fini && !j.bloque ? "fait" : "") + (j.ici ? "" : " parti");
    const etat = j.bloque ? "x" : j.fini ? "o" : "";
    if (li.etat !== etat) { li.etat = etat; li.querySelector(".marque")?.remove(); if (etat) li.firstChild.insertAdjacentHTML("beforeend", etat === "o" ? COCHE : CROIX); }
    li.lastChild.innerHTML = mode === "texte" && !j.fini ? v.cibles.map(c => `<i class="${j.trouve.includes(c) ? "oui" : ""}"></i>`).join("") : "";
  });
}

function compte() {
  const c = $("chiffre");
  const montrer = (t, texte) => { c.textContent = t; c.className = texte ? "texte" : ""; c.offsetWidth; c.classList.add("bat"); };
  if (v.manche > 1) { montrer(v.manche === v.total ? "Dernière manche" : "Manche " + v.manche, true); return plusTard(1000, () => Son.effet.compte()); }
  [3, 2, 1].forEach((n, i) => plusTard(200 + i * 1100, () => { montrer(n); Son.effet.compte(); }));
  c.textContent = "";
}

function buzz() {
  const j = v.buzz.id && joueur(v.buzz.id);
  const q = $("buzz-qui");
  if (q.joueur !== v.buzz.id) { q.joueur = v.buzz.id; q.innerHTML = j ? Avatars.dessin(j.avatar) : ""; }
  $("buzz-nom").textContent = j ? j.nom : "";
  verdict($("verdict"), j);
  if (j) $("inonde").style.setProperty("--fond", Avatars.couleur(j.avatar));
}
function rebours() {
  const e = $("buzz-reste"), fin = performance.now() + v.reste;
  for (let s = Math.ceil(v.reste / 1000); s >= 0; s--) plusTard(fin - performance.now() - s * 1000, () => { e.textContent = s; if (s && s <= 3) Son.effet.compte(); });
  e.textContent = Math.ceil(v.reste / 1000);
}
// Bon, la moitié (artiste ou titre seulement) ou raté : au buzz comme après la réponse.
function verdict(boite, j) {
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
  if (!deja && !fenetre.ouverte) boite.firstElementChild.focus();
}

function revele() {
  const s = v.solution, titre = s.oeuvre || s.titre, son = partie.son();
  $("inonde").style.setProperty("--fond", "var(--v)");
  if (son && son.son) { son.son.pochette.id = "pochette"; $("pochette").replaceWith(son.son.pochette); }
  $("rv-titre").textContent = titre;
  $("rv-titre").className = titre.length > 44 ? "enorme" : titre.length > 20 ? "long" : "";
  $("rv-artiste").textContent = s.detail;
  $("rv-suite").textContent = `${v.manche} / ${v.total}`;
  $("trouves").className = "";
  $("trouves").innerHTML = "";
}
function trouves() {
  const j = v.attend && joueur(v.attend);
  $("attend").hidden = !j;
  if (j) { $("attend-qui").innerHTML = tete(j.avatar) + `<span>${esc(j.nom)}</span>`; return verdict($("attend-boutons"), j); }
  if (v.reglages.mode === "voix") return;
  const ok = v.joueurs.filter(j => j.juste).sort((a, b) => a.temps - b.temps);
  const l = $("trouves");
  l.className = ok.length > 5 ? "beaucoup" : "";
  l.innerHTML = ok.map((j, i) => `<li style="--i:${i}">${tete(j.avatar)}<span class="nom">${esc(j.nom)}</span><span class="duree">${secondes(j.temps)}</span><span class="gain">${j.fois > 1 ? `<span class="fois">×${String(j.fois).replace(".", ",")}</span>` : ""}+${nombre(j.gain)}</span></li>`).join("")
    || '<li class="personne" style="--i:0">Personne</li>';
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
  const b = $("barre"), total = v.reglages.duree * 1000;
  for (const a of b.getAnimations()) a.cancel();
  fin = performance.now() + v.reste;
  b.style.transform = `scaleX(${v.reste / total})`;
  if (!v.gele) b.animate([{ transform: `scaleX(${v.reste / total})` }, { transform: "scaleX(0)" }], { duration: v.reste, fill: "forwards" });
}

// Les barres ne changent que de longueur : leur rotation est faite par la feuille de style, sans travail pour le processeur.
const ondes = $("ondes").getContext("2d"), haut = new Float32Array(12), sens = [];
let cote = 0;
function tailler(n) {
  $("ondes").width = $("ondes").height = cote = n;
  ondes.strokeStyle = "#fff";
  ondes.lineCap = "round";
  ondes.lineWidth = n / 100;
  for (let i = 0; i < 72; i++) { sens[2 * i] = Math.cos(i / 36 * Math.PI) * n / 900; sens[2 * i + 1] = Math.sin(i / 36 * Math.PI) * n / 900; }
}
tailler(780);
let ecrit = "", presse = false, dessine = false, un = 1, images = 0, depuis = 0;
function boucle(t) {
  if (!v || v.phase !== "ecoute") { dessine = false; haut.fill(0); return; }
  // Moins de 52 images par seconde : la télé peine. Les barres changent alors une image sur deux, sur une toile
  // plus petite ; la rotation, le temps et les passages d'écran gardent leur pleine cadence, ils n'occupent pas ce fil.
  if (un === 1) {
    if (++images % 60 === 0) { if (images > 60 && t - depuis > 1150) { un = 2; tailler(390); } depuis = t; }
    requestAnimationFrame(boucle);
  } else setTimeout(() => requestAnimationFrame(boucle), 22);
  const s = Son.joue() ? Son.spectre() : null;
  ondes.clearRect(0, 0, cote, cote);
  for (let k = 0; k < 12; k++) {
    const h = s ? s[1 + ((k * 3.2) | 0)] / 255 : 0;
    haut[k] += (h - haut[k]) * Math.min(1, (h > haut[k] ? 0.5 : 0.14) * un);
  }
  const o = cote / 2;
  ondes.beginPath();
  for (let i = 0; i < 72; i++) {
    const m = i % 24, h = haut[m < 12 ? m : 23 - m], l = 292 + h * h * 105, c = sens[2 * i], d = sens[2 * i + 1];
    ondes.moveTo(o + c * 288, o + d * 288);
    ondes.lineTo(o + c * l, o + d * l);
  }
  ondes.stroke();
  const reste = v.gele ? v.reste : fin - performance.now();
  const n = String(Math.max(0, Math.ceil(reste / 1000)));
  if (n !== ecrit) $("secondes").textContent = ecrit = n;
  if (reste < 5000 !== presse) $("jeu").classList.toggle("presse", presse = !presse);
}

function confettis() {
  const toile = elem("canvas"), c = toile.getContext("2d"), alea = (a, b) => a + Math.random() * (b - a);
  toile.id = "confettis";
  toile.width = 960;
  toile.height = 540;
  $("podium").prepend(toile);
  const l = Array.from({ length: 90 }, (_, i) => [alea(0, 960), alea(-470, -20), alea(-30, 30), alea(150, 300), alea(7, 16), alea(0, 6), alea(-5, 5), Avatars.couleur(i % 12)]);
  l.sort((a, b) => a[7] < b[7] ? -1 : 1);
  const debut = performance.now();
  (function tomber() {
    const t = (performance.now() - debut) / 1000;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, 960, 540);
    if (!v || v.phase !== "podium" || t > 6.8) return toile.remove();
    for (const [x, y, vx, vy, n, a, va, couleur] of l) {
      const Y = y + vy * t;
      if (Y < -20 || Y > 560) continue;
      const r = a + va * t, k = Math.cos(r), d = Math.sin(r);
      c.setTransform(k, d, -d, k, x + vx * t, Y);
      c.fillStyle = couleur;
      c.fillRect(-n / 2, -n / 3, n, n * 0.66);
    }
    requestAnimationFrame(tomber);
  })();
}

function sons(change) {
  const p = v.phase, a = avant ? avant.phase : "";
  if (change) {
    if (p === "ecoute" && a !== "buzz") { const s = partie.son(); if (s && s.son) Son.jouer(s.son); }
    else if (p === "ecoute" || p === "revele") Son.reprendre();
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
    for (const m of minuteurs) clearTimeout(m);
    minuteurs.clear();
    document.body.dataset.ecran = v.phase;
    navigue = false;
  }
  document.body.classList.toggle("en-pause", v.pause);
  document.body.classList.toggle("arret", v.pause || v.phase !== "ecoute");
  sons(change);
  if (v.phase === "salon") salon();
  if (v.phase === "ecoute") {
    manche();
    if (change || avant.gele !== v.gele) barre();
    if (change && !dessine) { dessine = true; images = 0; requestAnimationFrame(boucle); }
  }
  if (v.phase === "buzz") { buzz(); if (change) rebours(); }
  if (change) {
    if (v.phase === "chargement") $("ouverture-texte").textContent = v.manche > 1 ? "Le prochain morceau arrive" : "On choisit les morceaux";
    if (v.phase === "compte") compte();
    if (v.phase === "revele") {
      revele();
      garde.ecrire("bt-vus", (garde.lire("bt-vus") || []).filter(c => c !== v.solution.cle).concat(v.solution.cle).slice(-500));
    }
    if (v.phase === "classement") classement();
    if (v.phase === "podium") podium();
    if (!fenetre.ouverte) viser();
  }
  if (v.phase === "revele" && (change || avant.attend !== v.attend)) trouves();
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

$("qr").innerHTML = Salle.qr(`https://${PAGE}/#${salle.code}`);
$("code").textContent = salle.code;
$("adresse").textContent = PAGE;

if (tele) {
  for (const t of ["MediaPlayPause", "MediaPlay", "MediaPause", "MediaTrackNext", "MediaFastForward"]) try { tizen.tvinputdevice.registerKey(t); } catch {}
  try { webapis.appcommon.setScreenSaver(webapis.appcommon.AppCommonScreenSaverState.SCREEN_SAVER_OFF, () => {}, () => {}); } catch {}
}
setTimeout(() => { if (!v) $("ouverture-texte").textContent = "Pas de réponse. Vérifie que la télé a internet."; }, 9000);
