import { LIJN_DUUR } from "./obstakels.js";
import { KNOOP_DUUR } from "./samenbrug.js";
import { SPELERS, SAMEN_KLEUR, INKT, alsGetal } from "../silhouet/spelers.js";

const DIEPTE = -3.2;
const GLOED = 30;
const GLOED_RUST = 0.3;
const GLOED_HOUDT = 0.75;
const STREEP = 7;
const SPOOK = 0.55;
const PLANK = 5;
const KNOOP_STRAAL = 7;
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
      const stuk = Math.min(rest, over);
      const t = stuk / rest;
      const c = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      if (aan) g.lineBetween(a.x, a.y, c.x, c.y);
      a = c;
      rest -= stuk;
      over -= stuk;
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
  constructor(scene, brug) {
    this.scene = scene;
    this.brug = brug;
    const [eerste, laatste] = [brug.delen[0], brug.delen.at(-1)];
    this.plank = {
      links: { x: eerste.rechts, y: eerste.naar - 2 },
      rechts: { x: laatste.links, y: laatste.van - 2 },
    };
    this.spook = scene.add.graphics().setDepth(DIEPTE - 0.1);
    this.gloed = scene.add.graphics().setDepth(DIEPTE);
    this.knoop = scene.add.graphics().setDepth(DIEPTE + 0.3);
    this.feest = scene.add.graphics().setDepth(2);
    this.vierStart = null;
    this.alleen = false;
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
    const g = this.spook;
    g.clear();
    this.brug.delen.forEach((deel) => {
      g.lineStyle(3, alsGetal(this.kleurVan(deel)), SPOOK);
      streepjes(g, deel.lijn.pad(1), STREEP);
    });
    g.lineStyle(3, alsGetal(SAMEN_KLEUR.kleur), SPOOK + 0.2);
    streepjes(g, [this.plank.links, this.plank.rechts], STREEP);
  }

  update() {
    const { brug } = this;
    this.gloed.clear();
    brug.delen.forEach((deel) => {
      const vol = deel.vast / LIJN_DUUR.gat;
      if (vol <= 0) return;
      const houdt = (this.alleen ? brug.houdt.some(Boolean) : brug.houdt[deel.speler]) && brug.fase !== "klaar";
      const kleur = alsGetal(this.kleurVan(deel));
      const dekking = houdt ? GLOED_HOUDT : GLOED_RUST;
      const pad = deel.lijn.pad(vol);
      this.gloed.lineStyle(GLOED, kleur, dekking);
      lijnDoor(this.gloed, pad);
      this.gloed.fillStyle(kleur, dekking);
      [pad[0], pad.at(-1)].forEach((p) => this.gloed.fillCircle(p.x, p.y, GLOED / 2));
    });
    this.tekenKnoop();
    if (this.vierStart !== null) this.tekenFeest();
  }

  tekenKnoop() {
    const g = this.knoop;
    const { links, rechts } = this.plank;
    const vol = this.brug.knoop / KNOOP_DUUR;
    const midden = { x: (links.x + rechts.x) / 2, y: (links.y + rechts.y) / 2 };
    const tot = (van, t) => ({
      x: van.x + (midden.x - van.x) * t,
      y: van.y + (midden.y - van.y) * t,
    });
    g.clear();
    if (vol <= 0) return;
    const klaar = this.brug.fase === "klaar";
    [
      [links, SPELERS[0].kleur],
      [rechts, SPELERS[1].kleur],
    ].forEach(([van, kleur]) => {
      const eind = tot(van, vol);
      g.lineStyle(PLANK + 4, alsGetal(INKT)).lineBetween(van.x, van.y, eind.x, eind.y);
      g.lineStyle(PLANK, alsGetal(klaar ? SAMEN_KLEUR.kleur : kleur)).lineBetween(van.x, van.y, eind.x, eind.y);
    });
    if (vol >= 1) {
      g.fillStyle(alsGetal(SAMEN_KLEUR.kleur)).fillCircle(midden.x, midden.y, KNOOP_STRAAL);
      g.lineStyle(2, alsGetal(INKT)).strokeCircle(midden.x, midden.y, KNOOP_STRAAL);
    }
  }

  vier() {
    this.vierStart = this.scene.time.now;
    this.spook.clear();
    const punten = [
      ...this.brug.delen[0].lijn.pad(1, 12),
      this.plank.links,
      this.plank.rechts,
      ...this.brug.delen.at(-1).lijn.pad(1, 12),
    ];
    this.vonken = Array.from({ length: VONKEN }, (_, i) => {
      const p = punten[Math.floor((i / VONKEN) * punten.length)];
      const hoek = -Math.PI / 2 + (Math.random() - 0.5) * 2;
      const snel = 60 + Math.random() * 80;
      return { ...p, vx: Math.cos(hoek) * snel, vy: Math.sin(hoek) * snel, kleur: [SPELERS[0].kleur, SPELERS[1].kleur, SAMEN_KLEUR.kleur][i % 3] };
    });
    this.feestPad = punten;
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
      g.fillStyle(alsGetal(v.kleur), 1 - t).fillCircle(x, y, 4 * (1 - t) + 1);
      g.lineStyle(1.5, alsGetal(INKT), 1 - t).strokeCircle(x, y, 4 * (1 - t) + 1);
    });
  }
}
