import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import WebSocket from "ws";

const POORT = 3297;
const wacht = (ms) => new Promise((r) => setTimeout(r, ms));
const map = mkdtempSync(join(tmpdir(), "krabbels-scores-"));
const SCORES = join(map, "scores.json");
let server;
const open = [];

before(async () => {
  server = spawn(process.execPath, ["server.js"], {
    cwd: fileURLToPath(new URL("..", import.meta.url)),
    env: {
      ...process.env,
      POORT: String(POORT),
      SCORES_BESTAND: SCORES,
      WERELD_BESTAND: join(map, "wereld.json"),
    },
  });
  await new Promise((klaar) => server.stdout.on("data", klaar));
});

after(() => {
  open.forEach((ws) => ws.terminate());
  server.kill();
  rmSync(map, { recursive: true, force: true });
});

async function verbind(rol, speler) {
  const ws = new WebSocket(`ws://localhost:${POORT}`);
  open.push(ws);
  const binnen = [];
  ws.on("message", (data) => binnen.push(JSON.parse(data)));
  await new Promise((klaar) => ws.once("open", klaar));
  ws.send(JSON.stringify({ type: "hallo", rol, speler }));
  await wacht(50);
  const laatste = (type) => binnen.filter((m) => m.type === type).at(-1);
  const stuur = (bericht) => ws.send(JSON.stringify(bericht));
  return { ws, binnen, laatste, stuur };
}

const tekening = (speler) => ({ speler, png: "x", midden: [0, 0], rand: [], beelden: [], benen: null });

test("een score komt op het scorebord en de iPads krijgen de uitslag", async () => {
  const spel = await verbind("spel");
  const wereld = await verbind("wereld");
  const ipad = await verbind("ipad", 1);

  spel.stuur({ type: "wereld", tekeningen: [tekening(1), tekening(2)], tijd: 90_000 });
  await wacht(100);
  const bord = wereld.laatste("scorebord");
  assert.equal(bord.top.length, 1);
  assert.equal(bord.top[0].tijd, 90_000);
  assert.equal(bord.top[0].krabbels.length, 2, "twee spelers = één score met twee Krabbels");
  assert.equal(bord.laatste.plaats, 1);
  assert.deepEqual(
    { ...ipad.laatste("uitslag"), type: "uitslag" },
    { type: "uitslag", tijd: 90_000, plaats: 1 },
  );
  assert.equal(spel.laatste("scorebord").top[0].tijd, 90_000);

  spel.stuur({ type: "wereld", tekeningen: [tekening(1)], tijd: 60_000 });
  spel.stuur({ type: "wereld", tekeningen: [tekening(1)], tijd: 120_000 });
  await wacht(100);
  const tweede = wereld.laatste("scorebord");
  assert.deepEqual(tweede.top.map((s) => s.tijd), [60_000, 90_000, 120_000]);
  assert.equal(tweede.laatste.plaats, 3);
  assert.equal(JSON.parse(readFileSync(SCORES, "utf8")).length, 3);
});

test("zonder tijd komt er geen score bij", async () => {
  const spel = await verbind("spel");
  const wereld = await verbind("wereld");
  const voor = wereld.laatste("scorebord").top.length;
  spel.stuur({ type: "wereld", tekeningen: [tekening(1)], tijd: null });
  await wacht(100);
  assert.equal(wereld.laatste("scorebord").top.length, voor);
});

test("een nieuwe tv krijgt meteen fase en scorebord; wachten wist het laatste duo", async () => {
  const spel = await verbind("spel");
  spel.stuur({ type: "wereldfase", fase: "krabbelland" });
  await wacht(100);
  const tv = await verbind("wereld");
  assert.equal(tv.laatste("wereldfase").fase, "krabbelland");
  assert.ok(tv.laatste("scorebord").laatste, "het duo dat net speelde staat erbij");

  spel.stuur({ type: "wereldfase", fase: "wachten" });
  await wacht(100);
  assert.equal(tv.laatste("wereldfase").fase, "wachten");
  assert.equal(tv.laatste("scorebord").laatste, null);
  assert.ok(tv.laatste("scorebord").top.length >= 3, "de top blijft staan");
});

test("alleen de top 10 houdt Krabbels; plaats telt over alle scores", async () => {
  const spel = await verbind("spel");
  const wereld = await verbind("wereld");
  for (let i = 0; i < 10; i++) {
    spel.stuur({ type: "wereld", tekeningen: [tekening(1)], tijd: 10_000 + i });
  }
  spel.stuur({ type: "wereld", tekeningen: [tekening(1)], tijd: 500_000 });
  await wacht(200);
  const bord = wereld.laatste("scorebord");
  assert.equal(bord.top.length, 10);
  assert.ok(bord.laatste.plaats > 10);
  const opslag = JSON.parse(readFileSync(SCORES, "utf8"));
  assert.equal(opslag.filter((s) => s.krabbels).length, 11, "top 10 + het laatste duo");
});

test("scoreswissen leegt het scorebord; de wereld blijft", async () => {
  const launcher = await verbind("launcher");
  const wereld = await verbind("wereld");
  launcher.stuur({ type: "scoreswissen" });
  await wacht(100);
  assert.deepEqual(wereld.laatste("scorebord").top, []);
  assert.equal(JSON.parse(readFileSync(SCORES, "utf8")).length, 0);
});
