// Refait morceaux/*.txt à partir de ce que les gens connaissent (tools/plus-connus.mjs), du plus connu au moins connu par époque.
//   node tools/ranger-listes.mjs            puis   node tools/verifier-morceaux.mjs pop soiree annees2000 rapfr rapus films animes
// Les listes du 26 décembre restent dans morceaux/anciennes ; elles disent aussi de quel genre est chaque artiste.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
const R = new URL("..", import.meta.url).pathname;
const { normaliser } = createRequire(import.meta.url)("../jeu/texte.js");
const serrer = x => normaliser(x).replace(/^maitre /, "").replace(/[^a-z0-9]/g, "");
const lot = x => new Set(x.split("|").map(serrer));
const lire = f => readFileSync(R + f, "utf8");

// Une chanson entre si elle passe souvent en blind test, ou si beaucoup de monde l'a en soirée. Le rap a moins de playlists.
const connue = (c, rap) => rap ? (c.ou.blind || 0) >= 6 || c.n >= 12 : (c.ou.blind || 0) >= 11 || c.n >= 26;
const OEUVRE_CONNUE = 5;

const FRANCAIS = lot(`Indochine|Louise Attaque|Gilbert Montagné|Images|Partenaire Particulier|Céline Dion|Manau|Michel Sardou|Jean-Jacques Goldman|Claude François|Telephone|K-Maro|Stromae|Début de soirée|GIMS|Trois Cafés Gourmands|Thierry Hazard|Soprano|Joe Dassin|Mylène Farmer|Vincè la petite culotte|Les Rita Mitsouko|Amel Bent|Marc Lavoine|Sexion d'Assaut|Magic System|Desireless|Jean-Pierre Mader|Lartiste|France Gall|Zouk Machine|Johnny Hallyday|Patrick Sébastien|Jean-Luc Lahaye|Aya Nakamura|Charles Aznavour|Cookie Dingler|Kendji Girac|Larusso|IAM|Peter & Sloane|Jungeli|Mauvais djo|Kofs|Kyo|Zebda|Diam's|Clara Luciani|Daniel Balavoine|Naps|Laurent Voulzy|disiz|Renaud|Gold|Black M|Patrick Bruel|Helmut Fritz|Nino Ferrer|Soolking|Michel Delpech|Hugues Aufray|BB Brunes|La Compagnie Créole|Julie Pietri|Michel Berger|Dalida|Angèle|Yanns|Guy2bezbar|Jeanne Mas|Fréro Delavega|Tryo|Axelle Red|Véronique Sanson|Khaled|Plastic Bertrand|Alizée|Juliette Armanet|TRIANGLE DES BERMUDES|Calogero|Noir Désir|Christophe|Indila|Vegedream|Philippe Katerine|Hoshi|Jean Schultheis|Alain Souchon|Bleu Soleil|Francis Cabrel|Fatal Bazooka|Logobi GT|Bigflo & Oli|Neg'Marrons|Eddy Mitchell|Georges Brassens|L5|Zaz|KeBlack|Zeg P|Bon Entendeur|Jacques Dutronc|Tragédie|Renan Luce|Maxime Le Forestier|Discobitch|PZK|Matmatah|Niagara|Vanessa Paradis|Christophe Willem|Mano Negra|Soldat Louis|Rose Laurens|Stephan Eicher|Zazie|Gregoire|Julien Doré|Ophélie Winter|Lio|Il Etait Une Fois|Marc Lartigau|Moussier Tombola|Francky Vincent|Les Innocents|Theodora|Jain|Manu Chao|MIKA|Sheryfa Luna|Saez|Koxie|Stephanie|Roch Voisine|Jean Ferrat|2 Be 3|Thierry Pastor|Damien Sargue|Gérard Blanc|TAL|Les Forbans|Philippe Lafontaine|Daniel Guichard|Barbara|Ben L'Oncle Soul|Tribal King|Nuttea|Grégory Lemarchal|Bandolero|De Palmas|Charlotte Cardin|Patrick Juvet|Carole Fredericks|Mozart Opera Rock|Patrick Fiori|Coeur de pirate|RnBoi|Chagrin D'Amour|Isabelle Boulay|La Bande à Basile|William Sheller|David Hallyday|Boulevard des airs|R2|Tété|Mickael Miro|Michel Jonasz|Carbonne|Gaëtan Roussel|Laroche Valmont|Ridan|Elsa Lunghini|Kids United|Boris|Matt|Anaïs|marguerite|Christine and the Queens|Gilbert Bécaud|David Et Jonathan|Emmanuel Moire|Yannick Noah|Au P'Tit Bonheur|Therapie TAXI|Julio Iglesias|Claude Barzotti|Philippe Cataldo|Hubert-Félix Thiéfaine|Yves Montand|Slimane|Mecano|Claude Nougaro|Lilicub|Hervé Vilard|Slaï|Elmer Food Beat|Helena|C. Jérôme|Alain Chamfort|Raft|Joyce Jonathan|Daniel Lavoie|Camélia Jordana|Pauline Ester|Teri Moïse|Hervé Cristiani|Elli Medeiros|Marina Kaye|Catherine Lara|Georges Moustaki|Bourvil|Richard Anthony|Dany Brillant|Juliette Gréco|Frédéric François|Alain Barrière|Chimène Badi|Tino Rossi|Assia|Marie Myriam|Les Poppys|Billy Ze Kick et Les Gamins En Folie|Jena Lee|Ilona Mitrecey|Pierpoljak|Louis Chedid|Mouloudji|Ben Mazué|Guy Marchand|Pierre Perret|Stone & Charden|Julie Zenatti|Sabine Paturel|Pearl|Les Enfoirés|Jenifer|Nâdiya|Sinsemilia|Vitaa|-M-|Tina Arena|Zaho|Natasha St-Pier|Lorie|Mickey 3D|Shy'm|Corneille|Willy Denzey|Olivia Ruiz|Wallen|Yelle|Louane|Vianney|Keen' V|Colonel Reyel|Christophe Maé|Raphaël|Bénabar|Garou|Florent Pagny|Pascal Obispo|Hélène Ségara|Patricia Kaas|Lara Fabian|Faudel|Rachid Taha|Tarkan|Kassav'|Trust|Serge Gainsbourg|Jacques Brel|Edith Piaf|Françoise Hardy|Sylvie Vartan|Sheila|Nicoletta|Nicole Croisille|Etienne Daho|Alain Bashung|Richard Cocciante|Pierre Bachelet|Bernard Lavilliers|Jacques Higelin|Tonton David|Doc Gynéco|Princess Erika|Billy Crawford|Emile & Images|Priscilla|Leslie|Superbus|Pony Pony Run Run|Les Wriggles|Dionysos|Cali|Cœur de Pirate|Amir|Santa|Pierre Garnier|Pomme|Ycare`);
// Italiens, latinos et danse : on les attend en soirée, pas en pop.
const FETE = lot(`Gala|The Pointer Sisters|Village People|Boney M.|Lou Bega|Los Del Rio|Rednex|Don Omar|Luis Fonsi|Master KG|Kool & The Gang|Gloria Gaynor|Patrick Hernandez|The Weather Girls|Ricchi e Poveri|O-Zone|Haddaway|Bellini|Eiffel 65|DJ Assad|Elvis Crespo|Farruko|Chic|Kaoma|Las Ketchup|Gipsy Kings|Corona|Dr. Alban|Bob Sinclar|Michel Teló|Aventura|Indeep|King África|Lipps Inc.|Loona|Toto Cutugno|Umberto Tozzi|Al Bano & Romina Power|Ottawan|Sister Sledge|Gigi D'Agostino|Vengaboys|Technotronic|Snap!|Crazy Frog|Robert Miles|Modern Talking|Sabrina|Wes|Deorro`);
const HORS = lot(`Anaïs Delva|Debbie Davis|Karine Costa|Richard Darbois|Cerise Calixte|Dimitri Rougeul|Compilation Générique TV|Top TV 80|Jean Stout|Jacques Cardona|Klaus Badelt|Raymond Lefèvre|Lucie Dolène|Laura Mayne|José Germain|Koh Lanta|Chœurs - Peter Pan|Mimi Felixine|Musique De Film|John Williams|Le Groupe Apollo|Coralie Thuilier|Maéva Méline|Hans Zimmer|Eric Serra|Anthony Kavanagh|James Horner|Claire Guyot|Jean-Claude Donda|Elfie|Henri Salvador|Yann Tiersen|CharlElie Couture|Majestic|Chris Anderson|Hermes House Band|Harmonie de Pomarez|Ennio Morricone`);
const RAPFR = lot(`Shurik'N|47ter|Don Choa|Akhenaton|Bouga|Kalash|Heuss L'enfoiré|PLK|Orelsan|Ninho|Youssoupha|Niska|Suprême NTM`), RAPUS = lot(`Eminem|Dr. Dre|50 Cent|Jay-Z|JAY Z|Coolio|Will Smith|Eve|Ginuwine|Blackstreet|Ini Kamoze|Diddy|Drake|Macklemore|Ms. Lauryn Hill`);
const JETER = new Set(["Indochine/3 nuits par semaine", "Dalida/Laissez-moi danser", "Shakira/Waka Waka Song]", "Lucenzo/Danza Kuduro", "Geri Halliwell/It's Raining Men"].map(x => x.split("/").map(serrer).join("/")));
const NOMS = { Telephone: "Téléphone", Kofs: "13 Organisé|Kofs;Jul;SCH", "John Travolta": "John Travolta et Olivia Newton-John|John Travolta;Olivia Newton-John;Grease", disiz: "Disiz|Theodora", "Vincè la petite culotte": "La petite culotte", Gregoire: "Grégoire", "JAY Z": "Jay-Z", USHER: "Usher", GIMS: "Gims|Maître Gims", "Macklemore & Ryan Lewis": "Macklemore|Macklemore & Ryan Lewis", "Il Etait Une Fois": "Il était une fois", "Bob Marley & The Wailers": "Bob Marley|Bob Marley & The Wailers", "Les Rita Mitsouko": "Les Rita Mitsouko|Rita Mitsouko", "Joan Jett and the Blackhearts": "Joan Jett", "ROSÉ": "ROSÉ et Bruno Mars|ROSÉ;Bruno Mars", marguerite: "Marguerite", Matt: "Matt Houston", Stephanie: "Stéphanie de Monaco|Stéphanie", "-M-": "M|-M-;Matthieu Chedid", "Mozart Opera Rock": "Mozart, l'opéra rock|Mozart l'opéra rock;Florent Mothe", "Damien Sargue": "Roméo et Juliette|Damien Sargue", "Daniel Lavoie": "Notre-Dame de Paris|Garou;Daniel Lavoie;Patrick Fiori" };

const connus = JSON.parse(lire("tools/cache/connus.json"));
const anciens = f => lire(existsSync(`${R}morceaux/anciennes/${f}.txt`) ? `morceaux/anciennes/${f}.txt` : `morceaux/${f}.txt`).trim().split("\n");
const genres = {}, numeros = new Map();
for (const th of ["rapfr", "rapus", "pop", "soiree", "annees2000"]) for (const x of anciens(th)) {
  if (/^[=#]/.test(x)) continue;
  const [a, t, al = ""] = x.replace(/ @d\d+$/, "").split("|").map(y => y.trim());
  for (const n of [a, ...al.split(";")]) if (n.trim()) { const g = genres[serrer(n)] ||= {}; g[th] = (g[th] || 0) + 1; }
  const d = / @d(\d+)$/.exec(x);
  if (d) numeros.set(serrer(a) + "/" + serrer(t), Number(d[1]));
}
function genreDe(a) {
  const k = serrer(a), g = genres[k];
  if (HORS.has(k)) return "";
  if (RAPFR.has(k)) return "rapfr";
  if (RAPUS.has(k)) return "rapus";
  if (FRANCAIS.has(k)) return g && g.rapfr > (g.soiree || 0) + (g.annees2000 || 0) ? "rapfr" : "soiree";
  if (FETE.has(k)) return "soiree";
  const mieux = g && Object.entries(g).filter(([t]) => t !== "annees2000").sort((x, y) => y[1] - x[1])[0];
  return mieux ? mieux[0] : "pop";
}

// L'année : les playlists d'époque la disent mieux que Deezer, qui date les rééditions.
const ANNEES = R + "tools/cache/annees.json", annees = existsSync(ANNEES) ? JSON.parse(readFileSync(ANNEES, "utf8")) : {};
const parts = c => ({ "années 60 à 90": (c.ou.a80 || 0) / 6, "années 2000": (c.ou.a2000 || 0) / 10, "années 2010": (c.ou.a2010 || 0) / 9 });
const forte = c => { const [g, x] = Object.entries(parts(c)).sort((a, b) => b[1] - a[1])[0]; return x >= 0.7 ? g : ""; };
const version = c => c.v.find(v => !/remix|extended|\bmix\b|rework/i.test(v.titre)) || c.v[0];
const retenus = [];
const vus = new Set();
for (const c of connus) {
  const cle = serrer(c.a) + "/" + serrer(c.t), genre = genreDe(c.a);
  if (!genre || !connue(c, genre.startsWith("rap")) || vus.has(cle) || JETER.has(cle)) continue;
  vus.add(cle);
  retenus.push({ ...c, cle, genre, note: (c.ou.blind || 0) * 2 + c.n });
}
let quand = 0;
await Promise.all(retenus.filter(c => !forte(c) && !annees[c.v[0].id]).map(async c => {
  const t = Math.max(Date.now(), quand);
  quand = t + 105;
  await new Promise(r => setTimeout(r, Math.max(1, t - Date.now())));
  const d = await fetch("https://api.deezer.com/track/" + c.v[0].id).then(r => r.json()).catch(() => ({}));
  if (!d.release_date) return;
  const y = Number((d.isrc || "").slice(5, 7));
  annees[c.v[0].id] = Math.min(Number(d.release_date.slice(0, 4)) || 9999, isNaN(y) ? 9999 : y > 30 ? 1900 + y : 2000 + y);
}));
writeFileSync(ANNEES, JSON.stringify(annees));
const epoque = c => forte(c) || (y => !y ? "années 2010" : y < 2000 ? "années 60 à 90" : y < 2010 ? "années 2000" : y < 2020 ? "années 2010" : "aujourd'hui")(annees[c.v[0].id]);

const EPOQUES = ["années 60 à 90", "années 2000", "années 2010", "aujourd'hui"];
const ligne = c => {
  const [nom, al = ""] = (NOMS[c.a] || c.a).split("|");
  const vieux = numeros.get(c.cle), id = c.v.some(x => x.id === vieux) ? vieux : version(c).id;
  return `${nom} | ${c.t.replace(/(\.\.\.|…)$/, "").replace(/[…|]+/g, " ")}${al ? " | " + al : ""} @d${id}`;
};
function ecrire(th, entete, l) {
  l.sort((a, b) => b.note - a.note);
  const groupes = EPOQUES.map(e => [e, l.filter(c => c.e === e)]).filter(([, x]) => x.length);
  writeFileSync(`${R}morceaux/${th}.txt`, `= ${entete} | connus\n` + groupes.map(([e, x]) => `# ${e}\n${x.map(ligne).join("\n")}\n`).join(""));
  console.log(th.padEnd(11), l.length, groupes.map(([e, x]) => `${e} ${x.length}`).join(", "));
}
for (const c of retenus) c.e = epoque(c);
ecrire("pop", "pop | Pop | chanson", retenus.filter(c => c.genre === "pop"));
ecrire("soiree", "soiree | Variété et soirée | chanson", retenus.filter(c => c.genre === "soiree"));
ecrire("rapfr", "rapfr | Rap FR | chanson", retenus.filter(c => c.genre === "rapfr"));
ecrire("rapus", "rapus | Rap US | chanson", retenus.filter(c => c.genre === "rapus"));
ecrire("annees2000", "annees2000 | Années 2000-2010 | chanson", retenus.filter(c => !c.genre.startsWith("rap") && (c.e === "années 2000" || (c.e === "années 2010" && (c.ou.a2000 || 0) >= 4))));

// Films et animes : on garde l'œuvre entière si l'une de ses musiques passe souvent. Quelques-unes sont mal nommées sur Deezer.
const GARDER = lot(`E.T.|The Dark Knight|Karaté Kid|Camp Rock|Le Prince de Bel-Air|Brice de Nice|Squid Game|Mercredi|Moulin Rouge|Oppenheimer|Vikings|Space Jam|Edward aux mains d'argent|Le Diable s'habille en Prada|The Mandalorian|Code Lyoko|Anastasia|Hercule|Pinocchio|Le Prince d'Égypte|A Star Is Born|Violetta|Hannah Montana|L'Histoire sans fin|Le Monde de Narnia|Les Années coup de cœur|Les Experts|Dragon Ball Super|Yu-Gi-Oh!|One Punch Man|Spy x Family|Your Name|Le Voyage de Chihiro|Le Château ambulant|Princesse Mononoké|Neon Genesis Evangelion|JoJo's Bizarre Adventure|Blue Lock|Great Teacher Onizuka|Tokyo Revengers`);
const titres = connus.map(c => [serrer(c.t), (c.ou.oeuvres || 0) + (c.ou.blind || 0)]);
for (const th of ["films", "animes"]) {
  const l = anciens(th), par = new Map();
  for (const x of l) {
    if (/^[=#]/.test(x)) continue;
    const [o, , t] = x.replace(/ @d\d+$/, "").split("|").map(y => serrer(y));
    const n = Math.max(0, ...titres.filter(([x]) => x === t || (o.length > 4 && x.includes(o))).map(x => x[1]));
    par.set(o, Math.max(par.get(o) || 0, n));
  }
  const reste = l.filter(x => /^[=#]/.test(x) || (o => par.get(o) >= OEUVRE_CONNUE || GARDER.has(o))(serrer(x.split("|")[0])));
  writeFileSync(`${R}morceaux/${th}.txt`, reste.join("\n") + "\n");
  console.log(th.padEnd(11), reste.filter(x => !/^[=#]/.test(x)).length, "sur", l.filter(x => !/^[=#]/.test(x)).length);
}
