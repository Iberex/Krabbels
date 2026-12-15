import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import WebSocket from "ws";

const POORT = 3298;
const wacht = (ms) => new Promise((r) => setTimeout(r, ms));
let server;
const open = [];

before(async () => {
  server = spawn(process.execPath, ["server.js"], {
    cwd: fileURLToPath(new URL("..", import.meta.url)),
    env: { ...process.env, POORT: String(POORT), HARTSLAG_MS: "150" },
  });
  await new Promise((klaar) => server.stdout.on("data", klaar));
});

after(() => {
  open.forEach((ws) => ws.terminate());
  server.kill();
});

async function verbind(rol, opties = {}, speler) {
  const ws = new WebSocket(`ws://localhost:${POORT}`, opties);
  open.push(ws);
  const binnen = [];
  ws.on("message", (data) => binnen.push(JSON.parse(data)));
  await new Promise((klaar) => ws.once("open", klaar));
  ws.send(JSON.stringify({ type: "hallo", rol, speler }));
  await wacht(50);
  return { ws, binnen };
}

test("de server stuurt een hartslag naar iedereen", async () => {
  const ipad = await verbind("ipad", {}, 1);
  await wacht(400);
  assert.ok(ipad.binnen.some((m) => m.type === "hartslag"));
});

test("een verbinding die niet antwoordt, wordt opgeruimd", async () => {
  const stil = await verbind("wereld", { autoPong: false });
  const gesloten = new Promise((klaar) => stil.ws.once("close", klaar));
  const tijd = await Promise.race([gesloten.then(() => "dicht"), wacht(1200).then(() => "open")]);
  assert.equal(tijd, "dicht");
});

test("valt het spel weg, dan zijn de iPads weer vrij", async () => {
  const ipad = await verbind("ipad", {}, 2);
  const spel = await verbind("spel");
  spel.ws.send(JSON.stringify({ type: "status", bezig: true }));
  await wacht(100);
  assert.equal(ipad.binnen.filter((m) => m.type === "status").at(-1).bezig, true);
  spel.ws.terminate();
  await wacht(200);
  assert.equal(ipad.binnen.filter((m) => m.type === "status").at(-1).bezig, false);
});

test("een druk spel dat een paar pings te laat beantwoordt, wordt niet meteen weggegooid", async () => {
  // Het spel laadt soms seconden lang een level en antwoordt dan te laat op de ping.
  const traag = await verbind("spel", { autoPong: false });
  let pings = 0;
  traag.ws.on("ping", () => {
    pings += 1;
    if (pings >= 3) traag.ws.pong();
  });
  await wacht(900);
  assert.equal(traag.ws.readyState, 1, "verbinding is te snel opgeruimd");
});
