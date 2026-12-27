"""Rien ne bouge : des pauses à chaque moment, à la télécommande et par le tel, puis l'appli rouverte.

    python essais/place.py [voix|qcm|buzzer]          (Playwright, variable CHROMIUM)
La télé traite la page comme un navigateur de téléphone : si quelque chose dépasse, elle rétrécit tout pour le montrer.
"""
import functools, http.server, os, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

RACINE = Path(__file__).resolve().parent.parent


class Muet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


web = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Muet, directory=RACINE))
threading.Thread(target=web.serve_forever, daemon=True).start()
# Une fausse musique : l'essai ne dépend ni du réseau ni de Deezer.
FAUX = """
Son.preparer = async () => { const b = Son.ctx.createBuffer(1, 44100 * 30, 44100); b.getChannelData(0).fill(.2); b.niveau = 1; b.profil = new Float32Array(600).fill(.2); return b; };
musique.charger = async () => { const s = await Son.preparer(); s.pochette = new Image(); return { son: s, pochette: "" }; };
partie.demander("lea111", { type: "entrer", secret: "secret1", nom: "Léa", avatar: 0 });
partie.demander("tom111", { type: "entrer", secret: "secret2", nom: "Tom", avatar: 1 });
"""
ETAT = """() => {
  const z = visualViewport, r = {};
  for (const s of ["body", "#jeu", "#revele", "#buzz", "#classement", "#podium", "#salon", ".pochette", "#rv-titre", "#scene", ".platine", "#numero"]) {
    const b = document.querySelector(s).getBoundingClientRect();
    r[s] = [b.left, b.top].map(Math.round).join();
  }
  return { vue: [z.scale.toFixed(3), Math.round(z.width), Math.round(z.height), z.offsetLeft, z.offsetTop, scrollX, scrollY, innerWidth, innerHeight].join(" "),
    defile: [...document.querySelectorAll("html, body, section")].filter(e => e.scrollLeft || e.scrollTop).map(e => e.id || e.tagName).join(), places: r };
}"""
rates = []


def controler(page, ou, places=None):
    e = page.evaluate(ETAT)
    if e["vue"] != "1.000 1920 1080 0 0 0 0 1920 1080" or e["defile"]: rates.append(f"{ou} : {e['vue']} {e['defile']}")
    if places and e["places"] != places: rates.append(f"{ou} : déplacés {[k for k in places if places[k] != e['places'][k]]}")
    return e["places"]


with sync_playwright() as p:
    nav = p.chromium.launch(executable_path=os.environ.get("CHROMIUM") or None, args=["--autoplay-policy=no-user-gesture-required", "--mute-audio"])
    page = nav.new_context(viewport={"width": 1920, "height": 1080}, is_mobile=True).new_page()
    page.on("pageerror", lambda e: rates.append(str(e)))
    page.goto(f"http://127.0.0.1:{web.server_port}/tele/index.html")
    def phase(x, s=12):
        try: page.wait_for_function("x => v && v.phase === x && document.body.dataset.ecran === x", arg=x, timeout=s * 1000)
        except Exception: sys.exit("\n".join(rates + [f"{x} jamais arrivé, télé : " + str(page.evaluate("v && [v.phase, v.manche, v.reglages.mode, v.pause, v.reste].join(' ')"))]))
    ordre = lambda **a: page.evaluate("a => partie.commander(a)", a)
    phase("salon"); page.evaluate(FAUX); page.wait_for_timeout(300); controler(page, "salon")
    rates += page.evaluate("""() => { const l = [...document.querySelectorAll("#salon [data-f]")].map(e => [e.textContent, e.getBoundingClientRect()]);
      return l.filter(([, r]) => r.right > 1880 || r.bottom > 1060).map(([t]) => "bouton hors du salon : " + t)
        .concat(l.flatMap(([t, a], i) => l.slice(i + 1).filter(([, b]) => a.right > b.left - 6 && b.right > a.left - 6 && a.bottom > b.top && b.bottom > a.top).map(([u]) => `boutons collés : ${t}, ${u}`))); }""")
    if os.environ.get("IMAGE"): page.screenshot(path=os.environ["IMAGE"].replace(".png", "-salon.png"))
    pauses = {"télécommande": lambda: page.keyboard.press("Enter"), "tel": lambda: page.evaluate("partie.demander('lea111', { type: 'pause', s: 'secret1' })")}

    def eprouver(ou):
        page.wait_for_timeout(1600)
        ref = controler(page, ou)
        for nom, f in pauses.items():
            for i in range(2):
                f(); page.wait_for_timeout(250)
                if not page.evaluate("v.pause"): rates.append(f"{ou}, {nom} : pas en pause")
                controler(page, f"{ou}, pause {nom} {i + 1}", ref)
                f(); page.wait_for_timeout(250); controler(page, f"{ou}, reprise {nom} {i + 1}", ref)
        page.keyboard.press("Escape"); page.wait_for_timeout(200); controler(page, f"{ou}, fenêtre arrêter", ref)
        page.keyboard.press("ArrowRight"); page.keyboard.press("Escape"); page.wait_for_timeout(200)
        if page.evaluate("v.pause"): ordre(type="pause")
        controler(page, f"{ou}, fenêtre fermée", ref)

    for mode in sys.argv[1:] or ("voix", "qcm", "buzzer"):
        ordre(type="regler", cle="mode", v=mode); ordre(type="regler", cle="duree", v=30); ordre(type="regler", cle="manches", v=10)
        ordre(type="lancer"); phase("ecoute"); eprouver(f"{mode} écoute")
        if mode == "buzzer":
            page.evaluate("partie.demander('tom111', { type: 'buzz', s: 'secret2' })"); page.wait_for_function("v.buzz && v.buzz.id")
            page.wait_for_timeout(600); controler(page, "buzz")
            page.keyboard.press("ArrowRight"); page.keyboard.press("Escape"); page.wait_for_timeout(200); page.keyboard.press("Enter"); page.wait_for_timeout(200)
            controler(page, "buzz après la fenêtre")
            page.wait_for_function("v.phase === 'revele'", timeout=12000); page.wait_for_timeout(600); controler(page, "réponse après buzz")
            ordre(type="juger", v="tout")
        else: ordre(type="suivant")
        phase("revele"); eprouver(f"{mode} réponse")
        if os.environ.get("IMAGE"): page.screenshot(path=os.environ["IMAGE"])
        ordre(type="suivant"); phase("ecoute"); page.wait_for_timeout(500); controler(page, f"{mode} manche suivante")
        if mode == "qcm":
            for _ in range(4):
                for id, s in (("lea111", "secret1"), ("tom111", "secret2")): page.evaluate("([id, s]) => partie.demander(id, { type: 'choix', i: partie.triche().bonne, s })", [id, s])
                phase("revele"); page.wait_for_timeout(60); ordre(type="suivant"); page.wait_for_function("['ecoute', 'classement'].includes(v.phase)", timeout=9000)
            phase("classement")
            if page.inner_text("#serie") != "Léa et Tom : 4 bonnes réponses de suite": rates.append("série : " + page.inner_text("#serie"))
            eprouver("classement")
        ordre(type="finir"); phase("podium"); page.wait_for_timeout(1500); controler(page, f"{mode} fin")
        ordre(type="salon"); phase("salon"); controler(page, f"{mode} retour au salon")
    page.reload(); phase("salon"); controler(page, "appli rouverte")
    nav.close()
print("\n".join(["RATÉ"] + rates) if rates else "tout est à sa place")
sys.exit(1 if rates else 0)
