#!/usr/bin/env python3
"""Fait construit/BlindTest.wgt, le paquet à installer sur la télé.

wifi.local.js (jamais dans git) y entre s'il existe : le nom et le mot de passe du QR Wi-Fi.
"""
import re, zipfile
from pathlib import Path

R = Path(__file__).resolve().parent.parent
sortie = R / "construit"
sortie.mkdir(exist_ok=True)
page = (R / "tele/index.html").read_text("utf8")
page = re.sub(r'(src|href)="(?!\.\./|\$)([\w.]+\.(?:js|css))"', r'\1="tele/\2"', page).replace('="../', '="')
fichiers = ["config.xml", "icon.png", "icon_16b9.png", "service/index.js", "lib/mqtt.min.js", "lib/LICENSE-mqtt.md", "lib/salle.js", "lib/avatars.js",
            *(str(f.relative_to(R)) for d in ("tele", "jeu", "polices") for f in sorted((R / d).iterdir()) if f.name != "index.html")]
if (R / "wifi.local.js").exists(): fichiers.append("wifi.local.js")
else: page = page.replace('<script src="wifi.local.js"></script>\n', "")
for m in re.findall(r'(?:src|href)="([^"$]+)"', page): assert m in fichiers, m
with zipfile.ZipFile(sortie / "BlindTest.wgt", "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("index.html", page)
    for f in fichiers: z.write(R / f, f)
print(sortie / "BlindTest.wgt", (sortie / "BlindTest.wgt").stat().st_size // 1024, "Ko, Wi-Fi", "compris" if "wifi.local.js" in fichiers else "à régler sur la télé")
