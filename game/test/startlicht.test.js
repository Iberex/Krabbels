// Bug: "als speler 2 op Start duwt, komt het licht soms niet door".
// Doet het echte verloop na: server.js + twee iPads + een nep-ledserver die bijhoudt wat binnenkomt.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import WebSocket from "ws";

const POORT = 3299;
const LED_POORT = 8099;
const wacht = (ms) => new Promise((r) => setTimeout(r, ms));
let server;
let led;
const lichtjes = [];

before(async () => {
  led = http.createServer((vraag, antwoord) => {
    let body = "";
    vraag.on("data", (d) => (body += d));
    vraag.on("end", () => {
      lichtjes.push(JSON.parse(body));
      antwoord.writeHead(204).end();
    });
  });
  await new Promise((r) => led.listen(LED_POORT, r));
  server = spawn(process.execPath, ["server.js"], {
    cwd: fileURLToPath(new URL("..", import.meta.url)),
    env: { ...process.env, POORT: String(POORT), LED_URL: `http://127.0.0.1:${LED_POORT}/licht` },
  });
  await new Promise((klaar) => server.stdout.on("data", klaar));
});

after(() => {
  server.kill();
  led.close();
});

async function ipad(speler) {
  const ws = new WebSocket(`ws://localhost:${POORT}`);
  await new Promise((klaar) => ws.once("open", klaar));
  ws.send(JSON.stringify({ type: "hallo", rol: "ipad", speler }));
  await wacht(60);
  return ws;
}

test("speler 1 en 2 duwen kort na elkaar op Start: elk krijgt licht op zijn eigen strip", async () => {
  const een = await ipad(1);
  const twee = await ipad(2);
  een.send(JSON.stringify({ type: "start" }));
  await wacht(80);
  twee.send(JSON.stringify({ type: "start" }));
  await wacht(900);
  assert.deepEqual(lichtjes.map((l) => l.strips[0]).sort(), [0, 1]);
  een.close();
  twee.close();
});
