// Armenmeter: luistert naar de echte Femto-brug (femto/brug.py) en toont per speler
// wat het spel van de armen maakt, met dezelfde code als het spel zelf.
//
//   node test/armenmeter.js [seconden]
//
// Zonder seconden blijft hij lopen tot Ctrl+C. Op het einde volgt een samenvatting.
import { gebaren, leesGebaren } from "../src/beweging/gebaren.js";
import { HOUDING, houdtHouding } from "../src/levels/obstakels.js";

const ADRES = "ws://localhost:8765";
const duur = Number(process.argv[2] ?? Infinity) * 1000;
const telling = [0, 1].map(() => ({ beelden: 0, recht: 0, schuin: 0, onzeker: 0 }));
let berichten = 0;
let fps = 0;

function regel(speler, s, nu) {
  if (!speler) return `speler ${s + 1}: niet in beeld`;
  const staat = gebaren[s];
  const hoek = staat.armen === null ? "  -" : `${staat.armen.toFixed(0).padStart(3)}°`;
  const recht = houdtHouding(s, HOUDING.recht, nu);
  const schuin = houdtHouding(s, HOUDING.schuin, nu);
  const onzeker = speler.onzeker?.filter((naam) => naam.startsWith("pols")) ?? [];
  const t = telling[s];
  t.beelden += 1;
  if (recht) t.recht += 1;
  if (schuin) t.schuin += 1;
  if (onzeker.length > 0) t.onzeker += 1;
  return `speler ${s + 1}: armen ${hoek}  recht ${recht ? "JA " : "nee"}  schuin ${schuin ? "JA " : "nee"}${onzeker.length ? `  (onzeker: ${onzeker.join(", ")})` : ""}`;
}

function stop() {
  console.log(`\n${berichten} berichten, brug op ${fps} fps`);
  telling.forEach((t, s) => {
    const deel = (n) => (t.beelden ? `${Math.round((100 * n) / t.beelden)}%` : "-");
    console.log(
      `speler ${s + 1}: ${t.beelden} beelden in beeld, recht ${deel(t.recht)}, schuin ${deel(t.schuin)}, polsen onzeker ${deel(t.onzeker)}`,
    );
  });
  process.exit(0);
}

const socket = new WebSocket(ADRES);
socket.addEventListener("open", () => console.log(`verbonden met ${ADRES}`));
socket.addEventListener("error", () => {
  console.log(`geen brug op ${ADRES}: start eerst femto/brug.py`);
  process.exit(1);
});
socket.addEventListener("message", (event) => {
  const bericht = JSON.parse(event.data);
  if (!Array.isArray(bericht.spelers)) return;
  berichten += 1;
  fps = bericht.fps;
  const nu = performance.now();
  bericht.spelers.forEach((speler, s) => leesGebaren(gebaren[s], speler, nu));
  if (berichten % 5 === 0) {
    console.log(bericht.spelers.map((speler, s) => regel(speler, s, nu)).join("   |   "));
  }
});
process.on("SIGINT", stop);
if (Number.isFinite(duur)) setTimeout(stop, duur);
