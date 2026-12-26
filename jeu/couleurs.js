// Les couleurs d'une pochette, tirées d'une image minuscule : un fond, une encre lisible dessus, un accent.
const Couleurs = (() => {
"use strict";
const lin = x => (x /= 255) <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
const srgb = x => Math.round(255 * Math.min(1, Math.max(0, x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)));
function versLab(r, g, b) {
  r = lin(r); g = lin(g); b = lin(b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function lineaire([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
// Une couleur trop vive pour l'écran perd de la vivacité, jamais sa teinte.
function versRvb([L, a, b]) {
  for (let k = 1; ; k -= 0.05) {
    const c = lineaire([L, a * k, b * k]);
    if (k <= 0 || c.every(x => x >= -0.002 && x <= 1.002)) return c.map(srgb);
  }
}
const clarte = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
function contraste(a, b) { const [x, y] = [clarte(a), clarte(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); }
const NOIR = [0, 0, 0], BLANC = [255, 255, 255];
const ecrire = c => "#" + c.map(x => x.toString(16).padStart(2, "0")).join("");

function choisir(px) {
  const T = 24, bacs = Array.from({ length: T }, () => ({ poids: 0, n: 0, lab: [0, 0, 0] }));
  let n = 0;
  for (let i = 0; i < px.length; i += 4) {
    const lab = versLab(px[i], px[i + 1], px[i + 2]), c = Math.hypot(lab[1], lab[2]);
    n++;
    if (c < 0.05 || lab[0] < 0.2) continue;
    const b = bacs[Math.floor((Math.atan2(lab[2], lab[1]) / Math.PI / 2 + 1) * T) % T], peau = lab[2] > 0 && lab[1] > 0 && c < 0.13 && lab[2] < lab[1] * 4, p = (0.2 + c * 5) * (peau ? 0.45 : 1);
    b.n++;
    b.poids += p;
    for (let k = 0; k < 3; k++) b.lab[k] += lab[k] * p;
  }
  const autour = i => [bacs[(i + T - 1) % T], bacs[i], bacs[(i + 1) % T]];
  const total = i => autour(i).reduce((s, b) => s + b.poids, 0) + bacs[i].poids;
  const part = i => autour(i).reduce((s, b) => s + b.n, 0) / n;
  const teinte = i => { const l = autour(i), p = l.reduce((s, b) => s + b.poids, 0); return [0, 1, 2].map(k => l.reduce((s, b) => s + b.lab[k], 0) / p); };
  const ordre = bacs.map((_, i) => i).filter(i => bacs[i].n).sort((a, b) => total(b) - total(a));
  const un = ordre[0];

  let fond;
  const vive = un === undefined ? 0 : Math.hypot(...teinte(un).slice(1));
  if (un === undefined || part(un) < (vive > 0.1 ? 0.012 : 0.05)) fond = [0.92, 0, 0.004]; // pochette en noir et blanc
  else {
    fond = teinte(un);
    const c = Math.hypot(fond[1], fond[2]), vif = Math.min(0.2, Math.max(0.125, c * 1.3)) / c;
    fond = [fond[0] < 0.46 ? Math.max(0.34, fond[0]) : Math.min(0.88, Math.max(fond[1] > 0 && fond[2] > fond[1] ? 0.72 : 0.64, fond[0])), fond[1] * vif, fond[2] * vif];
  }
  const sombre = fond[0] < 0.5, encre = sombre ? BLANC : NOIR;
  let rvb = versRvb(fond);
  while (contraste(rvb, encre) < 5) { fond[0] += sombre ? -0.02 : 0.02; rvb = versRvb(fond); }

  // L'accent : une autre teinte de la pochette, poussée jusqu'à se détacher du fond.
  const deux = ordre.find(i => { const e = Math.abs(i - un); return Math.min(e, T - e) > 3 && part(i) > 0.03; });
  let accent = encre;
  if (deux !== undefined) {
    const a = teinte(deux);
    for (let k = 0; k < 40; k++) {
      const c = versRvb(a);
      if (contraste(c, rvb) >= 4.5) { accent = c; break; }
      a[0] += sombre ? 0.02 : -0.02;
      if (a[0] < 0.1 || a[0] > 0.97) break;
    }
  }
  return { fond: ecrire(rvb), encre: ecrire(encre), accent: ecrire(accent), contraste: contraste(rvb, encre) };
}
return { choisir };
})();
if (typeof module === "object") module.exports = Couleurs;
