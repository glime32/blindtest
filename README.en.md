# Blind Test

A party music quiz for Samsung TVs (Tizen). The TV plays the music and shows the game, everyone answers on their own phone, over Wi-Fi or mobile data, with nothing to install. The interface is in French.

[Version française](README.md)

![Lobby with QR code, players and themes](docs/salon.webp)

## How to play

1. Open the app on the TV: it shows a QR code and a four-letter code.
2. Everyone scans it, then picks a name and a character. The first one in is the host and sets up the game from their phone, or with the TV remote.
3. The music starts. Three ways to play:
   - **Four choices**: the faster you answer, the more you score (1000 down to 300). Three right answers in a row give ×1.5, five give ×2.
   - **Typing**: write the artist and the title. Typos are fine, and the first to find it gets a bonus.
   - **Buzzer**: the first to buzz stops the music and answers out loud, the host decides.

![A round](docs/manche.webp)
![Phones](docs/tels.webp)

## How it works

The TV page runs the game and keeps the score. Phones open a static page on GitHub Pages and talk to the TV through two public MQTT relays (`lib/salle.js`). The answer never leaves the TV before it is revealed, and buzz times are corrected for each phone's delay.

Tracks are 30-second previews from the public Deezer API, with iTunes as a fallback. A small Node service on the TV (`service/`) fetches them during the game. It does not start with the TV and stops with the app.

The relays are public: someone who guessed the room code could see names and scores.

## Install

```bash
python3 tools/construire.py
aerotizen --tv ADDRESS install construit/BlindTest.wgt
```

You need a TV in developer mode and a tool that signs and installs the package, such as AeroTizen or Tizen Studio.

## License

MIT. Bricolage Grotesque and Figtree fonts (SIL OFL 1.1), [MQTT.js](https://github.com/mqttjs/MQTT.js) (MIT), QR Code Generator by Kazuhiko Arase (MIT). Music and covers belong to their owners.
