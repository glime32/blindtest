#!/usr/bin/env python3
"""Dessine icon.png et icon_16b9.png avec les polices et les personnages du jeu (Playwright)."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

R = Path(__file__).resolve().parent.parent
HTML = """<!doctype html><meta charset=utf-8><style>
@font-face { font-family: T; src: url(polices/bricolage.woff2); font-weight: 500 800; }
* { margin: 0; box-sizing: border-box } body { background: #ff4f2e; overflow: hidden; width: 100vw; height: 100vh; position: relative }
.d { position: absolute; border-radius: 50%; background: repeating-radial-gradient(circle, #000 0 2.2%, #222 2.35% 2.5%) }
.d i { position: absolute; background: #fff; border-radius: 50%; width: 25%; height: 25%; top: 29% }
.d i::after { content: ""; position: absolute; width: 52%; height: 52%; border-radius: 50%; background: #000; left: 34%; top: 28% }
.d b { position: absolute; left: 30%; top: 57%; width: 40%; height: 20%; border-bottom: SVpx solid #fff; border-radius: 0 0 50% 50% / 0 0 100% 100% }
h1 { position: absolute; font: 800 300px/.86 T; letter-spacing: -.035em }
.a { position: absolute; bottom: -34px; display: flex; gap: 34px } .a svg { width: 170px; height: 170px }
</style><div class=d style="STYLE"><i style="left:22%"></i><i style="left:53%"></i><b></b></div>PLUS<script src=lib/avatars.js></script><script>for (const e of document.querySelectorAll('.a')) e.innerHTML = [1,2,3,7,5].map(n => Avatars.dessin(n)).join('')</script>"""
with sync_playwright() as p:
    nav = p.chromium.launch(executable_path=os.environ.get("CHROMIUM") or None)
    for nom, l, h, style, trait, plus in (
        ("icon.png", 512, 512, "left:46px;top:46px;width:420px;height:420px", 18, ""),
        ("icon_16b9.png", 1920, 1080, "left:-90px;top:70px;width:940px;height:940px", 40, "<h1 style='left:930px;top:250px'>Blind<br>Test</h1><div class=a style='left:938px'></div>"),
    ):
        f = R / "tmp-icone.html"
        f.write_text(HTML.replace("STYLE", style).replace("SV", str(trait)).replace("PLUS", plus), "utf8")
        page = nav.new_page(viewport={"width": l, "height": h})
        page.goto(f.as_uri())
        page.evaluate("document.fonts.ready")
        page.wait_for_timeout(200)
        page.screenshot(path=str(R / nom))
        f.unlink()
    nav.close()
