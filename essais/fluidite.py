"""Ce que l'écran de la télé coûte, avec un processeur bridé et douze joueurs.

    python essais/fluidite.py [DOSSIER_DU_JEU] [BRIDE]        # BRIDE : fois plus lent (8 par défaut)

Avec une vraie carte graphique : DRAPEAUX="--use-angle=gl-egl --enable-gpu --ignore-gpu-blocklist".
Sans elle, le navigateur recopie chaque image à la main et la mesure ne vaut rien pour la télé.
"""
import functools, http.server, os, subprocess, sys, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright

R = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent)
BRIDE = float(sys.argv[2]) if len(sys.argv) > 2 else 8
PORT = 8170 + os.getpid() % 20


class Muet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


web = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), functools.partial(Muet, directory=R))
threading.Thread(target=web.serve_forever, daemon=True).start()
service = subprocess.Popen(["node", str(R / "service/index.js")], env={**os.environ, "PORT": str(PORT + 30)}, stderr=subprocess.DEVNULL)
IMAGES = "ms => new Promise(ok => { const l = []; let d = performance.now(); const fin = d + ms; (function f(t) { const n = performance.now(); l.push(n - d); d = n; n < fin ? requestAnimationFrame(f) : ok(l.slice(2).sort((a, b) => a - b)); })(); })"
with sync_playwright() as p:
    nav = p.chromium.launch(executable_path=os.environ.get("CHROMIUM") or None, args=["--autoplay-policy=no-user-gesture-required", "--mute-audio", "--enable-precise-memory-info", "--js-flags=--expose-gc"] + (os.environ.get("DRAPEAUX") or "").split())
    page = nav.new_page(viewport={"width": 1920, "height": 1080})
    cdp = page.context.new_cdp_session(page)
    cdp.send("Performance.enable")
    cdp.send("Emulation.setCPUThrottlingRate", {"rate": BRIDE})
    lire = lambda: {m["name"]: m["value"] for m in cdp.send("Performance.getMetrics")["metrics"]}
    phase = lambda x, t=60: page.wait_for_function("x => document.body.dataset.ecran === x", arg=x, timeout=t * 1000)

    def mesurer(nom, ms):
        a = lire()
        l = page.evaluate(IMAGES, ms)
        b = lire()
        d = lambda k: (b[k] - a[k]) * 1000 / BRIDE / max(1, len(l))
        print(f"{nom:22} {len(l) / ms * 1000:5.1f} i/s   la plus longue {l[-1]:5.0f} ms   par image, sans bride : fil {d('TaskDuration'):.2f} ms, script {d('ScriptDuration'):.2f}, style et mise en page {d('RecalcStyleDuration') + d('LayoutDuration'):.2f}", flush=True)

    def memoire(nom):
        page.evaluate("window.gc && gc()")
        m = lire()
        son = page.evaluate("(() => { let o = 0; const vu = new Set(); for (const m of partie.triche().tous || []) if (m && m.son && !vu.has(m.son)) { vu.add(m.son); o += m.son.length * m.son.numberOfChannels * 4; } return o; })()")
        print(f"{nom:22} JavaScript {m['JSHeapUsedSize'] / 1e6:.1f} Mo, {int(m['Nodes'])} éléments, son décodé {son / 1e6:.0f} Mo", flush=True)

    page.goto(f"http://127.0.0.1:{PORT}/tele/index.html?port={PORT + 30}")
    print(f"{'carte graphique':22}", page.evaluate("(() => { const g = document.createElement('canvas').getContext('webgl'); const e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'aucune'; })()"))
    print(f"{'ouverture':22} scripts lus et lancés : {lire()['ScriptDuration'] * 1000 / BRIDE:.0f} ms sans bride")
    phase("salon")
    for i in range(12):
        page.evaluate("i => partie.demander('joueur' + String.fromCharCode(97 + i), { type: 'entrer', secret: 'secret0', nom: 'Joueur ' + i, avatar: i })", i)
    page.wait_for_timeout(800)
    memoire("salon, 12 joueurs"); mesurer("salon", 1500)
    page.evaluate("partie.commander({ type: 'lancer' })")
    for m in range(1, 6):
        page.wait_for_function("m => v.phase === 'ecoute' && v.manche === m", arg=m, timeout=60000)
        if m == 1: page.wait_for_timeout(300); mesurer("manche, au début", 2000); page.wait_for_timeout(600); mesurer("manche, ensuite", 2500); print(f"{'':22} ondes :", page.evaluate("typeof un === 'undefined' ? '' : un === 1 ? 'pleine cadence' : 'allégées'"))
        page.evaluate("(() => { const b = partie.triche().bonne; for (let i = 0; i < 11; i++) partie.demander('joueur' + String.fromCharCode(97 + i), { type: 'choix', s: 'secret0', i: b }); })()")
        if m == 1:
            page.evaluate("partie.demander('joueurl', { type: 'choix', s: 'secret0', i: 0 })"); mesurer("passage à la réponse", 1500)
        else: page.evaluate("partie.demander('joueurl', { type: 'choix', s: 'secret0', i: 0 })")
        phase("revele"); page.evaluate("partie.commander({ type: 'suivant' })")
    phase("classement"); mesurer("classement", 2200); memoire("après 5 manches")
    page.evaluate("partie.commander({ type: 'finir' })"); phase("podium"); mesurer("podium et confettis", 4000)
    nav.close()
service.terminate()
