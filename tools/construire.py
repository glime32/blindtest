#!/usr/bin/env python3
"""Fait construit/BlindTest.wgt, le paquet à installer sur la télé.

Le QR Wi-Fi vient de ~/.config/tele-soiree/wifi.json ({"nom": …, "mdp": …}) s'il existe, jamais du dépôt.
"""
import json, re, subprocess, zipfile
from pathlib import Path

R = Path(__file__).resolve().parent.parent
sortie = R / "construit"
sortie.mkdir(exist_ok=True)
page = (R / "tele/index.html").read_text("utf8")
page = re.sub(r'(src|href)="(?!\.\./|\$)([\w.]+\.(?:js|css))"', r'\1="tele/\2"', page).replace('="../', '="')
version = subprocess.run(["git", "-C", R, "describe", "--always", "--dirty"], capture_output=True, text=True).stdout.strip() or "sans dépôt"
page = page.replace('content="essai"', f'content="{version}"')
fichiers = ["config.xml", "icon.png", "icon_16b9.png", "service/index.js", "lib/salle.js", "lib/avatars.js",
            *(str(f.relative_to(R)) for d in ("tele", "jeu", "polices") for f in sorted((R / d).iterdir()) if f.name != "index.html")]
f = Path.home() / ".config/tele-soiree/wifi.json"
wifi = json.loads(f.read_text()) if f.exists() else None
if not wifi: page = page.replace('<script src="wifi.local.js"></script>\n', "")
for m in re.findall(r'(?:src|href)="([^"$]+)"', page): assert m in fichiers + ["wifi.local.js"], m
with zipfile.ZipFile(sortie / "BlindTest.wgt", "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("index.html", page)
    for f in fichiers: z.write(R / f, f)
    if wifi: z.writestr("wifi.local.js", "window.WIFI_LOCAL = " + json.dumps({"nom": wifi["nom"], "cle": wifi["mdp"]}) + ";\n")
print(sortie / "BlindTest.wgt", (sortie / "BlindTest.wgt").stat().st_size // 1024, "Ko, Wi-Fi", "compris" if wifi else "à régler sur la télé")
