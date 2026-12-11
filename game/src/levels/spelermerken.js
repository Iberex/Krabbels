import { INKT, spelerVan, alsGetal } from "../silhouet/spelers.js";
import { wieIsAanDeBeurt, isAlleen } from "../silhouet/voordoen.js";

const DIEPTE = 0.5;
const STRAAL = 9;
const RAND = 2;
const NAAST = 12;
const PULS = 0.18;
const PULS_SNELHEID = 160;
const HOUDT = 1.3;
const WEG = 0.35;
const POP = 180;
const VERVAAG = 500;

function tekenVorm(g, speler) {
  const kleur = alsGetal(spelerVan(speler).kleur);
  g.fillStyle(kleur).lineStyle(RAND, alsGetal(INKT));
  if (speler === 1) {
    const zijde = STRAAL * 1.8;
    g.fillRoundedRect(-zijde / 2, -zijde / 2, zijde, zijde, 3);
    g.strokeRoundedRect(-zijde / 2, -zijde / 2, zijde, zijde, 3);
  } else {
    g.fillCircle(0, 0, STRAAL).strokeCircle(0, 0, STRAAL);
  }
}

export class Spelermerken {
  constructor(scene) {
    this.scene = scene;
    this.merken = [];
  }

  voegToe(obstakel) {
    const alleen = isAlleen(obstakel);
    if (obstakel.soort === "samenbrug") {
      obstakel.brug.delen.forEach((deel) =>
        this.maakMerk(obstakel, deel.merk, alleen ? null : deel.speler),
      );
      return;
    }
    const wie = alleen ? [null] : wieIsAanDeBeurt(obstakel);
    wie.forEach((speler, i) => {
      const dx = (i - (wie.length - 1) / 2) * 2 * NAAST;
      this.maakMerk(obstakel, { x: obstakel.merk.x + dx, y: obstakel.merk.y }, speler);
    });
  }

  maakMerk(obstakel, { x, y }, speler) {
    const vorm = this.scene.add.graphics().setPosition(x, y).setDepth(DIEPTE);
    tekenVorm(vorm, speler);
    this.merken.push({ vorm, obstakel, speler, weg: false });
  }

  verdwijn(merk) {
    merk.weg = true;
    this.scene.tweens.add({ targets: merk.vorm, scale: 1.6, duration: POP, yoyo: true });
    this.scene.tweens.add({ targets: merk.vorm, alpha: 0, delay: POP, duration: VERVAAG });
  }

  update(actief, { dichtbij, inBeeld, houdt }) {
    const puls = 1 + PULS * Math.sin(this.scene.time.now / PULS_SNELHEID);
    this.merken.forEach((merk) => {
      if (merk.weg) return;
      if (merk.obstakel.klaar) return this.verdwijn(merk);
      const s = merk.speler ?? 0;
      const bezig = merk.obstakel === actief && dichtbij;
      const moet = bezig && wieIsAanDeBeurt(actief).includes(s);
      const vast = bezig && actief.soort === "samenbrug" && houdt[s];
      merk.vorm.setScale(vast ? HOUDT : moet ? puls : 1);
      merk.vorm.setAlpha(moet && merk.speler !== null && inBeeld[s] === false ? WEG : 1);
    });
  }
}
