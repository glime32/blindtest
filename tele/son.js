// La musique et les petits sons. Tout passe par Web Audio : le départ est immédiat et la pause exacte.
const Son = (() => {
  const ctx = new AudioContext({ latencyHint: "interactive" });
  const musique = ctx.createGain(), effets = ctx.createGain(), analyse = ctx.createAnalyser();
  analyse.fftSize = 256;
  analyse.smoothingTimeConstant = 0.75;
  musique.connect(analyse).connect(ctx.destination);
  effets.gain.value = 0.5;
  effets.connect(ctx.destination);
  let source = null, tampon = null, depart = 0, ou = 0, volume = 1;

  // Un extrait de 1978 sort bien moins fort qu'un titre récent : on les ramène au même niveau.
  function niveau(b) {
    const d = b.getChannelData(0);
    let s = 0, n = 0;
    for (let i = 0; i < d.length; i += 16) { s += d[i] * d[i]; n++; }
    return Math.min(2, Math.max(0.35, 0.14 / (Math.sqrt(s / n) || 0.14)));
  }
  async function preparer(octets) {
    const b = await ctx.decodeAudioData(octets);
    if (b.duration < 10) throw new Error("extrait trop court");
    b.niveau = niveau(b);
    return b;
  }
  function brancher() {
    source = ctx.createBufferSource();
    source.buffer = tampon;
    source.loop = true;
    source.connect(musique);
    source.start(0, ou % tampon.duration);
    depart = ctx.currentTime;
  }
  function jouer(b) {
    couper(0.02);
    ctx.resume();
    tampon = b;
    ou = 0;
    volume = b.niveau;
    musique.gain.cancelScheduledValues(0);
    musique.gain.setValueAtTime(volume, ctx.currentTime);
    brancher();
  }
  function pause() {
    if (!source) return;
    ou += ctx.currentTime - depart;
    source.stop();
    source = null;
  }
  function reprendre() { if (tampon && !source) { musique.gain.cancelScheduledValues(0); musique.gain.setValueAtTime(volume, ctx.currentTime); brancher(); } }
  function couper(duree = 0.6) {
    tampon = null;
    if (!source) return;
    const s = source, t = ctx.currentTime;
    source = null;
    if (duree > 0.1) {
      musique.gain.cancelScheduledValues(0);
      musique.gain.setValueAtTime(volume, t);
      musique.gain.linearRampToValueAtTime(0, t + duree);
    }
    s.stop(t + duree);
  }

  function note(f, quand = 0, duree = 0.15, { forme = "triangle", fort = 0.5, vers = f } = {}) {
    const t = ctx.currentTime + quand, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = forme;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(vers, t + duree);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(fort, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    o.connect(g).connect(effets);
    o.start(t);
    o.stop(t + duree + 0.02);
  }
  const suite = (l, pas, duree, o) => l.forEach((f, i) => note(f, i * pas, duree, o));
  const effet = {
    arrivee: () => suite([523, 784], 0.07, 0.16),
    choix: () => note(660, 0, 0.05, { fort: 0.18 }),
    compte: () => note(440, 0, 0.16, { fort: 0.6 }),
    depart: () => note(880, 0, 0.35, { fort: 0.6 }),
    repondu: () => note(990, 0, 0.09, { fort: 0.28, vers: 1320 }),
    buzz: () => { note(150, 0, 0.45, { forme: "sawtooth", fort: 0.5 }); note(153, 0, 0.45, { forme: "square", fort: 0.25 }); },
    bravo: () => suite([523, 659, 784, 1047], 0.06, 0.22, { fort: 0.4 }),
    rate: () => suite([330, 247], 0.14, 0.26, { fort: 0.45 }),
    podium: () => { suite([392, 523, 659, 784], 0.13, 0.3); note(1047, 0.52, 0.9, { fort: 0.6 }); note(784, 0.52, 0.9, { fort: 0.4 }); note(659, 0.52, 0.9, { fort: 0.4 }); },
  };
  const barres = new Uint8Array(analyse.frequencyBinCount);
  return {
    ctx, preparer, jouer, pause, reprendre, couper, effet,
    joue: () => !!source,
    spectre: () => { analyse.getByteFrequencyData(barres); return barres; },
  };
})();
