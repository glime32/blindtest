"""Ce que l'écran de la télé montre vraiment : images affichées, pire trou, travail du processeur, mémoire.

    python essais/fluidite.py [DOSSIER_DU_JEU]        # les quatre jeux ; JOUEURS=12 par défaut

À lancer par essais/petit-coeur.sh, qui tient le navigateur sur un seul cœur très lent.
Sans vraie carte graphique la mesure ne vaut rien pour la télé : DRAPEAUX="--use-angle=gl-egl --enable-gpu --ignore-gpu-blocklist --enable-gpu-rasterization"
"""
import functools, http.server, json, os, sys, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright

R = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent)
COEUR, GROUPE = os.environ.get("COEUR"), os.environ.get("GROUPE")


class Muet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


web = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Muet, directory=R))
threading.Thread(target=web.serve_forever, daemon=True).start()
frequences = []
NOMBRE = int(os.environ.get("JOUEURS", 12))


def ecouter():
    f = open(f"/sys/devices/system/cpu/cpu{COEUR}/cpufreq/scaling_cur_freq")
    while True:
        f.seek(0)
        frequences.append(int(f.read()) / 1000)
        time.sleep(0.1)


def consomme():
    return int(open("/sys/fs/cgroup" + open(GROUPE).read().strip() + "/cpu.stat").readline().split()[1]) / 1e6 if GROUPE else 0


if COEUR: threading.Thread(target=ecouter, daemon=True).start()
JOUEUR = "'joueur' + String.fromCharCode(97 + i)"
with sync_playwright() as p:
    nav = p.chromium.launch(executable_path=os.environ.get("CHROMIUM") or None,
                            args=["--autoplay-policy=no-user-gesture-required", "--mute-audio", "--disable-web-security"] + os.environ.get("DRAPEAUX", "").split())
    page = nav.new_page(viewport={"width": 1920, "height": 1080})
    page.on("pageerror", lambda e: print("ERREUR", e))
    cdp = page.context.new_cdp_session(page)
    cdp.send("Performance.enable")
    phase = lambda x, t=60: page.wait_for_function("x => document.body.dataset.ecran === x", arg=x, timeout=t * 1000, polling=50)
    faire = lambda a: page.evaluate("a => { partie.commander(a); }", a)

    # « quand » : le trou n'est cherché que là où quelque chose bouge en continu, de ce début à cette fin (ms).
    def mesurer(nom, ms, action=None, quand=None):
        nav.start_tracing(page=page, categories=["viz", "blink.user_timing"])
        page.evaluate("performance.mark('top')")
        c, t, n = consomme(), time.time(), len(frequences)
        if action: page.evaluate(action)
        page.wait_for_timeout(ms)
        c, t, hz = consomme() - c, time.time() - t, frequences[n:]
        e = json.loads(nav.stop_tracing())["traceEvents"]
        top = next(x["ts"] for x in e if x["name"] == "top")
        a, b = quand or (0, ms)
        l = sorted(x["ts"] for x in e if x["name"] == "Display::DrawAndSwap" and top + a * 1000 <= x["ts"] <= top + b * 1000)
        trous = sorted(y - x for x, y in zip(l, l[1:])) or [0]
        ou = max(zip(l, l[1:]), key=lambda x: x[1] - x[0], default=(top, top))[0] - top
        m = sum(hz) / len(hz) if hz else 0
        print(f"{nom:24} {len(trous) / max(1e-6, (l[-1] - l[0]) / 1e6) if len(l) > 1 else 0:5.1f} images/s   pire trou {trous[-1] / 1000:4.0f} ms (à {ou / 1000:4.0f})   trous de plus de 40 ms : {sum(x > 40000 for x in trous):2}"
              + (f"   {c / t * m:4.0f} MHz utiles" if m else ""), flush=True)

    d = time.time()
    page.goto(f"http://127.0.0.1:{web.server_port}/tele/index.html")
    phase("salon")
    print(f"salon affiché en {time.time() - d:.1f} s")
    page.evaluate("(() => { window.durees = []; const f = Son.preparer; Son.preparer = async o => { const d = performance.now(); const b = await f(o); durees.push(Math.round(performance.now() - d)); return b; }; })()")
    page.evaluate("n => { window.NOMBRE = n; }", NOMBRE)
    if os.environ.get("SANS_JOURNAL"): page.evaluate("chronometrer = noter = ranger = () => {}")
    for i in range(NOMBRE): page.evaluate(f"i => {{ partie.demander({JOUEUR}, {{ type: 'entrer', secret: 'secret0', nom: 'Joueur ' + i, avatar: i }}); }}", i)
    page.wait_for_timeout(1500)
    d = time.time()
    faire({"type": "lancer"}); phase("compte")
    print(f"premier morceau prêt en {time.time() - d:.1f} s")
    page.wait_for_timeout(2900)
    mesurer("début de la musique", 2200, quand=(900, 2200))
    mesurer("manche", 2500)
    mesurer("tous sauf un répondent", 1500, f"(() => {{ const b = partie.triche().bonne; for (let i = 0; i < NOMBRE - 1; i++) setTimeout(() => partie.demander({JOUEUR}, {{ type: 'choix', s: 'secret0', i: i % 3 ? b : (b + 1) % 4 }}), i * 110); }})()")
    mesurer("réponse", 2300, f"partie.demander('joueur{chr(96 + NOMBRE)}', {{ type: 'choix', s: 'secret0', i: 0 }})", (0, 2000))
    mesurer("morceau suivant", 2600, "partie.commander({ type: 'suivant' })", (0, 500))
    for m in range(2, 6):
        page.wait_for_function("m => v.phase === 'ecoute' && v.manche === m", arg=m, timeout=60000, polling=50)
        page.wait_for_timeout(1600 if m == 3 else 100)
        if m == 3: mesurer("réponse, 2e fois", 1700, "partie.commander({ type: 'suivant' })", (0, 1100))
        elif m == 5: page.evaluate(f"(() => {{ for (let i = 0; i < NOMBRE; i++) partie.demander({JOUEUR}, {{ type: 'choix', s: 'secret0', i: i % 3 ? partie.triche().bonne : (partie.triche().bonne + 1) % 4 }}); partie.commander({{ type: 'suivant' }}); }})()")
        else: faire({"type": "suivant"})
        phase("revele")
        # du panneau de la manche à l'écoute : le panneau dure 1,9 s
        if m == 4: mesurer("panneau vers la manche", 2800, "partie.commander({ type: 'suivant' })", (1850, 2600))
        elif m < 5: faire({"type": "suivant"})
    mesurer("classement", 3200, "partie.commander({ type: 'suivant' })", (600, 2900))
    mesurer("podium et confettis", 4500, "partie.commander({ type: 'finir' })", (150, 4200))
    faire({"type": "salon"}); faire({"type": "regler", "cle": "mode", "v": "buzzer"}); faire({"type": "lancer"}); phase("ecoute"); page.wait_for_timeout(1800)
    mesurer("buzz", 1500, "partie.demander('joueurc', { type: 'buzz', s: 'secret0' })", (0, 700))
    for mode, action in (("texte", "partie.demander('joueurc', { type: 'texte', s: 'secret0', v: partie.triche().piste.a })"), ("voix", "0")):
        faire({"type": "salon"}); faire({"type": "regler", "cle": "mode", "v": mode}); faire({"type": "lancer"}); phase("ecoute"); page.wait_for_timeout(2800)
        mesurer("manche, " + mode, 2500, f"void ({action})")
        mesurer("réponse, " + mode, 2200, "partie.commander({ type: 'suivant' })", (0, 1900))
    mesurer("fin de Voix haute", 3500, "partie.commander({ type: 'finir' })", (150, 3300))
    m = {x["name"]: x["value"] for x in cdp.send("Performance.getMetrics")["metrics"]}
    print(f"mémoire JavaScript {m['JSHeapUsedSize'] / 1e6:.1f} Mo, {int(m['Nodes'])} éléments ; extraits décodés en {page.evaluate('durees.join(chr)'.replace('chr', repr(', ')))} ms")
    nav.close()
