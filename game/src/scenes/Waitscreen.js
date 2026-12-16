import * as Phaser from "phaser";
import { ipads, stuur, launcher } from "../verbinding.js";
import { speelMuziek, demper } from "../muziek.js";
import { zetWereldfase } from "../wereldfase.js";
import { AFTELLEN, TEST, SIZE } from "../config.js";
import { maakLijn, boogHoogte } from "../levels/achtergrond.js";
import { laadSpelBestanden, laadWachtBestanden, naLaden } from "../laden.js";
import { maakPapier } from "../levels/papier.js";
import { maakKrabbel, tekenKrabbel } from "../krabbel.js";
import { knipUit, PAPIER_MARGE, BEELDEN } from "../../Ipad/src/papier.js";
import { volgScherm, zetOpScherm } from "../scherm.js";
import { femto } from "../beweging/femto.js";
import { maakRig } from "../onboarding/rig.js";
import { laadStem, zetSamen } from "../onboarding/stem.js";
import { meet, meetKlaar } from "../meten.js";
import { GROEPEN } from "../onboarding/script.js";
import { toonHud } from "../hud.js";
import {
  zeg,
  zwijg,
  zetRig,
  zetMuziek,
  verteller,
} from "../onboarding/verteller.js";

const PUNTJE = {
  grootte: 1.6,
  hallo: [265, 430],
  dichtbij: { plek: [250, 425], zoom: 2.2 },
  weg: [400, 640],
  terug: 30000,
  herinner: 15000,
  herinneringen: 4, // elke herinnering brengt ook de startpijl terug
  uitnodiging: 5000, // tikt niemand binnen 5 s nadat de startpijl verscheen, dan gaat hij weg (Ibe)
};
const SNEL = { rond: 0.04, weg: 0.14, anders: 0.07 };
const OPNIEUW_GELDIG = 5000; // ms na het eindscherm: wie dan in beeld staat, mag meteen opnieuw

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
  { x: 445, w: 375, top: 385 },
];
const BRUG = { links: 320, rechts: 445, duur: 1500, weg: 6000 };
const GAT = { van: GROND[0].top, naar: GROND[1].top };
const BOOG = boogHoogte(BRUG.links, BRUG.rechts, GAT);
const RAND = 40;
const SNELHEID = { min: 40, max: 70 };
const TEST_START = new URLSearchParams(location.search);
let naarEinde = TEST && TEST_START.has("einde");
const UITFADEN = 350;
const PAPIER_KLEUR = [244, 239, 230];

function maakTemplate(speler = 1) {
  const marge = PAPIER_MARGE;
  const doek = document.createElement("canvas");
  doek.width = 316 + 2 * marge;
  doek.height = 316 + 2 * marge;
  const ctx = doek.getContext("2d");
  ctx.translate(marge, marge);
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
    speler,
    png: knipUit(doek, {
      cirkel: { x: 158 + marge, y: 158 + marge, r: 150 },
    }).toDataURL(),
    midden: [158 + marge, 158 + marge],
    rand: marge,
    beelden: BEELDEN,
    benen: "kort",
  };
}

export class Waitscreen extends Phaser.Scene {
  constructor() {
    super("wait");
  }

  create() {
    launcher.scene = "wait";
    launcher.level = null;
    this.cameras.main.setBackgroundColor(GRIJS);
    // Na het eindscherm (Ibe): zacht invloeien, en wie blijft staan kan meteen opnieuw spelen.
    // Enkel voor wie er nu nog staat: een nieuwe groep die later komt, krijgt gewoon de hele begroeting.
    this.opnieuw = Boolean(this.scene.settings.data?.zacht);
    this.opnieuwTot = performance.now() + OPNIEUW_GELDIG;
    if (this.opnieuw) this.cameras.main.fadeIn(900, 244, 239, 230);
    volgScherm(this, () => SIZE.width / 2);
    this.krabbels = [];
    this.bewoners = null;
    this.brug = { deel: 0, nodig: false, leegSinds: 0 };
    this.brugLijn = null;
    this.vertrekt = false;
    meet("wachtscherm create");
    laadWachtBestanden(this);
    naLaden(this, () => {
      this.bouwWereld();
      this.events.once("postupdate", () => {
        meet("eerste beeld met wereld");
        this.laadRest();
      });
    });
    this.maakPuntje();
    ipads.tekeningen.clear();
    stuur({ type: "status", bezig: false });
    zetWereldfase("wachten");
    this.uitgenodigd = null;
    this.klaarSinds = null;
    this.laden = false;
    if (TEST) this.input.keyboard.once("keydown-S", () => this.start([]));
    if (TEST) this.input.keyboard.once("keydown-T", () => this.laadTemplate(2));
    if (naarEinde) {
      const aantal = Number(TEST_START.get("spelers") ?? 1);
      naLaden(this, () => this.laadTemplate(aantal));
    }
    if (TEST && TEST_START.has("start")) {
      this.startLevel = Number(TEST_START.get("start"));
      const aantal = Number(TEST_START.get("spelers") ?? 2);
      naLaden(this, () => this.laadTemplate(aantal));
    }
    document.getElementById("title").classList.remove("end");
    toonHud(false);
    document.body.classList.add("wacht");
    const knop = document.getElementById("template");
    knop.hidden = !TEST;
    knop.onclick = () => this.laadTemplate();
  }

  // De levels in de achtergrond laden; het wachtscherm staat er dan al.
  laadRest() {
    laadSpelBestanden(this);
    naLaden(this, () => {
      meet("alle spelbestanden geladen");
      meetKlaar();
    });
  }

  bouwWereld() {
    GEBOUWEN.forEach(({ x, y, w, h }) => {
      maakPapier(this, x, y, w, h).setDepth(-10).setTint(0xb0b0b0);
    });
    GROND.forEach(({ x, w, top }) => {
      maakPapier(this, x, top, w, SIZE.height - top + 20).setDepth(-5);
    });
    this.brugLijn = maakLijn(this, BRUG.links, BRUG.rechts, GAT);
  }

  maakPuntje() {
    laadStem(GROEPEN.hallo).then(() => meet("stem geladen"));
    this.label = document.getElementById("wachtlabel");
    this.puntjeVak = document.getElementById("startpuntje");
    this.rig = maakRig(this.puntjeVak, { grootte: PUNTJE.grootte });
    zetRig(this.rig);
    zetMuziek(demper);
    this.puntjeStaat = "rond";
    this.gezegdOp = 0;
    this.herinnerd = 0;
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
      this.label.hidden = true;
    });
  }

  beweegPuntje(bezig) {
    const nu = performance.now();
    const kind = femto.verbonden
      ? femto.spelers.some(Boolean) || this.kindTest
      : true;
    if (bezig && this.puntjeStaat !== "weg") {
      if (verteller.bezig) zwijg();
      this.puntjeStaat = "weg";
    }
    const aantal = femto.spelers.filter(Boolean).length;
    if (nu > this.opnieuwTot) this.opnieuw = false;
    if (this.puntjeStaat === "rond" && kind && this.opnieuw) {
      // Opnieuw spelen (net van het eindscherm): geen hele voorstelling, meteen de startpijl en "Tik op de iPad".
      this.opnieuw = false;
      this.puntjeStaat = "wacht";
      this.herinnerd = 0;
      zetSamen(aantal > 1);
      this.nodigOpnieuwUit();
    } else if (this.puntjeStaat === "rond" && kind) {
      this.puntjeStaat = "hallo";
      this.herinnerd = 0;
      zetSamen(aantal > 1);
      zeg("hallo").then((klaar) => {
        if (klaar && this.puntjeStaat === "hallo") this.puntjeStaat = "wacht";
        this.gezegdOp = performance.now();
        this.uitgenodigdOp = this.gezegdOp;
      });
    }
    // Pijl weg en toch nog iemand die wil spelen? Puntjes herinnering, of iemand nieuw in beeld, brengt hem terug.
    const nieuwIemand = aantal > (this.aantalGezien ?? 0);
    this.aantalGezien = aantal;
    const wacht = this.puntjeStaat === "wacht" && kind && !verteller.bezig;
    if (wacht && nieuwIemand && this.uitnodigingVerlopen()) {
      this.nodigOpnieuwUit();
    } else if (wacht && this.herinnerd < PUNTJE.herinneringen && nu - this.gezegdOp > PUNTJE.herinner) {
      this.herinnerd += 1;
      this.nodigOpnieuwUit();
    }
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
    const snel = SNEL[this.puntjeStaat] ?? SNEL.anders;
    this.puntjePlek.x += (doel.x - this.puntjePlek.x) * snel;
    this.puntjePlek.y += (doel.y - this.puntjePlek.y) * snel;
    const houding = this.uitnodigingVerlopen()
      ? "rust"
      : ({ rond: "rust", wacht: "wijzen" }[this.puntjeStaat] ?? "zweven");
    if (!verteller.bezig) this.rig.houding(houding);
    const zoom = this.puntjeStaat === "hallo" ? PUNTJE.dichtbij.zoom : 1;
    this.puntjeZoom += (zoom - this.puntjeZoom) * snel;
    zetOpScherm(this, this.puntjeVak, this.puntjePlek.x, this.puntjePlek.y);
    this.puntjeVak.style.fontSize = `${parseFloat(this.puntjeVak.style.fontSize) * this.puntjeZoom}px`;
    this.puntjeVak.classList.toggle(
      "zichtbaar",
      this.puntjePlek.x > -60 && this.puntjePlek.y < SIZE.height + 120,
    );
  }

  // De startpijl staat pas op de iPads als Puntje iemand ziet en uitgepraat is. Tekent er al iemand ("weg"),
  // dan blijft hij staan voor de tweede speler. Na een herverbinding sturen we hem opnieuw.
  // "Tik op de iPad": de startpijl staat er meteen, en nog PUNTJE.uitnodiging nadat Puntje uitgesproken is.
  nodigOpnieuwUit() {
    this.gezegdOp = performance.now();
    this.uitgenodigdOp = Infinity; // zolang hij praat blijft de pijl staan
    zeg("w5").then(() => {
      this.gezegdOp = performance.now();
      this.uitgenodigdOp = this.gezegdOp;
    });
  }

  // Tikt er PUNTJE.uitnodiging lang niemand, dan gaat de startpijl weg. Hij komt terug met Puntjes herinnering,
  // als er iemand nieuw in beeld komt, of als iedereen weg was en er opnieuw iemand komt.
  uitnodigingVerlopen() {
    return (
      this.puntjeStaat === "wacht" &&
      performance.now() - (this.uitgenodigdOp ?? Infinity) > PUNTJE.uitnodiging
    );
  }

  pijlAan() {
    return this.puntjeStaat === "weg" || (this.puntjeStaat === "wacht" && !this.uitnodigingVerlopen());
  }

  nodigUit() {
    if (!ipads.verbonden) {
      this.uitgenodigd = null;
      return;
    }
    const aan = this.pijlAan();
    if (this.uitgenodigd === aan) return;
    this.uitgenodigd = aan;
    stuur({ type: "uitnodiging", aan });
  }

  zetLabel(tekent) {
    const staat = tekent ? "teken" : "tik";
    if (this.label.dataset.staat !== staat) this.label.dataset.staat = staat;
    const toon = tekent || this.pijlAan();
    if (this.label.hidden === toon) this.label.hidden = !toon;
  }

  laadTemplate(aantal = 1) {
    if (this.laden) return;
    for (let speler = 1; speler <= aantal; speler++) {
      ipads.tekeningen.set(speler, maakTemplate(speler));
    }
    this.laadTekeningen();
  }

  update(time, delta) {
    if (ipads.bewoners !== this.bewoners) this.zetBewoners();
    const dt = delta / 1000;
    this.krabbels.forEach((krabbel) => {
      const loopt = this.beweeg(krabbel, dt);
      krabbel.benen.setFlipX(krabbel.richting < 0);
      tekenKrabbel(krabbel, krabbel, time / 1000, loopt);
    });
    this.tekenBrug(dt);

    if (this.laden) return;
    this.voerOpdrachtenUit();
    const klaar = ipads.tekeningen.size > 0 && ipads.tekenaars.size === 0;
    if (!klaar) this.klaarSinds = null;
    else this.klaarSinds ??= performance.now();

    const bezig = klaar || ipads.tekenaars.size > 0;
    speelMuziek(this, bezig ? "teken" : "begin");
    this.zetLabel(bezig);
    this.beweegPuntje(bezig);
    this.nodigUit();
    this.zetTitel(klaar);
    if (klaar && performance.now() - this.klaarSinds > AFTELLEN) {
      this.laadTekeningen();
    }
  }

  zetBewoners() {
    this.bewoners = ipads.bewoners;
    this.krabbels.forEach((krabbel) => {
      krabbel.lijf.destroy();
      krabbel.benen.destroy();
    });
    this.krabbels = [];
    this.bewoners.forEach((tekening, i) => {
      const naam = `wacht${i}`;
      const sleutel = `krabbel${naam}`;
      if (this.textures.exists(sleutel)) this.textures.remove(sleutel);
      this.textures.once(`addtexture-${sleutel}`, () => {
        const krabbel = maakKrabbel(this, naam, tekening);
        krabbel.lijf.setDepth(2);
        krabbel.benen.setDepth(2);
        krabbel.x = RAND + i * 250;
        krabbel.y = this.hoogteOp(krabbel.x);
        krabbel.richting = i % 2 ? -1 : 1;
        krabbel.snelheid = Phaser.Math.Between(SNELHEID.min, SNELHEID.max);
        krabbel.tempo = krabbel.snelheid / 140;
        krabbel.verschuiving = Math.random() * Math.PI * 2;
        this.krabbels.push(krabbel);
      });
      this.textures.addBase64(sleutel, tekening.png);
    });
  }

  hoogteOp(x) {
    const [links, rechts] = GROND;
    if (x <= BRUG.links) return links.top;
    if (x >= BRUG.rechts) return rechts.top;
    const deel = (x - BRUG.links) / (BRUG.rechts - BRUG.links);
    const vlak = Phaser.Math.Linear(links.top, rechts.top, deel);
    return vlak - BOOG * 4 * deel * (1 - deel);
  }

  beweeg(krabbel, dt) {
    const volgende = krabbel.x + krabbel.richting * krabbel.snelheid * dt;
    const inGat = volgende > BRUG.links && volgende < BRUG.rechts;
    if (inGat && this.brug.deel < 1) {
      this.brug.nodig = true;
      return false;
    }
    krabbel.x = volgende;
    if (krabbel.x < RAND || krabbel.x > SIZE.width - RAND) {
      krabbel.x = Phaser.Math.Clamp(krabbel.x, RAND, SIZE.width - RAND);
      krabbel.richting *= -1;
    }
    krabbel.y = this.hoogteOp(krabbel.x);
    return true;
  }

  tekenBrug(dt) {
    const brug = this.brug;
    if (brug.nodig) brug.deel = Math.min(1, brug.deel + (dt * 1000) / BRUG.duur);
    brug.nodig = false;
    const opBrug = this.krabbels.some(
      (krabbel) => krabbel.x > BRUG.links - 20 && krabbel.x < BRUG.rechts + 20,
    );
    if (opBrug || brug.deel < 1) brug.leegSinds = this.time.now;
    else if (this.time.now - brug.leegSinds > BRUG.weg) brug.deel = 0;

    if (this.brugLijn && brug.deel !== brug.getekend) {
      this.brugLijn.zet(brug.deel);
      brug.getekend = brug.deel;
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
        if (teLaden === 0) this.start(lijst, this.startLevel);
      });
      this.textures.addBase64(sleutel, tekening.png);
    });
  }

  start(lijst, level) {
    if (this.vertrekt) return;
    this.vertrekt = true;
    this.laden = true;
    zwijg();
    speelMuziek(this, null);
    document.getElementById("template").hidden = true;
    stuur({ type: "status", bezig: true });
    stuur({ type: "uitnodiging", aan: false });
    zetWereldfase("zwart");
    naLaden(this, () => {
      document.body.classList.remove("wacht");
      this.label.hidden = true;
      this.cameras.main.fadeOut(UITFADEN, ...PAPIER_KLEUR);
      this.cameras.main.once("camerafadeoutcomplete", () => {
        if (naarEinde) this.startEinde(lijst);
        else this.scene.start("game", { tekeningen: lijst, level });
      });
    });
  }

  // Eén keer per keer laden: na het einde komt het gewone wachtscherm.
  async startEinde(lijst) {
    naarEinde = false;
    const { laadDeur, testTijd } = await import("../einde/test.js");
    const beeld = await laadDeur();
    const tijd = testTijd();
    zetSamen(lijst.length > 1);
    stuur({ type: "wereld", tekeningen: lijst, tijd });
    this.scene.start("end", { tekeningen: lijst, beeld, tijd });
  }
}
