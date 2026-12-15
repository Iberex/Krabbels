// Demo: met je gsm de ledstrips besturen. Gsm en laptop op hetzelfde wifi, ESP32 met usb aan de laptop.
// Start: node ledstrip/server.mjs (of de knop "Ledstrip" in de Krabbels Console). Het spel (game/licht.js) stuurt POST /licht.
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import { lichtje, verbonden, poort } from "./led.mjs";

const PORT = Number(process.env.PORT ?? 8090);
const pagina = new URL("./index.html", import.meta.url);

http.createServer((req, res) => {
  if (req.method === "POST" && req.url === "/licht") {
    let body = "";
    req.on("data", d => body += d);
    req.on("end", () => {
      try {
        const { strips, richting, ms, kleur } = JSON.parse(body);
        for (const s of strips) {
          const vertrekt = lichtje(Number(s), richting === "uit" ? "uit" : "in", Math.min(8000, Math.max(300, Number(ms) || 1500)), kleur);
          if (!vertrekt) console.log(`lichtje strip ${Number(s) + 1} genegeerd: daar loopt nog een lichtje`);
        }
        res.writeHead(204).end();
      } catch { res.writeHead(400).end(); }
    });
    return;
  }
  if (req.url === "/status") {
    const ok = verbonden();
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ verbonden: ok, poort: ok ? poort : null }));
    return;
  }
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  fs.createReadStream(pagina).pipe(res);
}).listen(PORT, "0.0.0.0", () => {
  const ips = Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === "IPv4" && !i.internal).map(i => i.address);
  console.log(`Ledstrip-demo draait. Open op je gsm: ${ips.map(ip => `http://${ip}:${PORT}`).join("  of  ")}`);
  console.log(verbonden() ? `ESP32 gevonden op ${poort}` : "Nog geen ESP32 gevonden op usb (steek hem in de juiste poort)");
});
