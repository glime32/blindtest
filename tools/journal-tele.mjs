// Affiche le journal gardé dans la télé, l'inspecteur ouvert (aerotizen --tv ADRESSE inspect BlindTest1.BlindTest --port 9222).
//   node tools/journal-tele.mjs [PORT] [NOMBRE_DE_LIGNES]
const [port = 9222, lignes = 1500] = process.argv.slice(2);
const pages = await fetch(`http://127.0.0.1:${port}/json`).then(r => r.json());
const ws = new WebSocket(pages.find(p => p.type === "page").webSocketDebuggerUrl);
await new Promise((ok, non) => { ws.onopen = ok; ws.onerror = non; });
ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id === 1) { console.log((d.result.result.value || []).join("\n")); process.exit(0); } };
ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { returnByValue: true, expression: `journal.slice(-${Number(lignes)})` } }));
setTimeout(() => { console.log("La télé ne répond pas."); process.exit(1); }, 8000);
