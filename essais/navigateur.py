"""Une vraie partie dans des navigateurs cachés : la page de la télé, des téléphones, les vrais relais, la vraie musique.

    python essais/navigateur.py qcm|texte|buzzer|voix|salon [DOSSIER_IMAGES] [NOMBRE_DE_TELS]
"""
import functools, http.server, os, subprocess, sys, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright

RACINE = Path(__file__).resolve().parent.parent
MODE = sys.argv[1] if len(sys.argv) > 1 else "qcm"
IMAGES = Path(sys.argv[2] if len(sys.argv) > 2 else "/tmp/blindtest"); IMAGES.mkdir(parents=True, exist_ok=True)
NOMS = ["Léa", "Tom", "Inès", "Karim", "Zoé", "Hugo", "Maëlys", "Sacha", "Nour", "Enzo", "Jade", "Maximilien-X"][:int(sys.argv[3]) if len(sys.argv) > 3 else 4]
PORT = {"qcm": 8131, "texte": 8132, "buzzer": 8133, "salon": 8134, "voix": 8135}[MODE]


class Muet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


web = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), functools.partial(Muet, directory=RACINE))
threading.Thread(target=web.serve_forever, daemon=True).start()
# SANS_SERVICE=1 : le petit service ne répond pas, la page va chercher la musique elle-même (la télé le permet, un navigateur non).
SEUL = bool(os.environ.get("SANS_SERVICE"))
# PAGE_TELS=https://glime32.github.io/blindtest/ : les téléphones ouvrent la page en ligne.
TELS = os.environ.get("PAGE_TELS") or f"http://127.0.0.1:{PORT}/index.html"
DUREE = int(os.environ.get("DUREE", 15))
THEMES = [t for t in os.environ.get("THEMES", "").split(",") if t]
service = subprocess.Popen(["sleep", "300"] if SEUL else ["node", str(RACINE / "service/index.js")], stderr=subprocess.DEVNULL, env={**os.environ, "PORT": str(PORT + 10)})
soucis = []
debut = time.time()
dire = lambda *a: print(f"{time.time() - debut:5.1f}", *a, flush=True)


def suivre(page, nom):
    page.on("pageerror", lambda e: soucis.append(f"{nom} : {e}"))
    page.on("console", lambda m: soucis.append(f"{nom} : {m.text}") if m.type == "error" and not any(x in m.text for x in ("ERR_FILE", "404", "CORS", "ERR_FAILED")) else None)


# La page des téléphones interdit eval : wait_for_function n'y marche pas.
def attends(page, js, arg=None, t=10):
    fin = time.time() + t
    while not page.evaluate(js, arg):
        if time.time() > fin: raise TimeoutError(js)
        page.wait_for_timeout(40)


def photo(page, nom):
    page.screenshot(path=str(IMAGES / f"{MODE}-{nom}.png"))


with sync_playwright() as p:
    nav = p.chromium.launch(executable_path=os.environ.get("CHROMIUM") or None, args=["--autoplay-policy=no-user-gesture-required", "--mute-audio"] + ["--disable-web-security"] * SEUL)
    tele = nav.new_page(viewport={"width": 1920, "height": 1080})
    suivre(tele, "télé")
    tele.goto(f"http://127.0.0.1:{PORT}/tele/index.html?port={PORT + 10}")
    phase = lambda x, t=40: tele.wait_for_function("x => document.body.dataset.ecran === x", arg=x, timeout=t * 1000)
    phase("salon")
    code = tele.inner_text("#code")
    tele.evaluate("prete"); dire("salle ouverte", code, "par le petit service :", tele.evaluate("enService"))
    tels = []
    for i, nom in enumerate(NOMS):
        t = nav.new_context(viewport={"width": 390, "height": 780}, device_scale_factor=2, has_touch=True, is_mobile=True).new_page()
        suivre(t, nom)
        t.goto(f"{TELS}#{code}")
        t.fill("#nom", nom)
        t.click(f".tetes button:nth-child({i % 12 + 1})")
        if i == 0: t.wait_for_timeout(200); photo(t, "tel-accueil")
        t.click("[data-a=entrer]")
        tels.append(t)
    for t, nom in zip(tels, NOMS):
        attends(t, "() => entre && !!mien()", t=15)
    dire(len(tels), "tels entrés, aller-retour par le relais :", tels[-1].evaluate("(async () => { const l = []; for (let i = 0; i < 5; i++) { const d = performance.now(); await tel.demander({ type: 'heure' }); l.push(Math.round(performance.now() - d)); } return l; })()"), "ms")
    tele.wait_for_timeout(700)
    photo(tele, "salon"); photo(tels[0], "tel-hote")
    if len(tels) > 1: photo(tels[1], "tel-attente")

    try:
        if MODE == "salon":
            h = tels[0]
            tele.evaluate("viser()")
            for _ in range(9):
                if tele.evaluate("!!document.activeElement.closest('#places li')"): break
                tele.keyboard.press("ArrowUp")
            tele.keyboard.press("ArrowRight"); tele.wait_for_timeout(200); photo(tele, "hote-vise")
            dire("télécommande :", tele.inner_text("#salon-aide")); vise = tele.evaluate("document.activeElement.dataset.id")
            tele.keyboard.press("Enter"); attends(tels[1], "id => v.hote === id", vise); dire("hôte changé :", tele.inner_text("#salon-aide"))
            tele.evaluate("partie.commander({ type: 'hote', id: v.joueurs[0].id })"); attends(h, "() => v.hote === moi.id")
            photo(h, "tel-perso-replie"); assert not h.is_visible("#q"); h.click("summary")
            h.fill("#q", "Orelsan"); h.click("[data-a=chercher]")
            h.wait_for_selector(".resultats button", timeout=15000)
            photo(h, "tel-recherche")
            dire("recherche :", h.evaluate("ui.liste.map(x => x.nom + ' / ' + x.detail)"))
            h.click(".resultats button")
            attends(h, "() => v.reglages.libres.length === 1", t=20)
            dire("thème libre :", h.evaluate("v.reglages.libres"))
            for i, x in enumerate(("Daft Punk", "Stromae", "Queen"), 2):
                h.fill("#q", x); h.click("[data-a=chercher]"); h.wait_for_selector(".resultats button", timeout=15000); h.click(".resultats button")
                attends(h, "n => v.reglages.libres.length === n", i, t=20)
            h.wait_for_timeout(400); photo(h, "tel-perso-ouvert"); dire("menu du tel resté ouvert :", h.is_visible("#q"), h.inner_text("summary"))
            combien = lambda: tele.evaluate("[...document.querySelectorAll('#themes button')].map(b => b.textContent).slice(9)")
            dire("télé, replié :", combien()); photo(tele, "perso-replie")
            tele.focus("#themes button:nth-child(10)"); tele.keyboard.press("Enter"); tele.wait_for_timeout(300); dire("déplié :", combien()); photo(tele, "perso-ouvert")
            dire("rien ne dépasse :", tele.evaluate("[...document.querySelectorAll('#salon [data-f]')].every(e => { const r = e.getBoundingClientRect(); return r.right < 1900 && r.bottom < 1070; })"))
            tele.keyboard.press("Enter"); tele.wait_for_timeout(200); dire("replié de nouveau :", combien())
            tele.focus("#wifi"); tele.keyboard.press("Enter"); tele.wait_for_timeout(300); photo(tele, "wifi-vide")
            tele.fill("#w-nom", 'Café; "Essai"'); tele.fill("#w-cle", "motdepasse,faux"); tele.click("#fenetre-boutons .principal"); tele.wait_for_timeout(300); photo(tele, "wifi")
            tele.keyboard.press("Escape"); tele.wait_for_timeout(200)
            dire("fermée :", tele.evaluate("document.getElementById('fenetre').hidden && !document.getElementById('fenetre-corps').innerHTML"))
            for t in tele.evaluate("v.reglages.themes.filter(x => !x.startsWith('libre'))"): tele.evaluate("t => partie.commander({ type: 'regler', cle: 'theme', v: t })", t)
            h.click("[data-a=lancer]"); phase("ecoute"); tele.wait_for_timeout(1500); photo(tele, "ecoute-libre")
            dire("choix du thème libre :", tele.evaluate("v.options"))
            tele.keyboard.press("Escape"); tele.wait_for_timeout(300); photo(tele, "arreter")
            tele.keyboard.press("Enter"); tele.wait_for_timeout(200)
            # la télé est relancée : même salle, les tels reviennent seuls
            tele.reload(); phase("salon")
            assert tele.inner_text("#code") == code
            tele.wait_for_function("n => v && v.joueurs.length === n", arg=len(tels), timeout=20000)
            dire("après relance, tels revenus seuls :", tele.evaluate("v.joueurs.length"))
            tele.keyboard.press("Escape"); tele.wait_for_timeout(200); tele.keyboard.press("ArrowRight"); tele.keyboard.press("Enter")
            h.wait_for_selector("text=La télé ne répond plus", timeout=16000)
            dire("salle fermée, le tel le dit")
            dire("service arrêté :", service.wait(5) is not None)
        else:
            for t in THEMES and tele.evaluate("v.reglages.themes") + THEMES: tele.evaluate("t => partie.commander({ type: 'regler', cle: 'theme', v: t })", t)
            for cle, val in (("mode", MODE), ("manches", 10), ("duree", DUREE)):
                tele.evaluate("a => partie.commander({ type: 'regler', cle: a[0], v: a[1] })", [cle, val])
            tele.wait_for_timeout(400)
            if MODE == "buzzer": photo(tels[0], "tel-hote-buzzer")
            tels[0].click("[data-a=lancer]")
            lance = time.time()
            phase("compte"); dire("premier morceau prêt en", round(time.time() - lance, 1), "s"); tele.wait_for_timeout(900); photo(tele, "compte")
            for n in range(1, 11):
                tele.wait_for_function("n => v.manche === n && v.phase === 'ecoute'", arg=n, timeout=40000)
                if n == 1:
                    tele.wait_for_timeout(1500); photo(tele, "ecoute")
                    for i in (0, 1): photo(tels[i], f"tel-ecoute-{i}")
                    if DUREE < 10 and MODE != "buzzer":
                        tele.wait_for_function("document.querySelector('.silence')", timeout=9000)
                        dire("musique finie :", not tele.evaluate("Son.joue()"), "reste", tele.inner_text("#secondes")); tele.wait_for_timeout(400); photo(tele, "silence")
                    else: dire("son joué, énergie :", tele.evaluate("Math.max(...Son.spectre())"))
                if n == 2: photo(tele, "ecoute-2")
                for t in tels: attends(t, "n => v && v.manche === n && v.phase === 'ecoute'", n)
                bon = tele.evaluate("({ i: partie.triche().bonne, t: partie.triche().piste })")
                if MODE == "qcm":
                    for i, t in enumerate(tels):
                        juste = i == 0 or (i + n) % 3
                        t.click(f".prop:nth-child({(bon['i'] if juste else (bon['i'] + 1) % 4) + 1})")
                        if n == 1 and i == 1: tele.wait_for_timeout(300); photo(tele, "ecoute-repondu"); photo(t, "tel-repondu")
                elif MODE == "voix":
                    tele.keyboard.press("ArrowRight")
                elif MODE == "texte":
                    tels[0].fill("#saisie", "nimporte quoi"); tels[0].click("[data-a=envoyer]"); tels[0].wait_for_timeout(400)
                    if n == 1: photo(tels[0], "tel-non")
                    tels[0].fill("#saisie", bon["t"].get("o") or bon["t"]["a"]); tels[0].click("[data-a=envoyer]"); tels[0].wait_for_timeout(500)
                    if n == 1: photo(tels[0], "tel-artiste"); photo(tele, "ecoute-artiste")
                    for t in tels[1:]: t.fill("#saisie", bon["t"].get("o") or bon["t"]["a"] + " " + bon["t"]["t"]); t.press("#saisie", "Enter")
                    if not bon["t"].get("o"): tels[0].click("[data-a=passer]")
                else:
                    b = tels[1 + n % (len(tels) - 1)]; h = tels[0]
                    b.dispatch_event("[data-a=buzz]", "pointerdown")
                    d = time.time(); tele.wait_for_function("v.phase === 'buzz'", timeout=5000)
                    if n == 1: dire("musique coupée après le buzz en", round((time.time() - d) * 1000), "ms :", not tele.evaluate("Son.joue()"))
                    tele.wait_for_function("v.buzz && v.buzz.id", timeout=5000)
                    h.wait_for_selector("[data-a=voir]", timeout=5000)
                    if n < 3: dire("avant la réponse, boutons pour trancher :", h.locator("[data-a=juger]").count() + tele.locator("#buzz button:not(#voir)").count())
                    if n == 1:
                        tele.wait_for_timeout(1200); photo(tele, "buzz"); photo(b, "tel-buzzeur"); photo(h, "tel-arbitre")
                        phase("revele", 12); dire("réponse donnée", round(time.time() - d, 1), "s après le buzz"); tele.wait_for_timeout(1200)
                        photo(tele, "buzz-reponse"); photo(h, "tel-trancher")
                    else:
                        tele.wait_for_timeout(900) # la télé ignore un « Suivant » qui suit le buzz de trop près
                        if n % 2: tele.keyboard.press("Enter")
                        else: h.click("[data-a=voir]")
                    phase("revele", 3); h.wait_for_selector("[data-a=juger]"); tele.wait_for_timeout(700)
                    if n == 2: dire("réponse demandée :", round(time.time() - d, 1), "s après le buzz")
                    h.click("[data-v=non]" if n in (2, 5) else "[data-v=tout]")
                    if n == 2: tele.wait_for_timeout(1500); photo(tele, "rate"); photo(b, "tel-rate"); photo(h, "tel-hote-rate"); dire("raté :", tele.evaluate("v.joueurs.map(j => j.score)"))
                    tele.wait_for_function("v.phase === 'revele' && !v.attend", timeout=5000)
                phase("revele", 20)
                if n in (1, 4): tele.wait_for_timeout(1700); photo(tele, f"revele-{n}"); photo(tels[0], f"tel-juste-{n}"); photo(tels[-1], f"tel-dernier-{n}")
                if n == 1: dire("musique à la réponse :", tele.evaluate("Son.joue()"))
                tele.keyboard.press("ArrowRight")
                if n < 4: phase("compte"); tele.wait_for_timeout(900); photo(tele, f"annonce-{n + 1}"); photo(tels[0], f"tel-annonce-{n + 1}")
                if n == 5 and MODE != "voix": phase("classement"); tele.wait_for_timeout(2300); photo(tele, "classement"); photo(tels[1], "tel-classement"); tele.keyboard.press("ArrowRight")
            phase("podium"); tele.wait_for_timeout(3000); photo(tele, "podium"); photo(tels[0], "tel-podium"); photo(tels[-1], "tel-podium-dernier")
            dire("scores :", tele.evaluate("v.joueurs.map(j => j.nom + ' ' + j.score)"))
            tele.keyboard.press("Enter"); phase("ecoute"); dire("rejouer : même salle,", tele.evaluate("v.joueurs.length"), "joueurs, scores à zéro :", tele.evaluate("v.joueurs.every(j => !j.score)"))
    except Exception as e:
        photo(tele, "echec"); photo(tels[0], "echec-tel")
        soucis.append("ARRÊT : " + str(e).split("\n")[0] + " ligne " + str(e.__traceback__.tb_lineno) + ", télé : " + str(tele.evaluate("v && v.phase + ' ' + v.manche")))
    nav.close()
service.terminate()
print("SOUCIS :" if soucis else "aucun souci", *dict.fromkeys(soucis), sep="\n  ")
sys.exit(1 if soucis else 0)
