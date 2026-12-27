# Blind Test

A party music quiz for Samsung TVs (Tizen). The TV plays the music and shows the game, everyone answers on their own phone, over Wi-Fi or mobile data, with nothing to install. The interface is in French.

[Version française](README.md)

![Lobby with QR code, players and themes](docs/salon.webp)

## How to play

1. Open the app on the TV: it shows a QR code and a four-letter code.
2. Everyone scans it, then picks a name and a character. The first one in is the host and sets up the game from their phone, or with the TV remote.
3. The music starts and the TV says what to find: film, series, cartoon, anime, video game, or artist and title. The theme of the next track is already written in a corner. Four ways to play:
   - **4 choix**: the faster you answer, the more you score (1000 down to 300). Three right answers in a row give ×1.5, five give ×2.
   - **Buzzer**: the first to buzz stops the music and has ten seconds to speak. Then the answer shows (the host can show it earlier) and the host says if it was right. A wrong buzz costs 500 points.
   - **Clavier**: everyone types on their phone. Typos are fine, and the first to find it gets a bonus.
   - **Voix haute**: no buzzer, no choices, the TV gives the answer at the end. Works without any phone.

Every player is a character that dances to the music, jumps when it answers, falls over when it is wrong and climbs the ranking.

You choose how long the music plays, from 30 seconds down to one. At 1, 5 or 10 seconds the music stops and everyone has 10 more seconds to answer, except in Buzzer: 5 seconds after a single second of music, otherwise the answer shows right away and the host can pause if people need to think.

![A round](docs/manche.webp)
![Phones](docs/tels.webp)

## How it works

The TV page runs the game and keeps the score. Phones open a static page on GitHub Pages and talk to the TV through two public MQTT relays (`lib/salle.js`). The answer never leaves the TV before it is revealed. In Buzzer mode the first press received wins, whatever the phone clocks say.

Tracks are 30-second previews from the public Deezer API, with iTunes as a fallback. If the TV does not let the page fetch them, a small Node service (`service/`) does it during the game. It does not start with the TV and stops with the app.

The relays are public: someone who guessed the room code could see names and scores.

## Install

```bash
python3 tools/construire.py
aerotizen --tv ADDRESS install construit/BlindTest.wgt
```

You need a TV in developer mode and a tool that signs and installs the package, such as AeroTizen or Tizen Studio.

## License

MIT. Bricolage Grotesque and Figtree fonts (SIL OFL 1.1), QR Code Generator by Kazuhiko Arase (MIT). Music and covers belong to their owners.
