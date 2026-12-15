import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import WebSocket from "ws";

const POORT = 3297;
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

async function ipad(speler) {
  const ws = new WebSocket(`ws://localhost:${POORT}`);
  open.push(ws);
  const binnen = [];
  ws.on("message", (data) => binnen.push(JSON.parse(data)));
  await new Promise((klaar) => ws.once("open", klaar));
  ws.send(JSON.stringify({ type: "hallo", rol: "ipad", speler }));
  await wacht(50);
  const stuur = async (bericht) => {
    ws.send(JSON.stringify(bericht));
    await wacht(50);
  };
  const beurten = () => binnen.filter((m) => m.type === "beurt" && m.rij === undefined);
  return { ws, binnen, stuur, beurten };
}

test("de iPads praten om de beurt en een iPad die wegvalt geeft zijn beurt door", async () => {
  const een = await ipad(1);
  const twee = await ipad(2);
  await een.stuur({ type: "beurt", vraag: 1 });
  assert.deepEqual(een.beurten().at(-1), { type: "beurt", id: 1, krijg: true });

  await twee.stuur({ type: "beurt", vraag: 1 });
  assert.equal(twee.beurten().length, 0);
  assert.ok(twee.binnen.some((m) => m.type === "beurt" && m.rij === 1));

  await twee.stuur({ type: "beurt", vraag: 2, overslaan: true });
  assert.deepEqual(twee.beurten().at(-1), { type: "beurt", id: 2, krijg: false });

  await een.stuur({ type: "beurt", klaar: 1 });
  assert.deepEqual(twee.beurten().at(-1), { type: "beurt", id: 1, krijg: true });

  await een.stuur({ type: "beurt", vraag: 2 });
  assert.equal(een.beurten().length, 1);
  twee.ws.close();
  await wacht(100);
  assert.deepEqual(een.beurten().at(-1), { type: "beurt", id: 2, krijg: true });
});

test("een tweede iPad met hetzelfde spelernummer krijgt een waarschuwing", async () => {
  await ipad(1);
  const nog = await ipad(1);
  assert.ok(nog.binnen.some((m) => m.type === "dubbel"));
});

test("na een herlaad blokkeert de oude verbinding Puntje niet", async () => {
  const oud = await ipad(2);
  await oud.stuur({ type: "beurt", vraag: 1 });
  const nieuw = await ipad(2);
  await nieuw.stuur({ type: "beurt", vraag: 1 });
  assert.deepEqual(nieuw.beurten().at(-1), { type: "beurt", id: 1, krijg: true });
});
