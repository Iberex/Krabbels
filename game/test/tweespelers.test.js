// Twee iPads + het spel via de echte server: niets mag stil verloren gaan en niets mag eeuwig wachten.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import WebSocket from "ws";

const POORT = 3296;
const wacht = (ms) => new Promise((r) => setTimeout(r, ms));
let server;
const open = [];

before(async () => {
  server = spawn(process.execPath, ["server.js"], {
    cwd: fileURLToPath(new URL("..", import.meta.url)),
    env: {
      ...process.env,
      POORT: String(POORT),
      AFTEL_WACHT_MS: "600",
      WERELD_BESTAND: fileURLToPath(new URL("./tweespelers-wereld.tmp.json", import.meta.url)),
      SCORES_BESTAND: fileURLToPath(new URL("./tweespelers-scores.tmp.json", import.meta.url)),
    },
  });
  await new Promise((klaar) => server.stdout.on("data", klaar));
});

after(() => {
  open.forEach((ws) => ws.terminate());
  server.kill();
});

async function client(rol, speler, { tekent = false } = {}) {
  const ws = new WebSocket(`ws://localhost:${POORT}`);
  open.push(ws);
  const binnen = [];
  ws.on("message", (data) => binnen.push(JSON.parse(data)));
  await new Promise((klaar) => ws.once("open", klaar));
  const stuur = async (bericht) => {
    ws.send(JSON.stringify(bericht));
    await wacht(60);
  };
  await stuur({ type: "hallo", rol, speler });
  if (tekent) await stuur({ type: "tekent", speler });
  const van = (type) => binnen.filter((m) => m.type === type);
  return { ws, binnen, stuur, van };
}

const tekening = (speler) => ({ type: "tekening", speler, png: "x", midden: [0, 0] });

test("zonder spel wordt een tekening niet als ontvangen gemeld (anders is ze stil kwijt)", async () => {
  const ipad = await client("ipad", 1, { tekent: true });
  await ipad.stuur(tekening(1));
  assert.equal(ipad.van("ontvangen").length, 0);
  assert.equal(ipad.van("bezig").length, 1);
  // Zodra het spel er is, krijgt de iPad een status zonder 'bezig' en stuurt hij opnieuw.
  const spel = await client("spel");
  assert.equal(ipad.van("status").at(-1).bezig, false);
  await ipad.stuur(tekening(1));
  assert.equal(ipad.van("ontvangen").length, 1);
  assert.equal(spel.van("tekening").length, 1);
  spel.ws.terminate();
  ipad.ws.terminate();
  await wacht(100);
});

test("twee spelers sturen allebei hun tekening door naar het spel", async () => {
  const spel = await client("spel");
  const een = await client("ipad", 1, { tekent: true });
  const twee = await client("ipad", 2, { tekent: true });
  await een.stuur(tekening(1));
  await twee.stuur(tekening(2));
  assert.deepEqual(spel.van("tekening").map((t) => t.speler).sort(), [1, 2]);
  assert.equal(een.van("ontvangen").length, 1);
  assert.equal(twee.van("ontvangen").length, 1);
  for (const c of [spel, een, twee]) c.ws.terminate();
  await wacht(100);
});

test("een halfdode oude verbinding van dezelfde speler houdt de ander niet op", async () => {
  const een = await client("ipad", 1, { tekent: true });
  await client("ipad", 2, { tekent: true }); // blijft 'tekenen', maar is eigenlijk dood
  const nieuwTwee = await client("ipad", 2); // dezelfde iPad na herladen
  await een.stuur({ type: "klaar", ronde: "z1" });
  const [start] = een.van("aftellen");
  assert.ok(start, "iPad 1 wacht nog op een spook");
  assert.equal(start.samen, 1);
  nieuwTwee.ws.terminate();
  een.ws.terminate();
  await wacht(100);
});

test("een iPad die herverbindt wordt niet 'weg' gemeld aan het spel", async () => {
  const spel = await client("spel");
  const oud = await client("ipad", 2, { tekent: true });
  const nieuw = await client("ipad", 2, { tekent: true });
  const voor = spel.van("weg").length;
  oud.ws.terminate();
  await wacht(150);
  assert.equal(spel.van("weg").length, voor, "spel denkt dat speler 2 weg is");
  nieuw.ws.terminate();
  spel.ws.terminate();
  await wacht(100);
});

test("de vriend blijft 'tekenen' maar maakt nooit af: wie klaar is wacht niet eeuwig", async () => {
  const een = await client("ipad", 1, { tekent: true });
  const twee = await client("ipad", 2, { tekent: true });
  await een.stuur({ type: "klaar", ronde: "w1" });
  assert.equal(een.van("aftellen").length, 0);
  const pings = setInterval(() => twee.ws.send(JSON.stringify({ type: "tekent", speler: 2 })), 100);
  await wacht(2300);
  clearInterval(pings);
  assert.equal(een.van("aftellen").length, 1, "iPad 1 wacht nog steeds");
  een.ws.terminate();
  twee.ws.terminate();
  await wacht(100);
});
