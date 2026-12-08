import * as Phaser from "phaser";
import { ipads, stuur, launcher } from "../verbinding.js";
import { AFTELLEN, TEST, SIZE } from "../config.js";
import { laadAchtergrond } from "../levels/achtergrond.js";
import { maakPapier } from "../levels/papier.js";
import { maakKrabbel, tekenKrabbel } from "../krabbel.js";
import { volgScherm } from "../scherm.js";

const GRIJS = "#8f8f8f";
const GEBOUWEN = [
  { x: 60, y: 210, w: 140, h: 260 },
  { x: 150, y: 60, w: 170, h: 420 },
  { x: 290, y: 170, w: 110, h: 300 },
  { x: 430, y: 120, w: 150, h: 360 },
  { x: 560, y: 230, w: 130, h: 240 },
  { x: 660, y: 90, w: 160, h: 380 },
];
const GROND = [
  { x: -20, w: 340, top: 385 },
  { x: 470, w: 350, top: 385 },
];

function maakTemplate() {
  const doek = document.createElement("canvas");
  doek.width = 316;
  doek.height = 316;
  const ctx = doek.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#222222";
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(158, 158, 150, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#222222";
  [108, 208].forEach((x) => {
    ctx.beginPath();
    ctx.arc(x, 120, 16, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.beginPath();
  ctx.arc(158, 180, 60, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  return { speler: 1, png: doek.toDataURL(), midden: [158, 158], benen: "kort" };
}

export class Waitscreen extends Phaser.Scene {
  constructor() {
    super("wait");
  }

  create() {
    launcher.scene = "wait";
    launcher.level = null;
    this.cameras.main.setBackgroundColor(GRIJS);
    volgScherm(this, () => SIZE.width / 2);
    laadAchtergrond(this);
    if (this.textures.exists("papier")) this.bouwWereld();
    else {
      this.load.image("papier", "tutorial/papier.jpg");
      this.load.once("complete", () => this.bouwWereld());
    }
    this.load.start();
    ipads.tekeningen.clear();
    stuur({ type: "status", bezig: false });
    this.klaarSinds = null;
    this.laden = false;
    if (TEST) this.input.keyboard.once("keydown-S", () => this.start([]));
    document.getElementById("title").classList.remove("end");
    document.getElementById("tijd").textContent = "";
    document.body.classList.add("wacht");
    const knop = document.getElementById("template");
    knop.hidden = !TEST;
    knop.onclick = () => this.laadTemplate();
  }

  bouwWereld() {
    GEBOUWEN.forEach(({ x, y, w, h }) => {
      maakPapier(this, x, y, w, h).setDepth(-10).setTint(0xb0b0b0);
    });
    GROND.forEach(({ x, w, top }) => {
      maakPapier(this, x, top, w, SIZE.height - top + 20).setDepth(-5);
    });
  }

  laadTemplate() {
    if (this.laden) return;
    ipads.tekeningen.set(1, maakTemplate());
    this.laadTekeningen();
  }

  update() {
    if (this.laden) return;
    this.voerOpdrachtenUit();
    const klaar = ipads.tekeningen.size > 0 && ipads.tekenaars.size === 0;
    if (!klaar) this.klaarSinds = null;
    else this.klaarSinds ??= performance.now();

    this.zetTitel(klaar);
    if (klaar && performance.now() - this.klaarSinds > AFTELLEN) {
      this.laadTekeningen();
    }
  }

  voerOpdrachtenUit() {
    while (launcher.opdrachten.length > 0) {
      const opdracht = launcher.opdrachten.shift();
      if (opdracht.actie === "level") this.start([], opdracht.level);
      if (opdracht.actie === "template") this.laadTemplate();
    }
  }

  zetTitel(klaar) {
    const spelers = [
      ...new Set([...ipads.tekenaars, ...ipads.tekeningen.keys()]),
    ].sort();
    let tekst = "";
    if (!ipads.verbonden) {
      tekst = TEST
        ? "Server niet verbonden, druk S om te testen"
        : "Server niet verbonden";
    }
    if (spelers.length > 0) {
      tekst = spelers
        .map(
          (s) => `iPad ${s} ${ipads.tekenaars.has(s) ? "tekent..." : "klaar"}`,
        )
        .join("   ");
    }
    if (klaar) {
      const seconden = Math.ceil(
        (AFTELLEN - (performance.now() - this.klaarSinds)) / 1000,
      );
      tekst += `   Start over ${seconden}`;
    }
    const title = document.getElementById("title");
    if (title.textContent !== tekst) title.textContent = tekst;
  }

  laadTekeningen() {
    this.laden = true;
    const lijst = [...ipads.tekeningen.values()].sort(
      (a, b) => a.speler - b.speler,
    );
    let teLaden = lijst.length;
    lijst.forEach((tekening) => {
      const sleutel = `krabbel${tekening.speler}`;
      if (this.textures.exists(sleutel)) this.textures.remove(sleutel);
      this.textures.once(`addtexture-${sleutel}`, () => {
        teLaden -= 1;
        if (teLaden === 0) this.start(lijst);
      });
      this.textures.addBase64(sleutel, tekening.png);
    });
  }

  start(lijst, level) {
    document.getElementById("template").hidden = true;
    document.body.classList.remove("wacht");
    stuur({ type: "status", bezig: true });
    this.scene.start("game", { tekeningen: lijst, level });
  }
}
