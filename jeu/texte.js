const Texte = (() => {
"use strict";

const LIAISONS = new Set(["the", "le", "la", "les", "l", "un", "une", "a", "an", "de", "du", "des", "d", "et", "and", "n", "feat", "ft"]);

function nettoyer(texte) {
  return String(texte)
    .replace(/[([][^)\]]*[)\]]/g, " ")
    .replace(/\s[-–]\s.*(remaster|version|edit|mix|live|mono|stereo|bande originale|from |tiré d).*$/i, " ")
    .replace(/\s(feat|ft)\.?\s.*$/i, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normaliser(texte) {
  return String(texte)
    .toLowerCase()
    .replace(/œ/g, "oe").replace(/æ/g, "ae").replace(/ß/g, "ss").replace(/ø/g, "o")
    .replace(/\$/g, "s").replace(/€/g, "e").replace(/&|\+/g, " et ")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/['’`.]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let avant2 = null;
  let avant = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const ligne = [i];
    let mini = i;
    for (let j = 1; j <= b.length; j++) {
      const cout = a[i - 1] === b[j - 1] ? 0 : 1;
      let d = Math.min(avant[j] + 1, ligne[j - 1] + 1, avant[j - 1] + cout);
      if (avant2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, avant2[j - 2] + 1);
      ligne.push(d);
      if (d < mini) mini = d;
    }
    if (mini > max) return max + 1;
    avant2 = avant;
    avant = ligne;
  }
  return avant[b.length];
}

const tolerance = n => n <= 3 ? 0 : n <= 5 ? 1 : n <= 9 ? 2 : n <= 14 ? 3 : Math.floor(n * 0.22);
const utiles = mots => mots.filter(m => !LIAISONS.has(m));

// 2 = trouvé, 1 = presque, 0 = non. La réponse peut contenir autre chose autour (« jul tchikita »).
function comparer(saisie, attendu) {
  const s = normaliser(saisie);
  const c = normaliser(nettoyer(attendu)) || normaliser(attendu);
  if (!s || !c) return 0;
  let motsC = utiles(c.split(" "));
  let motsS = utiles(s.split(" "));
  if (!motsC.length || !motsS.length) { motsC = c.split(" "); motsS = s.split(" "); }
  const cible = motsC.join("");
  const tol = tolerance(cible.length);
  let mieux = Infinity;
  for (let taille = Math.max(1, motsC.length - 1); taille <= motsC.length + 1; taille++) {
    for (let i = 0; i + taille <= motsS.length; i++) {
      const bout = motsS.slice(i, i + taille).join("");
      mieux = Math.min(mieux, distance(bout, cible, tol + 2));
    }
  }
  mieux = Math.min(mieux, distance(motsS.join(""), cible, tol + 2));
  if (mieux <= tol) return 2;
  return cible.length > 4 && mieux <= tol + 2 ? 1 : 0;
}

function meilleur(saisie, valeurs) {
  let m = 0;
  for (const v of valeurs) m = Math.max(m, comparer(saisie, v));
  return m;
}

return { nettoyer, normaliser, comparer, meilleur };
})();
if (typeof module === "object") module.exports = Texte;
