// Où faire partir un extrait : jamais sur un silence, et sur un passage fort quand on n'en joue que quelques secondes.
const Debut = (() => {
"use strict";
const PAS = 0.05; // secondes

// La force du son, tous les vingtièmes de seconde.
function profil(canal, hz) {
  const n = Math.floor(hz * PAS), l = new Float32Array(Math.floor(canal.length / n));
  for (let k = 0; k < l.length; k++) {
    let s = 0, c = 0;
    for (let i = k * n; i < (k + 1) * n; i += 16) { s += canal[i] * canal[i]; c++; }
    l[k] = Math.sqrt(s / c);
  }
  return l;
}
const force = l => Math.sqrt(l.reduce((s, x) => s + x * x, 0) / l.length);

function choisir(l, secondes) {
  const total = force(l);
  if (!total) return 0;
  const cumul = [0];
  for (const x of l) cumul.push(cumul[cumul.length - 1] + Math.min(x / total, 1.6));
  const moyenne = (a, b) => { a = Math.max(0, a); b = Math.min(l.length, b); return b > a ? (cumul[b] - cumul[a]) / (b - a) : 0; };
  if (secondes >= 15) {
    for (let i = 0; i < 8 / PAS; i++) if (moyenne(i, i + 1) >= 0.35 && moyenne(i, i + 4) >= 0.45) return i * PAS;
    return 0;
  }
  // Le meilleur départ : une attaque nette, puis un son plein pendant toute l'écoute et dans les secondes d'après.
  const n = Math.round(secondes / PAS), large = Math.max(n, Math.round(4 / PAS));
  let mieux = 0, note = -1;
  for (let i = 0; i + large <= l.length; i++) {
    const depart = moyenne(i, i + 3);
    if (depart < 0.7) continue;
    const attaque = Math.max(0, depart - moyenne(i - 4, i));
    const x = moyenne(i, i + n) + moyenne(i, i + large) + 0.6 * attaque;
    if (x > note) { note = x; mieux = i; }
  }
  return mieux * PAS;
}

return { profil, force, choisir, PAS };
})();
if (typeof module === "object") module.exports = Debut;
