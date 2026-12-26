"use strict";
// Va chercher la musique pour la page de la télé, que les règles des navigateurs empêchent de le faire elle-même.
// Ne vit que pendant le jeu : arrêté par la page quand elle se ferme, ou seul après 20 s sans nouvelles.
const http = require("http");
const https = require("https");

const PORT = process.env.PORT || 8130;
const PERMIS = /^(api\.deezer\.com|itunes\.apple\.com|audio-ssl\.itunes\.apple\.com|[a-z0-9-]+\.dzcdn\.net|[a-z0-9-]+\.mzstatic\.com)$/;
const MAX = 4e6;
const SILENCE = 20000;

const prises = new Set();
let serveur = null, garde = null, vu = 0;

function tirer(url, rep, sauts) {
  let u;
  try { u = new URL(url); } catch (e) { return refuser(rep, 400); }
  if (u.protocol !== "https:" || !PERMIS.test(u.hostname)) return refuser(rep, 403);
  const req = https.get(u, { timeout: 8000, headers: { "User-Agent": "Mozilla/5.0" } }, r => {
    if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location && sauts > 0) {
      r.resume();
      return tirer(new URL(r.headers.location, u).href, rep, sauts - 1);
    }
    const bouts = [];
    let n = 0;
    r.on("data", b => { n += b.length; if (n > MAX) req.destroy(new Error("trop gros")); else bouts.push(b); });
    r.on("end", () => {
      rep.writeHead(r.statusCode, { "Content-Type": r.headers["content-type"] || "application/octet-stream", "Content-Length": n });
      rep.end(Buffer.concat(bouts));
    });
    r.on("error", () => refuser(rep, 502));
  });
  req.on("timeout", () => req.destroy(new Error("trop long")));
  req.on("error", () => refuser(rep, 502));
}

function refuser(rep, code) {
  if (!rep.headersSent) rep.writeHead(code);
  rep.end();
}

function repondre(req, rep) {
  vu = Date.now();
  rep.setHeader("Access-Control-Allow-Origin", "*");
  rep.setHeader("Cache-Control", "no-store");
  const u = new URL(req.url, "http://x");
  if (u.pathname === "/tirer") return tirer(u.searchParams.get("u"), rep, 4);
  if (u.pathname === "/vie") return rep.end("ok");
  if (u.pathname === "/quitter") { rep.end("ok"); return void setTimeout(quitter, 100); }
  refuser(rep, 404);
}

function demarrer() {
  if (serveur) return;
  vu = Date.now();
  serveur = http.createServer(repondre);
  serveur.on("connection", p => { prises.add(p); p.on("close", () => prises.delete(p)); });
  serveur.on("error", quitter);
  serveur.listen(PORT, "127.0.0.1");
  garde = setInterval(() => { if (Date.now() - vu > SILENCE) quitter(); }, 2000);
}

function arreter() {
  clearInterval(garde);
  if (serveur) serveur.close();
  serveur = null;
  for (const p of prises) p.destroy();
}

function quitter() {
  arreter();
  if (typeof tizen !== "undefined") tizen.application.getCurrentApplication().exit();
}

module.exports.onStart = demarrer;
module.exports.onRequest = demarrer;
module.exports.onExit = arreter;
if (require.main === module) demarrer();
