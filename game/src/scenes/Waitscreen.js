import * as Phaser from "phaser";
import { ipads, stuur } from "../verbinding.js";
import { AFTELLEN, TEST } from "../config.js";
import { laadAchtergrond } from "../levels/achtergrond.js";
import { SIZE } from "../config.js";
import { volgScherm } from "../scherm.js";

const ONTWERP = SIZE.width / 1920;
const LOGO = { x: 960, y: 310, frames: [0, 1, 2, 1], fps: 10, zweven: 8 };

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

  preload() {
    this.load.image("start-achtergrond", "startscherm/achtergrond.jpg");
    [0, 1, 2].forEach((i) =>
      this.load.image(`start-logo${i}`, `startscherm/logo_${i}.png`),
    );
  }

  create() {
    laadAchtergrond(this);
    this.load.start();
    this.maakStartscherm();
    ipads.tekeningen.clear();
    stuur({ type: "status", bezig: false });
    this.klaarSinds = null;
    this.laden = false;
    if (TEST) this.input.keyboard.once("keydown-S", () => this.start([]));
    document.getElementById("title").classList.remove("end");
    document.getElementById("tijd").textContent = "";
    const knop = document.getElementById("template");
    knop.hidden = false;
    knop.onclick = () => {
      if (this.laden) return;
      ipads.tekeningen.set(1, maakTemplate());
      this.laadTekeningen();
    };
  }

  maakStartscherm() {
    this.add
      .image(0, 0, "start-achtergrond")
      .setOrigin(0)
      .setDisplaySize(SIZE.width, SIZE.height);
    this.logo = this.add
      .image(LOGO.x * ONTWERP, LOGO.y * ONTWERP, "start-logo0")
      .setScale(ONTWERP);
    volgScherm(this, () => SIZE.width / 2);
    this.label = document.getElementById("wachtlabel");
    this.label.hidden = false;
    this.events.once("shutdown", () => (this.label.hidden = true));
  }

  beweegStartscherm(tekent) {
    const t = this.time.now / 1000;
    const frame = LOGO.frames[Math.floor(t * LOGO.fps) % LOGO.frames.length];
    this.logo.setTexture(`start-logo${frame}`);
    this.logo.y = (LOGO.y + Math.sin(t * 1.3) * LOGO.zweven) * ONTWERP;
    const staat = tekent ? "teken" : "tik";
    if (this.label.dataset.staat !== staat) this.label.dataset.staat = staat;
  }

  update() {
    if (this.laden) return;
    const klaar = ipads.tekeningen.size > 0 && ipads.tekenaars.size === 0;
    if (!klaar) this.klaarSinds = null;
    else this.klaarSinds ??= performance.now();

    this.beweegStartscherm(klaar || ipads.tekenaars.size > 0);
    this.zetTitel(klaar);
    if (klaar && performance.now() - this.klaarSinds > AFTELLEN) {
      this.laadTekeningen();
    }
  }

  zetTitel(klaar) {
    const spelers = [
      ...new Set([...ipads.tekenaars, ...ipads.tekeningen.keys()]),
    ].sort();
    let tekst = "Teken je Krabbel op de iPad";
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
    if (!TEST && ipads.verbonden) tekst = "";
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

  start(lijst) {
    document.getElementById("template").hidden = true;
    stuur({ type: "status", bezig: true });
    this.scene.start("game", { tekeningen: lijst });
  }
}
