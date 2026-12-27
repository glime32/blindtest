# Blind Test

Un blind test de soirée pour télé Samsung (Tizen). La télé joue la musique et affiche le jeu, chacun répond depuis son téléphone, en Wi-Fi ou en 4G, sans rien installer.

[English version](README.en.md)

![Le salon : QR code, joueurs, thèmes](docs/salon.webp)

## Comment on joue

1. Ouvre l'appli sur la télé, un QR code et un code à quatre lettres s'affichent.
2. Chacun scanne, choisit un pseudo et un personnage. Le premier arrivé est l'hôte : il règle la partie depuis son tel, ou avec la télécommande.
3. La musique part, et la télé dit quoi trouver : Film, Série, Dessin animé, Anime, Jeu vidéo, ou Artiste et titre. Le thème du morceau suivant est déjà écrit dans un coin. Quatre façons de jouer :
   - **4 choix** : plus tu réponds vite, plus tu marques (de 1000 à 300 points). Trois bonnes réponses de suite donnent ×1,5, cinq donnent ×2.
   - **Buzzer** : le premier qui buzze coupe la musique. Il a dix secondes pour parler, puis la réponse s'affiche (l'hôte peut la montrer avant) et l'hôte dit si c'était bon. Raté : 500 points de moins.
   - **Clavier** : chacun écrit sur son tel, les fautes de frappe passent, le premier a un bonus.
   - **Voix haute** : ni buzzer ni propositions, la télé donne la réponse à la fin. Marche même sans téléphone.

Chaque joueur est un personnage : il danse sur la musique, saute quand il répond, tombe quand il se trompe et grimpe au classement.

On choisit la durée d'écoute, de 30 secondes à une seule. À 1, 5 ou 10 secondes, la musique s'arrête et il reste 10 secondes pour répondre, sauf au Buzzer : 5 secondes après une seule seconde de musique, sinon la réponse tombe tout de suite et l'hôte met en pause s'il faut réfléchir.

![Une manche](docs/manche.webp)
![Un buzz](docs/buzz.webp)
![Le podium](docs/podium.webp)
![Les téléphones](docs/tels.webp)

## La musique

Plus de 3 300 morceaux en huit thèmes (rap FR, rap US, pop, variété et soirée, années 2000-2010, films et séries, animés, jeux vidéo), le top français du jour, et un thème libre : l'hôte tape un artiste, un genre ou colle un lien de playlist Deezer.

Les extraits de 30 secondes viennent des API publiques de Deezer, et d'iTunes en secours. Rien n'est enregistré, il n'y a ni compte ni clé. Le jeu mesure la force du son de chaque extrait pour ne jamais partir sur un silence, et pour choisir un passage fort quand on n'en écoute que quelques secondes.

## Comment ça marche

| Dossier | Rôle |
| --- | --- |
| `tele/` | l'écran de la télé et le son (Web Audio) |
| `index.html`, `tel.js` | la page des téléphones, servie par GitHub Pages |
| `lib/salle.js` | relie la télé et les téléphones par deux relais MQTT publics |
| `jeu/` | les règles, la comparaison des réponses, la recherche des extraits |
| `service/` | un petit serveur Node, lancé seulement si la télé interdit à la page d'aller chercher la musique elle-même |
| `morceaux/` | la liste des morceaux, une ligne chacun |

La télé tient la partie et compte les points. Elle n'envoie jamais la réponse aux téléphones avant la révélation. Au Buzzer, le premier appui reçu gagne, sans se fier à l'horloge des téléphones.

Le service ne démarre pas avec la télé et s'arrête avec l'appli.

Tout est fait pour une télé lente : chaque écran est dessiné d'avance hors du cadre puis glissé à sa place, les mouvements sont confiés à la puce graphique, la danse des personnages est écrite pendant l'annonce à partir de la force du son, et la musique suivante n'est décodée que quand rien ne bouge. Sur un seul cœur tenu à 500 MHz utiles, la manche s'affiche à 60 images par seconde, même à douze joueurs. `lib/salle.js` parle aux relais sans bibliothèque.

Les relais sont publics : quelqu'un qui devinerait le code de la salle pourrait voir les pseudos et les scores.

## Installer

```bash
python3 tools/construire.py                      # fait construit/BlindTest.wgt
aerotizen --tv ADRESSE install construit/BlindTest.wgt
aerotizen --tv ADRESSE uninstall BlindTest1.BlindTest    # pour l'enlever
```

Il faut une télé en mode développeur et un outil qui signe et installe le paquet, par exemple AeroTizen ou Tizen Studio.

Le bouton « QR Wi-Fi » montre un QR code de connexion pour les invités. Le nom et le mot de passe se tapent sur la télé et y restent, ou viennent de `~/.config/tele-soiree/wifi.json` au moment de faire le paquet.

## Essais

```bash
node essais/texte.mjs                 # comparaison des réponses
node essais/partie.mjs                # parties entières, en accéléré
python essais/navigateur.py qcm       # une vraie partie dans des navigateurs cachés (Playwright)
python essais/place.py                # des pauses partout : rien ne doit bouger à l'écran
node essais/salle.mjs                 # la liaison, par les vrais relais
essais/petit-coeur.sh                 # images affichées, sur un seul petit cœur bridé (Linux, sudo)
node essais/tele.mjs ADRESSE          # une partie sur la vraie télé
node tools/verifier-morceaux.mjs      # recherche les morceaux après un ajout dans morceaux/
node tools/verifier-extraits.mjs      # vérifie que chaque extrait répond
node tools/mesurer-debuts.mjs         # écoute chaque extrait et mesure son départ (ffmpeg)
```

Pour une autre adresse que `glime32.github.io/blindtest`, change `PAGE` dans `tele/tele.js`.

## Licence

MIT. Polices Bricolage Grotesque et Figtree (SIL OFL 1.1), QR Code Generator de Kazuhiko Arase (MIT). La musique et les pochettes appartiennent à leurs auteurs.
