// Nep-Femto: stuurt twee nagemaakte skeletten naar het spel, zoals femto/brug.py.
// Zo test je het spel met twee spelers zonder camera.
//
//   node test/nepfemto.js samenbrug [uitstel-ms]   (een vast verloop voor het samenwerklevel)
//   node test/nepfemto.js             (met de hand: toetsen hieronder)
//
// Met de hand: q/w/e/r = speler 1 rust/recht/schuin/weg, a/s/d/f = speler 2. Ctrl+C stopt.
import { WebSocketServer } from "ws";

const POORT = 8765;
const FPS = 20;
const PLEK = [-600, 600];
const ARM = 280;
const HOEK = { recht: 0, schuin: -35 };

const VERLOOP = {
  samenbrug: [
    { tot: 4000, spelers: ["rust", "rust"], uitleg: "beide spelers staan in rust" },
    { tot: 5500, spelers: ["rust", "recht"], uitleg: "speler 2 doet recht (niet aan de beurt)" },
    { tot: 8000, spelers: ["recht", "rust"], uitleg: "speler 1 houdt de armen recht" },
    { tot: 9000, spelers: ["rust", "rust"], uitleg: "rust" },
    { tot: 11500, spelers: ["rust", "schuin"], uitleg: "speler 2 houdt de armen schuin" },
    { tot: 13000, spelers: ["recht", null], uitleg: "speler 2 uit beeld, speler 1 recht" },
    { tot: 14000, spelers: ["recht", "rust"], uitleg: "speler 2 terug, maar nog in rust" },
    { tot: 17000, spelers: ["recht", "schuin"], uitleg: "samen vasthouden" },
    { tot: Infinity, spelers: ["rust", "rust"], uitleg: "rust" },
  ],
  alleen: [
    { tot: 2000, spelers: ["rust", null], uitleg: "één speler in rust" },
    { tot: 5000, spelers: ["recht", null], uitleg: "armen recht" },
    { tot: 8000, spelers: ["schuin", null], uitleg: "armen schuin" },
    { tot: Infinity, spelers: ["rust", null], uitleg: "rust" },
  ],
  weg: [
    { tot: 3000, spelers: ["recht", "rust"], uitleg: "speler 1 houdt de armen recht" },
    { tot: 12000, spelers: ["rust", null], uitleg: "speler 2 is uit beeld tijdens zijn beurt" },
    { tot: 15000, spelers: ["rust", "schuin"], uitleg: "speler 2 is terug en houdt schuin" },
    { tot: 25000, spelers: [null, "schuin"], uitleg: "speler 1 uit beeld tijdens samen" },
    { tot: Infinity, spelers: ["recht", "schuin"], uitleg: "speler 1 terug: samen" },
  ],
};

function arm(schouder, richting, hoek) {
  if (hoek === undefined) {
    return [
      [schouder[0] + richting * 40, schouder[1] + 250],
      [schouder[0] + richting * 50, schouder[1] + 480],
    ];
  }
  const r = (hoek * Math.PI) / 180;
  const stap = [richting * Math.cos(r), -richting * Math.sin(r)];
  return [1, 2].map((k) => [
    Math.round(schouder[0] + stap[0] * ARM * k),
    Math.round(schouder[1] + stap[1] * ARM * k),
  ]);
}

export function skelet(houding, x) {
  if (houding === null) return null;
  const hoek = HOEK[houding];
  const schouderL = [x - 180, -500];
  const schouderR = [x + 180, -500];
  const [elleboogL, polsL] = arm(schouderL, -1, hoek);
  const [elleboogR, polsR] = arm(schouderR, 1, hoek);
  return {
    gewrichten: {
      hoofd: [x, -720],
      nek: [x, -580],
      borst: [x, -400],
      bekken: [x, 0],
      schouder_links: schouderL,
      schouder_rechts: schouderR,
      elleboog_links: elleboogL,
      elleboog_rechts: elleboogR,
      pols_links: polsL,
      pols_rechts: polsR,
      heup_links: [x - 100, 0],
      heup_rechts: [x + 100, 0],
      knie_links: [x - 110, 450],
      knie_rechts: [x + 110, 450],
      enkel_links: [x - 110, 880],
      enkel_rechts: [x + 110, 880],
    },
    onzeker: [],
  };
}

const naam = process.argv[2];
const UITSTEL = Number(process.argv[3] ?? 0);
const verloop = VERLOOP[naam];
const hand = ["rust", "rust"];
let start = null;
let vorige = null;

const server = new WebSocketServer({ port: POORT });
server.on("connection", () => {
  start ??= Date.now() + UITSTEL;
  console.log("spel verbonden");
});
console.log(`Nep-Femto op ws://localhost:${POORT} (${verloop ? naam : "met de hand"})`);

function nu() {
  if (!verloop) return { spelers: hand, uitleg: hand.join(" / ") };
  const tijd = start === null ? 0 : Math.max(0, Date.now() - start);
  return verloop.find((stap) => tijd < stap.tot);
}

setInterval(() => {
  const stap = nu();
  if (stap.uitleg !== vorige) {
    vorige = stap.uitleg;
    const tijd = start === null ? 0 : Math.max(0, Date.now() - start);
    console.log(`${(tijd / 1000).toFixed(1)}s  ${stap.uitleg}`);
  }
  const bericht = JSON.stringify({
    fps: FPS,
    spelers: stap.spelers.map((houding, s) => skelet(houding, PLEK[s])),
  });
  server.clients.forEach((client) => client.send(bericht));
}, 1000 / FPS);

if (!verloop && process.stdin.isTTY) {
  const TOETSEN = { q: [0, "rust"], w: [0, "recht"], e: [0, "schuin"], r: [0, null], a: [1, "rust"], s: [1, "recht"], d: [1, "schuin"], f: [1, null] };
  process.stdin.setRawMode(true);
  process.stdin.on("data", (data) => {
    const toets = data.toString();
    if (toets === "\u0003") process.exit();
    const keuze = TOETSEN[toets];
    if (keuze) hand[keuze[0]] = keuze[1];
  });
}
