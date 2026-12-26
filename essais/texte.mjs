import { createRequire } from "node:module";
const { comparer, meilleur } = createRequire(import.meta.url)("../jeu/texte.js");

const oui = [
  ["tchikita", "Tchikita"], ["jul tchikita", "Tchikita"], ["jul tchikita", "Jul"], ["tchiquita", "Tchikita"],
  ["billy jean", "Billie Jean"], ["mickael jackson", "Michael Jackson"], ["michel jackson", "Michael Jackson"],
  ["bohemian rapsody", "Bohemian Rhapsody - Remastered 2011"], ["les lacs du connemara", "Les lacs du Connemara"],
  ["lac du conemara", "Les lacs du Connemara"], ["stromae alors on dance", "Alors on danse"],
  ["beyonce", "Beyoncé"], ["asap rocky", "A$AP Rocky"], ["jay z", "JAY-Z"], ["jayz", "JAY-Z"],
  ["eminem", "Eminem"], ["emienem", "Eminem"], ["naruto", "Naruto"], ["atack on titan", "L'Attaque des Titans|Attack on Titan"],
  ["lattaque des titans", "L'Attaque des Titans"], ["seigneur des anneaux", "Le Seigneur des anneaux"],
  ["stay", "Stay (with Justin Bieber)"], ["guns n roses", "Guns N' Roses"], ["guns and roses", "Guns N' Roses"],
  ["bigflo et oli", "Bigflo & Oli"], ["djadja", "Djadja"], ["dna", "DNA."], ["acdc", "AC/DC"], ["ac dc", "AC/DC"],
  ["99 problemes", "99 Problems"], ["oeil du tigre", "L'œil du tigre"], ["feu", "Feu"], ["on verra nekfeu", "Nekfeu"],
];
const non = [
  ["a", "Aaliyah"], ["le", "Le temps"], ["jul", "Jok'air"], ["pnl", "NTM"], ["rap", "Rappelle-toi"], ["on", "Au DD"],
  ["love", "Crazy in Love"], ["maitre gims", "Damso"], ["one", "One Dance"], ["", "Jul"], ["???", "Jul"],
  ["one piece", "One Punch Man"], ["booba", "Bouba le petit ourson"], ["sia", "Sir"], ["bad", "Bad Romance"],
];
let rates = 0;
const juge = (s, c) => Math.max(...c.split("|").map(v => comparer(s, v)));
for (const [s, c] of oui) if (juge(s, c) !== 2) { rates++; console.log("devrait passer :", s, "/", c, "->", juge(s, c)); }
for (const [s, c] of non) if (juge(s, c) === 2) { rates++; console.log("ne devrait pas passer :", s, "/", c); }
if (meilleur("tupac", ["2Pac", "Tupac"]) !== 2) { rates++; console.log("alias"); }
console.log(rates ? `${rates} raté(s)` : `texte : ${oui.length + non.length + 1} cas, tout passe`);
process.exit(rates ? 1 : 0);
