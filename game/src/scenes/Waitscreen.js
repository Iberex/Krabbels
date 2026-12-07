import * as Phaser from "phaser";
import { ipads, stuur } from "../verbinding.js";
import { AFTELLEN, TEST } from "../config.js";
import { laadAchtergrond } from "../levels/achtergrond.js";
import { SIZE } from "../config.js";
import { volgScherm, zetOpScherm } from "../scherm.js";
import { femto } from "../beweging/femto.js";
import { maakRig } from "../onboarding/rig.js";
import { laadStem } from "../onboarding/stem.js";
import {
  zeg,
  zwijg,
  zetRig,
  zetMuziek,
  verteller,
} from "../onboarding/verteller.js";

const ONTWERP = SIZE.width / 1920;
const LOGO = { x: 960, y: 310, frames: [0, 1, 2, 1], fps: 10, zweven: 8 };
const PUNTJE = {
  grootte: 1.6,
  hallo: [560, 360],
  // tijdens "Hé, hallo daar!" vliegt hij dichter naar het scherm (groter)
  dichtbij: { plek: [250, 425], zoom: 2.2 },
  weg: [-90, 180],
  terug: 30000,
};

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
  return {
    speler: 1,
    png: doek.toDataURL(),
    midden: [158, 158],
    benen: "kort",
  };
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
    this.maakPuntje();
  }

  maakPuntje() {
    laadStem();
    this.puntjeVak = document.getElementById("startpuntje");
    this.rig = maakRig(this.puntjeVak, { grootte: PUNTJE.grootte });
    zetRig(this.rig);
    zetMuziek(null);
    this.puntjeStaat = "rond";
    this.puntjePlek = { x: SIZE.width / 2, y: 330 };
    this.puntjeZoom = 1;
    this.niemandSinds = null;
    this.kindTest = false;
    if (TEST) {
      this.input.keyboard.on(
        "keydown-K",
        () => (this.kindTest = !this.kindTest),
      );
    }
    this.events.once("shutdown", () => {
      zwijg();
      this.rig.weg();
      this.puntjeVak.classList.remove("zichtbaar");
    });
  }

  beweegPuntje(bezig) {
    const nu = performance.now();
    const kind = femto.speler !== null || this.kindTest;
    if (bezig && this.puntjeStaat !== "weg") {
      if (verteller.bezig) zwijg();
      this.puntjeStaat = "weg";
    }
    if (this.puntjeStaat === "rond" && kind) {
      this.puntjeStaat = "hallo";
      zeg("hallo").then((klaar) => {
        if (klaar && this.puntjeStaat === "hallo") this.puntjeStaat = "wacht";
      });
    }
    // wacht: blijft staan en wijst naar de iPad tot er getikt wordt (dan "weg", zie hierboven)
    const wachtOfWeg =
      this.puntjeStaat === "weg" || this.puntjeStaat === "wacht";
    if (wachtOfWeg && !kind && !bezig) {
      this.niemandSinds ??= nu;
      if (nu - this.niemandSinds > PUNTJE.terug) this.puntjeStaat = "rond";
    } else {
      this.niemandSinds = null;
    }

    const t = nu / 1000;
    let doel = {
      x: SIZE.width / 2 + Math.sin(t * 0.42) * 260,
      y: 330 + Math.sin(t * 0.97) * 12,
    };
    if (this.puntjeStaat === "wacht") {
      doel = { x: PUNTJE.hallo[0], y: PUNTJE.hallo[1] };
    }
    if (this.puntjeStaat === "hallo") {
      const [x, y] = PUNTJE.dichtbij.plek;
      doel = { x: x + Math.sin(t * 0.9) * 8, y: y + Math.sin(t * 1.7) * 4 };
    }
    if (this.puntjeStaat === "weg")
      doel = { x: PUNTJE.weg[0], y: PUNTJE.weg[1] };
    const snel = this.puntjeStaat === "rond" ? 0.04 : 0.06;
    this.puntjePlek.x += (doel.x - this.puntjePlek.x) * snel;
    this.puntjePlek.y += (doel.y - this.puntjePlek.y) * snel;
    const houding =
      { rond: "rust", wacht: "wijzen" }[this.puntjeStaat] ?? "zweven";
    if (!verteller.bezig) this.rig.houding(houding);
    const zoom = this.puntjeStaat === "hallo" ? PUNTJE.dichtbij.zoom : 1;
    this.puntjeZoom += (zoom - this.puntjeZoom) * snel;
    zetOpScherm(this, this.puntjeVak, this.puntjePlek.x, this.puntjePlek.y);
    this.puntjeVak.style.fontSize = `${parseFloat(this.puntjeVak.style.fontSize) * this.puntjeZoom}px`;
    this.puntjeVak.classList.toggle("zichtbaar", this.puntjePlek.x > -60);
  }

  beweegStartscherm(tekent) {
    const t = this.time.now / 1000;
    const frame = LOGO.frames[Math.floor(t * LOGO.fps) % LOGO.frames.length];
    this.logo.setTexture(`start-logo${frame}`);
    this.logo.y = (LOGO.y + Math.sin(t * 1.3) * LOGO.zweven) * ONTWERP;
    const staat = tekent ? "teken" : "tik";
    if (this.label.dataset.staat !== staat) this.label.dataset.staat = staat;
    // Het tik-symbool verschijnt pas nadat Puntje "Tik op de iPad" gezegd heeft.
    const toon = tekent || ["wacht", "weg"].includes(this.puntjeStaat);
    if (this.label.hidden === toon) this.label.hidden = !toon;
  }

  update() {
    if (this.laden) return;
    const klaar = ipads.tekeningen.size > 0 && ipads.tekenaars.size === 0;
    if (!klaar) this.klaarSinds = null;
    else this.klaarSinds ??= performance.now();

    this.beweegStartscherm(klaar || ipads.tekenaars.size > 0);
    this.beweegPuntje(klaar || ipads.tekenaars.size > 0);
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
