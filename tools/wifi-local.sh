#!/bin/sh
# À lancer toi-même : met le Wi-Fi de ce PC dans wifi.local.js, pour le bouton « QR Wi-Fi » de la télé.
# N'affiche pas le mot de passe. Le fichier est ignoré par git.
set -eu
cd "$(dirname "$0")/.."
c=$(nmcli -t -f UUID,TYPE connection show --active | sed -n 's/:802-11-wireless$//p' | head -n1)
[ -n "$c" ] || { echo "Ce PC n'est pas en Wi-Fi."; exit 1; }
umask 077
NOM=$(nmcli -g 802-11-wireless.ssid connection show "$c") \
CLE=$(nmcli -s -g 802-11-wireless-security.psk connection show "$c") \
python3 -c 'import json, os; open("wifi.local.js", "w").write("window.WIFI_LOCAL = " + json.dumps({"nom": os.environ["NOM"], "cle": os.environ["CLE"]}) + ";\n")'
python3 tools/construire.py
