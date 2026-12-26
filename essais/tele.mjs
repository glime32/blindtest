// L'essai sur la vraie télé : l'appli y est lancée avec son inspecteur, des téléphones simulés jouent par les vrais relais.
//   aerotizen --tv ADRESSE inspect BlindTest1.BlindTest --port 9222     (dans un autre terminal)
//   node essais/tele.mjs [ADRESSE] [PORT]
//   node essais/tele.mjs [ADRESSE] [PORT] budget     cherche ce qui coûte des images pendant l'écoute
// Affiche l'appli et joue du son pendant une minute environ.
import { readFileSync } from "node:fs";
const R = new URL("..", import.meta.url).pathname;
const [adresse = "", port = 9222, quoi = ""] = process.argv.slice(2);
const pause = ms => new Promise(r => setTimeout(r, ms));
let rates = 0;
const dire = (quoi, bon, plus = "") => { if (!bon) rates++; console.log(bon ? "ok  " : "RATÉ", quoi, plus); };

globalThis.document = { visibilityState: "visible", addEventListener() {}, removeEventListener() {} };
const Salle = new Function(readFileSync(R + "lib/salle.js", "utf8") + ";return Salle")();

const pages = await fetch(`http://127.0.0.1:${port}/json`).then(r => r.json());
const ws = new WebSocket(pages.find(p => p.type === "page").webSocketDebuggerUrl);
await new Promise((ok, non) => { ws.onopen = ok; ws.onerror = non; });
let n = 0;
const attentes = new Map(), erreurs = [];
ws.onmessage = m => {
  const d = JSON.parse(m.data);
  if (d.method === "Runtime.exceptionThrown") erreurs.push(d.params.exceptionDetails.exception?.description?.split("\n")[0] || d.params.exceptionDetails.text);
  if (attentes.has(d.id)) { attentes.get(d.id)(d); attentes.delete(d.id); }
};
const appel = (method, params = {}) => new Promise(ok => { attentes.set(++n, ok); ws.send(JSON.stringify({ id: n, method, params })); });
const lire = async js => { const d = await appel("Runtime.evaluate", { expression: js, awaitPromise: true, returnByValue: true }); if (d.result?.exceptionDetails) throw new Error(js + " : " + d.result.exceptionDetails.exception?.description); return d.result.result.value; };
const jusqua = async (js, s = 30) => { for (const fin = Date.now() + s * 1000; Date.now() < fin; await pause(80)) if (await lire(js)) return true; throw new Error("jamais arrivé : " + js); };
await appel("Runtime.enable");

const salonPret = "typeof v !== 'undefined' && !!v && !document.body.classList.contains('chauffe')";
await jusqua(salonPret);
if (await lire("v.phase !== 'salon'")) { console.log("Une partie est en cours sur la télé : essai refusé, rien n'a été touché."); process.exit(2); }
// Une salle neuve : un vrai tel resté dans la sienne n'y entre pas. Elle lui est rendue à la fin.
const sienne = await lire("localStorage.getItem('bt-code')");
await lire("localStorage.removeItem('bt-code')");
const rendre = () => lire(`localStorage.setItem('bt-code', ${JSON.stringify(sienne)})`);
await lire("window.ancienne = true, void location.reload()");
await pause(1500);
await jusqua("!window.ancienne && " + salonPret);
console.log("    ", await lire("navigator.userAgent"));
await lire("prete");
console.log("     musique :", await lire("enService") ? "par le petit service" : "directement, petit service pas lancé");
// La télé affiche 50 ou 60 images par seconde : on la mesure au repos, et le jeu doit suivre.
const images = () => lire("new Promise(ok => { let k = 0; const d = performance.now(); (function f() { k++; performance.now() - d < 2000 ? requestAnimationFrame(f) : ok(Math.round(k / 2)); })(); })");
const ecran = await images();
dire("écran de la télé, images par seconde au repos", ecran >= 48, ecran);
const droite = async ou => { const z = await lire("[visualViewport.scale, visualViewport.width, scrollX, scrollY].join(' ')"); dire(ou + " : la page ne rétrécit pas", z === "1 1920 0 0", z); };
const code = await lire("salle.code");
const tels = [];
for (const [i, nom] of ["Essai 1", "Essai 2", "Essai 3", "Essai 4"].entries()) {
  const t = { id: Salle.uid(), s: Salle.uid(), etat: null };
  t.lien = Salle.rejoindre({ base: "blindtest-x7k2/", code, id: t.id, surEtat: e => { t.etat = e; } });
  t.faire = a => t.lien.demander({ ...a, s: t.s, quand: t.lien.heure() });
  await t.faire({ type: "entrer", secret: t.s, nom, avatar: i });
  tels.push(t);
}
dire("quatre téléphones entrés", (await lire("v.joueurs.length")) === 4, "salle " + code);
const d = performance.now(); await tels[3].faire({ type: "heure" });
console.log("     aller-retour par le relais :", Math.round(performance.now() - d), "ms");

const arreter = async e => { console.log("ARRÊT :", e.message || e); if (sienne) await rendre().catch(() => {}); process.exit(1); };
process.on("uncaughtException", arreter);
process.on("SIGTERM", arreter);

const chef = tels[0];
// Un élément éteint à la fois : celui qui rend le plus d'images est le plus cher.
async function budget() {
  const style = css => `(() => { let e = document.getElementById("essai-css") || document.head.appendChild(Object.assign(document.createElement("style"), { id: "essai-css" })); e.textContent = ${JSON.stringify(css)}; })()`;
  const l = [
    ["tout allumé"], ["sans ondes", "#ondes { display: none }"], ["ondes sans rotation", "#ondes { animation: none }"], ["ondes sans adoucir", "#ondes canvas { transition: none !important }"],
    ["sans vinyle", ".disque { display: none }"], ["vinyle arrêté", ".disque svg { animation: none }"], ["sans barre", ".temps { display: none }"], ["sans joueurs", "#joueurs { display: none }"],
    ["sans calcul du son", "", "Son.vrai = Son.spectre, Son.spectre = () => new Uint8Array(128)", "Son.spectre = Son.vrai"],
    ["sans envoi aux tels", "", "salle.vrai = salle.publier, salle.publier = () => {}", "salle.publier = salle.vrai"],
    ["tout éteint", "#ondes, .disque, .temps, #joueurs { display: none }"],
  ];
  for (const mode of ["qcm", "texte"]) {
    const jouer = async () => { if (await lire("v.phase === 'ecoute' && v.reste > 6000")) return; if (await lire("v.phase !== 'salon'")) await lire("void partie.commander({ type: 'salon' })"); await lire(`['mode:${mode}', 'manches:10', 'duree:30'].forEach(x => { const [cle, y] = x.split(':'); partie.commander({ type: 'regler', cle, v: +y || y }); }), void partie.commander({ type: 'lancer' })`); await jusqua("v.phase === 'ecoute'", 40); await pause(2500); };
    const notes = l.map(() => []);
    for (let tour = 0; tour < 2; tour++) for (const [i, [, css = "", avant = "0", apres = "0"]] of l.entries()) {
      await jouer();
      await lire(style(css)); await lire("void (" + avant + ")"); await pause(250);
      notes[i].push(await images());
      await lire("void (" + apres + ")"); await lire(style(""));
    }
    console.log(mode); l.forEach(([nom], i) => console.log("    ", nom.padEnd(22), notes[i].join("  ")));
  }
}
if (quoi === "budget") await budget();
else for (const mode of ["qcm", "texte", "buzzer", "voix"]) {
  await chef.faire({ type: "regler", cle: "mode", v: mode });
  await chef.faire({ type: "regler", cle: "duree", v: 15 });
  await chef.faire({ type: "regler", cle: "manches", v: 10 });
  await chef.faire({ type: "lancer" });
  await jusqua("v.phase === 'ecoute'", 40);
  await pause(1500);
  const son = await lire("({ etat: Son.ctx.state, joue: Son.joue(), force: Math.max(...Son.spectre()), hz: Son.ctx.sampleRate })");
  dire(mode + " : la musique sort", son.etat === "running" && son.joue && son.force > 40, JSON.stringify(son));
  {
    const ips = await images();
    dire(mode + " : images par seconde", ips >= ecran * 0.93, ips);
  }
  const b = await lire("({ i: partie.triche().bonne, p: partie.triche().piste })");
  if (mode === "qcm") await Promise.all(tels.map((t, i) => t.faire({ type: "choix", i: i < 2 ? b.i : (b.i + 1) % 4 })));
  if (mode === "texte") for (const t of tels) await t.faire({ type: "texte", v: b.p.o || b.p.a + " " + b.p.t });
  if (mode === "buzzer") {
    await tels[2].faire({ type: "buzz" });
    await jusqua("v.phase === 'buzz' && v.buzz.id", 5);
    dire("le buzz coupe la musique", !(await lire("Son.joue()")));
    await chef.faire({ type: "juger", v: "non" });
    dire("raté : elle repart", await lire("Son.joue()"));
    await tels[1].faire({ type: "buzz" });
    const d = Date.now();
    await jusqua("v.phase === 'revele'", 14);
    dire("la réponse tombe après dix secondes", Math.abs(Date.now() - d - 10000) < 900, Date.now() - d + " ms");
    await chef.faire({ type: "juger", v: "tout" });
  }
  if (mode === "voix") await chef.faire({ type: "suivant" });
  await jusqua("v.phase === 'revele'", 20);
  const g = await lire("v.joueurs.map(j => j.gain)");
  dire(mode + " : points", mode === "qcm" ? g[0] > 300 && g[1] > 300 && !g[2] && !g[3] : mode === "texte" ? g.every(x => x > 300) : mode === "voix" ? g.every(x => !x) : g[1] === 1000 && !g[2], g.join(" "));
  await pause(700);
  for (let i = 0; i < 2; i++) { await chef.faire({ type: "pause" }); await pause(350); }
  await droite(mode + ", pause sur la réponse");
  await pause(700);
  const avant = await lire("performance.now()");
  await chef.faire({ type: "suivant" });
  await jusqua("v.phase === 'ecoute' && v.manche === 2", 20);
  console.log("     morceau suivant prêt sans attente :", Math.round(await lire("performance.now()") - avant), "ms, dont 1900 d'annonce");
  await chef.faire({ type: "finir" });
  await jusqua("v.phase === 'podium'");
  await pause(1500);
}
if (quoi !== "budget") {
  await chef.faire({ type: "regler", cle: "mode", v: "qcm" });
  await chef.faire({ type: "regler", cle: "duree", v: 1 });
  await chef.faire({ type: "lancer" });
  await jusqua("v.phase === 'ecoute'", 40);
  const top = await lire("performance.now()");
  await jusqua("!Son.joue()", 5);
  dire("une seconde de musique", Math.abs(await lire("performance.now()") - top - 1000) < 350, "puis " + await lire("$('reponds').textContent"));
  await pause(1000);
  dire("la salle attend les réponses", await lire("v.phase === 'ecoute' && $('jeu').classList.contains('silence')"));
  await chef.faire({ type: "finir" });
}
dire("aucune erreur dans la page", !erreurs.length, erreurs.join(" ; "));
if (erreurs.length || rates) console.log("     vérifie avant de quitter");
if (sienne) await rendre();
await lire("quitter()");
await pause(2500);
dire("les téléphones savent que la salle est fermée", tels.every(t => t.etat === null));
if (adresse) for (const a of ["BlindTest1.BlindTest", "BlindTest1.BlindTestService"]) {
  const r = await fetch(`http://${adresse}:8001/api/v2/applications/${a}`).then(x => x.json(), () => ({}));
  dire(a + " arrêté", r.running === false || r.code === 404, JSON.stringify(r).slice(0, 120));
}
console.log(rates ? rates + " raté(s)" : "tout passe");
process.exit(rates ? 1 : 0);
