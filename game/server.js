import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { networkInterfaces } from "node:os";

const POORT = 3000;
const IPAD = fileURLToPath(new URL("./Ipad", import.meta.url));
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".otf": "font/otf",
};

async function stuurBestand(antwoord, map, pad) {
  const bestand = join(map, pad.endsWith("/") ? pad + "index.html" : pad);
  if (!bestand.startsWith(map + sep)) {
    antwoord.writeHead(404).end("Niet gevonden");
    return;
  }
  try {
    const inhoud = await readFile(bestand);
    const type = TYPES[extname(bestand)] ?? "application/octet-stream";
    antwoord.writeHead(200, { "Content-Type": type }).end(inhoud);
  } catch {
    antwoord.writeHead(404).end("Niet gevonden");
  }
}

const server = createServer((vraag, antwoord) => {
  const url = new URL(vraag.url, "http://localhost");
  const pad = decodeURIComponent(url.pathname);

  if (pad === "/ipad") {
    antwoord.writeHead(301, { Location: "/ipad/" + url.search }).end();
    return;
  }
  if (pad.startsWith("/ipad/")) {
    stuurBestand(antwoord, IPAD, pad.slice("/ipad".length));
    return;
  }
  antwoord.writeHead(404).end("Niet gevonden");
});

server.on("error", (fout) => {
  if (fout.code === "EADDRINUSE") {
    console.log(`Poort ${POORT} is al in gebruik. Draait de server al?`);
    process.exit(1);
  }
  throw fout;
});

server.listen(POORT, () => {
  console.log(`Server draait op poort ${POORT}`);
  Object.values(networkInterfaces())
    .flat()
    .filter((adres) => adres.family === "IPv4" && !adres.internal)
    .forEach((adres) => {
      console.log(`iPad 1: http://${adres.address}:${POORT}/ipad/?speler=1`);
      console.log(`iPad 2: http://${adres.address}:${POORT}/ipad/?speler=2`);
    });
});
