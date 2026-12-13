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
    env: { ...process.env, POORT: String(POORT) },
  });
  await new Promise((klaar) => server.stdout.on("data", klaar));
});

after(() => {
  open.forEach((ws) => ws.close());
  server.kill();
});

async function ipad(speler, { tekent = true } = {}) {
  const ws = new WebSocket(`ws://localhost:${POORT}`);
  open.push(ws);
  const binnen = [];
  ws.on("message", (data) => binnen.push(JSON.parse(data)));
  await new Promise((klaar) => ws.once("open", klaar));
  const stuur = async (bericht) => {
    ws.send(JSON.stringify(bericht));
    await wacht(60);
  };
  await stuur({ type: "hallo", rol: "ipad", speler });
  if (tekent) await stuur({ type: "tekent", speler });
  const van = (type) => binnen.filter((m) => m.type === type);
  const sluit = async () => {
    ws.close();
    await wacht(100);
  };
  return { ws, binnen, stuur, van, sluit };
}

test("alleen: het aftellen begint meteen", async () => {
  const een = await ipad(1);
  await een.stuur({ type: "klaar", ronde: "a" });
  const [start] = een.van("aftellen");
  assert.equal(start.ronde, "a");
  assert.equal(start.samen, 1);
  assert.ok(start.over > 0);
  assert.equal(een.van("aftelwacht").length, 0);
  await een.sluit();
});

test("een iPad die niet op start tikte, telt niet mee", async () => {
  const een = await ipad(1);
  const twee = await ipad(2, { tekent: false });
  await een.stuur({ type: "klaar", ronde: "b" });
  assert.equal(een.van("aftellen").length, 1);
  await een.sluit();
  await twee.sluit();
});

test("samen: wie eerst klaar is wacht, daarna tellen beide tegelijk", async () => {
  const een = await ipad(1);
  const twee = await ipad(2);
  await een.stuur({ type: "klaar", ronde: "c1" });
  assert.equal(een.van("aftellen").length, 0);
  assert.deepEqual(een.van("aftelwacht"), [{ type: "aftelwacht", ronde: "c1" }]);
  await een.stuur({ type: "klaar", ronde: "c1" });
  assert.equal(een.van("aftelwacht").length, 1);
  await twee.stuur({ type: "klaar", ronde: "c2" });
  const [a] = een.van("aftellen");
  const [b] = twee.van("aftellen");
  assert.equal(a.ronde, "c1");
  assert.equal(b.ronde, "c2");
  assert.equal(a.samen, 2);
  assert.equal(a.over, b.over);
  await een.stuur({ type: "klaar", ronde: "c1" });
  assert.equal(een.van("aftellen").length, 1);
  await een.sluit();
  await twee.sluit();
});

test("de vriend valt weg: wie wacht begint te tellen", async () => {
  const een = await ipad(1);
  const twee = await ipad(2);
  await een.stuur({ type: "klaar", ronde: "d" });
  assert.equal(een.van("aftellen").length, 0);
  await twee.sluit();
  assert.equal(een.van("aftellen").length, 1);
  assert.equal(een.van("aftellen")[0].samen, 1);
  await een.sluit();
});

test("de vriend stopt met tekenen: wie wacht begint te tellen", async () => {
  const een = await ipad(1);
  const twee = await ipad(2);
  await een.stuur({ type: "klaar", ronde: "e" });
  await twee.stuur({ type: "gestopt", speler: 2 });
  assert.equal(een.van("aftellen").length, 1);
  await een.sluit();
  await twee.sluit();
});

test("na herverbinden vraagt een iPad opnieuw en wacht hij gewoon verder", async () => {
  const een = await ipad(1);
  const twee = await ipad(2);
  await een.stuur({ type: "klaar", ronde: "f" });
  await een.sluit();
  assert.equal(twee.van("aftellen").length, 0);
  const terug = await ipad(1);
  await terug.stuur({ type: "klaar", ronde: "f" });
  assert.equal(terug.van("aftelwacht").length, 1);
  await twee.stuur({ type: "klaar", ronde: "g" });
  assert.equal(terug.van("aftellen")[0].ronde, "f");
  assert.equal(twee.van("aftellen")[0].ronde, "g");
  await terug.sluit();
  await twee.sluit();
});

test("een nieuwe ronde na het vertrek wacht weer op een vriend die tekent", async () => {
  const een = await ipad(1);
  const twee = await ipad(2);
  await een.stuur({ type: "klaar", ronde: "h1" });
  await twee.stuur({ type: "klaar", ronde: "h2" });
  await twee.stuur({ type: "tekening", png: "", midden: [0, 0] });
  await twee.stuur({ type: "tekent", speler: 2 });
  await een.stuur({ type: "tekening", png: "", midden: [0, 0] });
  await een.stuur({ type: "tekent", speler: 1 });
  await een.stuur({ type: "klaar", ronde: "h3" });
  assert.equal(een.van("aftellen").length, 1);
  assert.equal(een.van("aftelwacht").at(-1).ronde, "h3");
  await een.sluit();
  await twee.sluit();
});
