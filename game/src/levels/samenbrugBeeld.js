import { stuk, vol } from "./samenbrug.js";
import { SPELERS, SAMEN_KLEUR, INKT, alsGetal } from "../silhouet/spelers.js";

const DIEPTE = -3.2;
const GLOED = 30;
const GLOED_RUST = 0.3;
const GLOED_HOUDT = 0.75;
const STREEP = 7;
const SPOOK = 0.55;
const VONKEN = 18;
const VIER_DUUR = 1400;

function streepjes(g, punten, lengte) {
  let aan = true;
  let over = lengte;
  for (let i = 1; i < punten.length; i++) {
    let a = punten[i - 1];
    const b = punten[i];
    let rest = Math.hypot(b.x - a.x, b.y - a.y);
    while (rest > 0) {
      const deel = Math.min(rest, over);
      const t = deel / rest;
      const c = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      if (aan) g.lineBetween(a.x, a.y, c.x, c.y);
      a = c;
      rest -= deel;
      over -= deel;
      if (over <= 0) {
        aan = !aan;
        over = lengte;
      }
    }
  }
}

function lijnDoor(g, punten) {
  if (punten.length < 2) return;
  g.beginPath();
  g.moveTo(punten[0].x, punten[0].y);
  punten.slice(1).forEach((p) => g.lineTo(p.x, p.y));
  g.strokePath();
}

export class SamenbrugBeeld {
  constructor(scene, brug, lijn) {
    this.scene = scene;
    this.brug = brug;
    this.lijn = lijn;
    this.alleen = false;
    this.spook = scene.add.graphics().setDepth(DIEPTE - 0.1);
    this.gloed = scene.add.graphics().setDepth(DIEPTE);
    this.feest = scene.add.graphics().setDepth(2);
    this.vierStart = null;
    this.tekenSpook();
  }

  zetAlleen(alleen) {
    this.alleen = alleen;
    this.tekenSpook();
  }

  kleurVan(deel) {
    return SPELERS[this.alleen ? 0 : deel.speler].kleur;
  }

  tekenSpook() {
    this.spook.clear();
    this.brug.delen.forEach((deel) => {
      this.spook.lineStyle(3, alsGetal(this.kleurVan(deel)), SPOOK);
      streepjes(this.spook, this.lijn.padTussen(deel.van, deel.tot, 24), STREEP);
    });
  }

  houdt(deel) {
    const { houdt } = this.brug;
    return this.alleen ? houdt.some(Boolean) : houdt[deel.speler];
  }

  update() {
    this.gloed.clear();
    if (this.brug.fase !== "klaar") {
      this.brug.delen.forEach((deel) => {
        if (vol(deel) <= 0) return;
        const kleur = alsGetal(this.kleurVan(deel));
        const dekking = this.houdt(deel) ? GLOED_HOUDT : GLOED_RUST;
        const pad = this.lijn.padTussen(...stuk(deel), 20);
        this.gloed.lineStyle(GLOED, kleur, dekking);
        lijnDoor(this.gloed, pad);
        this.gloed.fillStyle(kleur, dekking);
        [pad[0], pad.at(-1)].forEach((p) => this.gloed.fillCircle(p.x, p.y, GLOED / 2));
      });
    }
    if (this.vierStart !== null) this.tekenFeest();
  }

  vier() {
    this.vierStart = this.scene.time.now;
    this.spook.clear();
    this.feestPad = this.lijn.padTussen(0, 1, 30);
    const kleuren = [SPELERS[0].kleur, SPELERS[1].kleur, SAMEN_KLEUR.kleur];
    this.vonken = Array.from({ length: VONKEN }, (_, i) => {
      const p = this.feestPad[Math.floor((i / VONKEN) * this.feestPad.length)];
      const hoek = -Math.PI / 2 + (Math.random() - 0.5) * 2;
      const snel = 60 + Math.random() * 80;
      return { ...p, vx: Math.cos(hoek) * snel, vy: Math.sin(hoek) * snel, kleur: kleuren[i % 3] };
    });
  }

  tekenFeest() {
    const t = (this.scene.time.now - this.vierStart) / VIER_DUUR;
    const g = this.feest;
    g.clear();
    if (t >= 1) {
      this.vierStart = null;
      return;
    }
    g.lineStyle(14, alsGetal(SAMEN_KLEUR.kleur), 0.6 * (1 - t));
    lijnDoor(g, this.feestPad);
    const s = t * (VIER_DUUR / 1000);
    this.vonken.forEach((v) => {
      const x = v.x + v.vx * s;
      const y = v.y + v.vy * s + 120 * s * s;
      const straal = 4 * (1 - t) + 1;
      g.fillStyle(alsGetal(v.kleur), 1 - t).fillCircle(x, y, straal);
      g.lineStyle(1.5, alsGetal(INKT), 1 - t).strokeCircle(x, y, straal);
    });
  }
}
