"use strict";
const BASE = "blindtest-x7k2/";
const app = document.getElementById("app");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const garde = {
  lire(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  ecrire(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

const moi = garde.lire("bt-moi") || { id: Salle.uid(), secret: Salle.uid() + Salle.uid(), nom: "", avatar: Math.floor(Math.random() * Avatars.nombre) };
let code = (/^#([a-z]{4})$/i.exec(location.hash) || [])[1]?.toUpperCase() || "";
let tel = null, v = null, entre = false, ecran = "";
const ui = { erreur: "", attente: false, manche: 0, choix: null, retour: "", liste: null, cherche: false, q: "", ajout: "" };

const nombre = n => n.toLocaleString("fr-FR");
const tete = (n, c = "tete") => `<div class="${c}">${Avatars.dessin(n)}</div>`;
const demander = a => tel.demander({ ...a, s: moi.secret, quand: tel.heure() });
const mien = () => v && v.joueurs.find(j => j.id === moi.id);
const hote = () => v && v.hote === moi.id;

/* entrer dans la salle */
async function entrer() {
  if (!Salle.codeOk(code)) { ui.erreur = "Le code fait quatre lettres, il est sur la télé."; return accueil(); }
  if (!moi.nom) { ui.erreur = "Choisis un pseudo."; return accueil(); }
  ui.erreur = "";
  ui.attente = true;
  garde.ecrire("bt-moi", moi);
  accueil();
  if (tel) tel.quitter();
  v = null;
  tel = Salle.rejoindre({ base: BASE, code, id: moi.id, surEtat, surLien: reseau });
  await presenter();
}
async function presenter() {
  try {
    const r = await demander({ type: "entrer", secret: moi.secret, nom: moi.nom, avatar: moi.avatar });
    ui.attente = false;
    if (r.erreur) { ui.erreur = r.erreur; entre = false; return accueil(); }
    entre = true;
    moi.avatar = r.avatar;
    garde.ecrire("bt-moi", moi);
    garde.ecrire("bt-salle", { code, t: Date.now() });
    history.replaceState(null, "", "#" + code);
    rester();
    afficher();
  } catch {
    ui.attente = false;
    if (entre) return;
    ui.erreur = `Aucune télé ne répond avec le code ${code}. Vérifie les lettres, et que la télé affiche encore la salle.`;
    accueil();
  }
}
// L'écran du tel reste allumé pendant la partie.
async function rester() { try { if (entre && document.visibilityState === "visible") await navigator.wakeLock.request("screen"); } catch {} }
document.addEventListener("visibilitychange", rester);

let presente = 0;
function surEtat(e) {
  v = e;
  recu = performance.now();
  if (!entre) return;
  // La télé a été relancée : elle ne nous connaît plus, on se présente de nouveau.
  if (v && !mien() && Date.now() - presente > 4000) { presente = Date.now(); presenter(); }
  reseau(true);
  afficher();
}
function reseau(ok) {
  const r = document.getElementById("reseau");
  r.hidden = ok || !entre;
  r.textContent = "Réseau coupé, reconnexion";
}

/* écrans */
function accueil() {
  ecran = "";
  app.innerHTML = `<h1>Blind Test</h1>
    <label>Code affiché sur la télé<input type="text" id="code" class="code" maxlength="4" autocapitalize="characters" autocomplete="off" spellcheck="false" value="${esc(code)}"></label>
    <label>Ton pseudo<input type="text" id="nom" maxlength="14" autocomplete="off" spellcheck="false" enterkeyhint="go" value="${esc(moi.nom)}"></label>
    <div class="groupe"><h2>Ton personnage</h2><div class="tetes">${Array.from({ length: Avatars.nombre }, (_, i) => `<button data-a="tete" data-v="${i}" aria-pressed="${i === moi.avatar}" aria-label="Personnage ${i + 1}">${Avatars.dessin(i)}</button>`).join("")}</div></div>
    <p class="erreur" role="alert">${esc(ui.erreur)}</p>
    <div class="bas"><button class="gros" data-a="entrer" ${ui.attente ? "disabled" : ""}>${ui.attente ? "Connexion" : "Entrer"}</button></div>`;
}

const MODES = [["qcm", "4 choix"], ["buzzer", "Buzzer"], ["texte", "Clavier"], ["voix", "Voix haute"]];
const AIDES = {
  qcm: "Quatre réponses, le plus rapide marque le plus.",
  buzzer: "Tu buzzes, la musique s'arrête, tu as 10 secondes.",
  texte: "Chacun écrit, les petites fautes passent.",
  voix: "Personne ne buzze, la télé donne la réponse à la fin.",
};
const boutonsDe = (cle, l, actif) => l.map(([x, nom]) => `<button data-a="regler" data-k="${cle}" data-v="${esc(JSON.stringify(x))}" aria-pressed="${x === actif}">${esc(nom)}</button>`).join("");

function salon() {
  const j = mien(), r = v.reglages, h = hote(), chef = v.joueurs.find(x => x.id === v.hote);
  const gens = `<ul class="gens">${v.joueurs.map(x => `<li class="${x.ici ? "" : "parti"}">${tete(x.avatar)}<span>${esc(x.nom)}</span>${h && x.id !== moi.id ? `<button data-a="exclure" data-v="${x.id}" aria-label="Retirer ${esc(x.nom)}">×</button>` : ""}</li>`).join("")}</ul>`;
  if (!h) return `<div class="centre">${tete(j.avatar, "grandetete")}<h1>${esc(j.nom)}</h1><p class="aide">Tu es dans la salle ${esc(code)}.<br>${esc(chef ? chef.nom : "L'hôte")} lance la partie.</p><button class="lien" data-a="changer">Changer de pseudo ou de personnage</button></div>${gens}`;
  const pris = r.libres.filter(t => r.themes.includes(t.id)).length;
  const libres = r.libres.map(t => `<button data-a="regler" data-k="theme" data-v="${esc(JSON.stringify(t.id))}" aria-pressed="${r.themes.includes(t.id)}">${esc(t.nom)}</button>`).join("");
  return `<div class="haut">${tete(j.avatar)}<b>${esc(j.nom)}, tu es l'hôte</b><button class="lien" data-a="changer">Modifier</button></div>
    <div class="groupe"><h2>Thèmes</h2><div class="choix">${v.themes.map(t => `<button data-a="regler" data-k="theme" data-v="${esc(JSON.stringify(t.id))}" aria-pressed="${r.themes.includes(t.id)}">${esc(t.nom)}</button>`).join("")}</div></div>
    <details><summary>Thèmes perso${pris ? ` (${pris})` : ""}</summary><div class="groupe">${libres ? `<div class="choix">${libres}</div>` : ""}<div class="ligne"><input type="text" id="q" maxlength="100" placeholder="Artiste, genre, lien" autocomplete="off" enterkeyhint="search" value="${esc(ui.q)}"><button class="second" data-a="chercher">${ui.cherche ? "Recherche" : "Chercher"}</button></div>
      ${ui.ajout ? `<p class="erreur">${esc(ui.ajout)}</p>` : ""}
      ${ui.liste ? `<div class="resultats">${ui.liste.map((x, i) => `<button data-a="ajouter" data-v="${i}"><img src="${esc(x.image)}" alt="" loading="lazy"><span><b>${esc(x.nom)}</b><small>${esc(x.detail)}</small></span></button>`).join("") || '<p class="aide">Rien trouvé. Essaie un autre mot.</p>'}</div>` : ""}</div></details>
    <div class="groupe"><h2>Jeu</h2><div class="choix deux">${boutonsDe("mode", MODES, r.mode)}</div><p class="aide">${AIDES[r.mode]}</p></div>
    <div class="groupe"><h2>Nombre de morceaux</h2><div class="choix egal">${boutonsDe("manches", [10, 15, 20, 30].map(n => [n, n]), r.manches)}</div></div>
    <div class="groupe"><h2>Secondes d'écoute</h2><div class="choix egal">${boutonsDe("duree", [1, 5, 10, 15, 20, 30].map(n => [n, n]), r.duree)}</div>${v.apres ? `<p class="aide">Puis ${v.apres / 1000} secondes sans musique pour répondre.</p>` : ""}</div>
    <div class="groupe"><h2>Joueurs</h2>${gens}</div>
    <div class="bas">${v.erreur ? `<p class="erreur">${esc(v.erreur)}</p>` : ""}<button class="gros" data-a="lancer" ${r.themes.length ? "" : "disabled"}>${r.themes.length ? "Lancer la partie" : "Choisis un thème"}</button></div>`;
}

const haut = j => `<div class="haut">${tete(j.avatar)}<b>${esc(j.nom)}</b><span>${v.reglages.mode === "voix" ? "" : nombre(j.score)}</span></div>`;
const commandes = () => !hote() ? "" : `<div class="commandes"><button data-a="pause">${v.pause ? "Reprendre" : "Pause"}</button><button data-a="suivant">Suivant</button><button data-a="finir">${ui.finir ? "Sûr ?" : "Arrêter"}</button></div>`;
const ensuite = () => v.dernier || v.suite ? `<p class="ensuite">${v.dernier ? "Dernier morceau" : "Prochain : " + esc(v.suite)}</p>` : "";
const NOMS = { artiste: "Artiste", titre: "Titre", oeuvre: "Réponse" };
const DIRE = { chanson: "Artiste et titre", titre: "Titre", film: "Film", serie: "Série", dessin: "Dessin animé", anime: "Anime", jeu: "Jeu vidéo" };
// Les secondes qui restent, réglées sur la télé, mises à jour sans rien redessiner d'autre.
let recu = 0;
const restant = () => v.gele ? v.reste : Math.max(0, v.reste - (v.h - v.date) - (performance.now() - recu));
const chrono = () => { const e = app.querySelector(".chrono"); if (e && v) { const s = String(Math.ceil(restant() / 1000)); if (e.textContent !== s) e.textContent = s; } };
setInterval(chrono, 200);
const bientot = () => v.attend ? "" : `<p class="bientot">${v.dernier ? "Podium dans" : "Prochain son dans"} <b class="chrono"></b> s</p>`;
const REDIT = ["anime", "jeu"];
const OEUVRES = ["film", "serie", "dessin", "anime", "jeu"];

function ecoute() {
  const j = mien(), mode = v.reglages.mode, oeuvre = OEUVRES.includes(v.genre), debut = `${ensuite()}${haut(j)}<div class="temps"><i></i></div><div class="titre"><h2 class="theme">${esc(oeuvre ? DIRE[v.genre] : v.theme)}</h2><b class="chrono"></b></div>${oeuvre || mode === "qcm" ? "" : `<p class="dire">${DIRE[v.genre] || ""}</p>`}`;
  if (mode === "voix") return `${debut}<div class="centre"><p class="aide">Dis-le à voix haute.</p></div>${commandes()}`;
  if (mode === "qcm") {
    const pris = j.fini || ui.choix !== null;
    return `${debut}<div class="props ${pris ? "pris" : ""}">${v.options.map((o, i) => `<button class="prop" data-a="choix" data-v="${i}" aria-pressed="${ui.choix === i}" ${pris ? "disabled" : ""}><b>${"ABCD"[i]}</b><span><strong>${esc(o[0])}</strong>${o[1] ? `<small>${esc(o[1])}</small>` : ""}</span></button>`).join("")}</div>${commandes()}`;
  }
  if (mode === "texte") return `${debut}<div class="cibles">${v.cibles.map(c => `<div class="cible" data-c="${c}">${NOMS[c]}<span></span></div>`).join("")}</div>
    <div class="ligne"><input type="text" id="saisie" maxlength="80" placeholder="${DIRE[v.genre] || ""}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="send"><button class="second" data-a="envoyer">OK</button></div>
    <p class="retour" role="status"></p><button class="lien" data-a="passer">Je passe</button>${commandes()}`;
  return `${debut}<div class="centre"><button class="buzzer" data-a="buzz">Buzz</button></div>${commandes()}`;
}

const verdict = () => !hote() ? "" : `<div class="arbitre"><div class="duo"><button data-a="juger" data-v="tout">${v.cibles.length === 2 ? "Tout bon" : "Bon"}</button>${v.cibles.length === 2 ? '<button data-a="juger" data-v="moitie">La moitié</button>' : ""}<button class="non" data-a="juger" data-v="non">Raté</button></div></div>`;

function buzz() {
  const b = v.buzz.id && v.joueurs.find(x => x.id === v.buzz.id);
  if (!b) return `${haut(mien())}<div class="centre"><h1>Buzz</h1></div>`;
  return `${haut(mien())}<div class="temps"><i></i></div><div class="centre">${tete(b.avatar, "grandetete")}<h1>${b.id === moi.id ? "À toi, parle !" : esc(b.nom)}</h1><b class="chrono geant"></b></div>${hote() ? '<div class="arbitre"><button class="gros" data-a="voir">Voir la réponse</button></div>' : ""}`;
}

function revele() {
  const j = mien(), s = v.solution;
  const sol = `<p class="solution"><b>${esc(s.oeuvre || s.titre)}</b>${esc(s.detail)}</p>`;
  const rang = `${j.rang}${j.rang === 1 ? "er" : "e"} avec ${nombre(j.score)} points`;
  const suite = ensuite() + bientot();
  const parle = v.attend && v.joueurs.find(x => x.id === v.attend);
  if (parle) return `${suite}<div class="centre">${sol}${tete(parle.avatar, "grandetete")}<h1>${esc(parle.nom)}</h1></div>${verdict()}`;
  if (v.reglages.mode === "voix") return `${suite}<div class="centre">${sol}</div>${commandes()}`;
  if (j.juste) return `${suite}<div class="centre pleine"><p class="geant">+${nombre(j.gain)}</p>${j.fois > 1 ? `<p><b>${j.serie} de suite, points ×${String(j.fois).replace(".", ",")}</b></p>` : ""}${sol}<p>${rang}</p></div>${hote() ? '<div style="height:20px"></div>' + commandes() : ""}`;
  return `${suite}<div class="centre">${tete(j.avatar, "grandetete")}<p class="geant">Raté</p>${j.gain < 0 ? `<p><b>${nombre(j.gain)} points</b></p>` : ""}${sol}<p class="aide">${rang}</p></div>${commandes()}`;
}

const scores = () => `<ol class="score">${[...v.joueurs].sort((a, b) => a.rang - b.rang).map(j => `<li class="${j.id === moi.id ? "moi" : ""}"><span>${j.rang}</span>${tete(j.avatar)}<span>${esc(j.nom)}</span><span>${nombre(j.score)}</span></li>`).join("")}</ol>`;

function podium() {
  const j = mien();
  const voix = v.reglages.mode === "voix", titre = voix ? "C'est fini" : j.rang === 1 ? "Tu gagnes !" : `Tu finis ${j.rang}e`;
  return `<h1>${titre}</h1>${voix ? "" : scores()}
    <details ${voix ? "open" : ""}><summary>Les morceaux de la partie</summary><ul class="morceaux">${v.podium.morceaux.map(m => `<li><img src="${esc(m.pochette.replace("600x600", "120x120"))}" alt="" loading="lazy"><span>${esc(m.titre)}<small>${esc(m.artiste)}${m.oeuvre ? " · " + esc(m.oeuvre) : ""}</small></span></li>`).join("")}</ul></details>
    ${hote() ? '<div class="bas"><button class="gros" data-a="lancer">Rejouer</button><button class="second" data-a="salon">Changer les réglages</button></div>' : `<p class="aide">Reste là : l'hôte peut relancer une partie.</p>`}`;
}

const attente = (t, a = "") => { const j = mien(); return `<div class="centre">${tete(j ? j.avatar : moi.avatar, "grandetete")}<h1>${t}</h1><p class="aide">${a}</p></div>${v && v.phase !== "chargement" && v.phase !== "compte" ? commandes() : ""}`; };

function page() {
  if (!v || !mien()) return `<div class="centre">${tete(moi.avatar, "grandetete")}<h1>${v ? "Un instant" : "La télé ne répond plus"}</h1><p class="aide">${v ? "" : "Garde cette page ouverte, elle reprend toute seule."}</p><button class="lien" data-a="partir">Changer de salle</button></div>`;
  switch (v.phase) {
    case "salon": return salon();
    case "chargement": return attente("Ça arrive");
    case "compte": return v.manche > 1 ? attente(`Manche ${v.manche} sur ${v.total}`) : `<div class="centre"><p class="aide">Prêt ?</p><h1>${esc(v.theme)}</h1>${REDIT.includes(v.genre) ? "" : `<p class="dire">${DIRE[v.genre]}</p>`}</div>`;
    case "ecoute": return ecoute();
    case "buzz": return buzz();
    case "revele": return revele();
    case "classement": return `${ensuite()}${bientot()}<h1>Classement</h1>${scores()}${commandes()}`;
    case "podium": return podium();
  }
}

function afficher() {
  if (v && v.manche !== ui.manche) Object.assign(ui, { manche: v.manche, choix: null, retour: "" });
  if (!v || v.phase === "chargement" || v.phase === "compte") ui.choix = null;
  const q = document.getElementById("q"), s = document.getElementById("saisie");
  if (q) ui.q = q.value;
  const phase = v && mien() ? v.phase + v.manche : "attente", nouveau = phase !== ecran;
  const html = page();
  // Rien n'est redessiné si rien n'a changé : le clavier reste ouvert et le doigt garde sa cible.
  if (nouveau || app.dernier !== html) {
    const ici = document.activeElement?.id, texte = s && !nouveau ? s.value : "", haut = scrollY, ouvert = app.querySelector("details")?.open;
    app.innerHTML = app.dernier = html;
    const menu = app.querySelector("details");
    if (menu && ouvert && !nouveau) menu.open = true;
    const e = ici && document.getElementById(ici);
    if (e && !nouveau) { e.focus(); e.setSelectionRange(e.value.length, e.value.length); }
    if (texte && document.getElementById("saisie")) document.getElementById("saisie").value = texte;
    scrollTo(0, nouveau ? 0 : haut);
  }
  chrono();
  if (v && v.phase === "ecoute" && mien()) {
    const j = mien();
    for (const c of app.querySelectorAll(".cible")) { const ok = j.trouve.includes(c.dataset.c); c.classList.toggle("oui", ok); c.lastChild.textContent = ok ? "trouvé" : ""; }
    const r = app.querySelector(".retour");
    if (r) r.textContent = j.fini ? "Terminé, regarde la télé." : ui.retour;
  }
  const b = app.querySelector(".temps i");
  if (b) {
    const total = v.phase === "buzz" ? 10000 : v.duree || v.reglages.duree * 1000;
    const reste = restant();
    for (const a of b.getAnimations()) a.cancel();
    b.style.transform = `scaleX(${reste / total})`;
    if (!v.gele) b.animate([{ transform: `scaleX(${reste / total})` }, { transform: "scaleX(0)" }], { duration: reste, fill: "forwards" });
  }
  if (v && v.phase === "ecoute") {
    if (nouveau && matchMedia("(pointer: fine)").matches) document.getElementById("saisie")?.focus();
  }
  if (nouveau && v && navigator.vibrate) {
    if (v.phase === "revele" && mien()?.juste) navigator.vibrate(60);
    if (v.phase === "buzz") navigator.vibrate(120);
  }
  ecran = phase;
}

/* gestes */
async function ecrire() {
  const s = document.getElementById("saisie"), t = s.value.trim();
  if (!t) return;
  s.value = "";
  s.focus();
  const r = await demander({ type: "texte", v: t }).catch(() => null);
  ui.retour = !r ? "Pas envoyé, réessaie." : r.trouve?.length ? "Bien joué !" : r.presque ? "Presque !" : "Non, essaie encore.";
  const e = app.querySelector(".retour");
  if (e) { e.textContent = ui.retour; e.classList.remove("non"); if (!r?.trouve?.length) { e.offsetWidth; e.classList.add("non"); } }
}
async function chercher() {
  ui.q = document.getElementById("q").value.trim();
  if (!ui.q) return;
  Object.assign(ui, { cherche: true, ajout: "", liste: null });
  afficher();
  const r = await demander({ type: "chercher", q: ui.q }).catch(() => ({ erreur: "La télé n'a pas répondu." }));
  Object.assign(ui, { cherche: false, liste: r.liste || null, ajout: r.erreur || "" });
  afficher();
}
async function ajouter(x) {
  ui.ajout = "";
  const r = await demander({ type: "ajouter", genre: x.genre, id: x.id, nom: x.nom }).catch(() => ({ erreur: "La télé n'a pas répondu." }));
  if (r.erreur) ui.ajout = r.erreur; else Object.assign(ui, { liste: null, q: "" });
  const q = document.getElementById("q");
  if (q) q.value = ui.q;
  afficher();
}

const gestes = {
  entrer() { code = document.getElementById("code").value.trim().toUpperCase(); moi.nom = document.getElementById("nom").value.trim(); entrer(); },
  tete(n) { code = document.getElementById("code").value.toUpperCase(); moi.nom = document.getElementById("nom").value; moi.avatar = Number(n); accueil(); },
  changer() { entre = false; ui.erreur = ""; accueil(); },
  partir() { if (tel) tel.quitter(); tel = null; entre = false; code = ""; garde.ecrire("bt-salle", null); accueil(); },
  regler(x, k) { demander({ type: "regler", cle: k, v: JSON.parse(x) }).catch(() => {}); },
  exclure: id => demander({ type: "exclure", id }).catch(() => {}),
  choix(i) { ui.choix = Number(i); demander({ type: "choix", i: ui.choix }).catch(() => { ui.choix = null; afficher(); }); afficher(); },
  envoyer: ecrire, chercher,
  ajouter: i => ajouter(ui.liste[i]),
  voir() {
    const b = app.querySelector("[data-a=voir]");
    b.disabled = true;
    demander({ type: "suivant" }).catch(() => {});
    setTimeout(() => { b.disabled = false; }, 1000);
  },
  juger: x => demander({ type: "juger", v: x }).catch(() => {}),
  finir() { if (ui.finir) { ui.finir = false; return demander({ type: "finir" }).catch(() => {}); } ui.finir = true; afficher(); setTimeout(() => { ui.finir = false; if (entre) afficher(); }, 3000); },
};
document.addEventListener("click", e => {
  const b = e.target.closest("[data-a]");
  if (!b || b.disabled || b.dataset.a === "buzz") return;
  const { a, v: x, k } = b.dataset;
  if (gestes[a]) gestes[a](x, k); else demander({ type: a }).catch(() => {});
});
// Le buzz part dès que le doigt touche, pas quand il se lève.
document.addEventListener("pointerdown", e => {
  const b = e.target.closest("[data-a=buzz]");
  if (b && !b.disabled) demander({ type: "buzz", n: v.manche }).catch(() => {});
});
document.addEventListener("keydown", e => {
  if (e.key !== "Enter") return;
  if (e.target.id === "saisie") ecrire();
  if (e.target.id === "q") { e.target.blur(); chercher(); }
  if (e.target.id === "nom" || e.target.id === "code") gestes.entrer();
});
window.addEventListener("hashchange", () => location.reload());

const derniere = garde.lire("bt-salle");
if (moi.nom && derniere && Date.now() - derniere.t < 6 * 3600e3 && (!code || code === derniere.code)) { code = derniere.code; entrer(); } else accueil();
