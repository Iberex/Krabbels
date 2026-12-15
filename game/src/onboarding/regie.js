// Wanneer Puntje wat zegt tijdens het spel (deel 2 tot 4 van het script).
// GameScene roept enkel deze functies op; de zinnen zelf staan in script.js.
import {
  zeg,
  zwijg,
  zetRig,
  zetMuziek,
  zetAntwoorder,
  verteller,
} from "./verteller.js";
import { brabbel, laadKrabbelStem, toonVoor } from "./krabbelstem.js";
import { ZINNEN, GROEPEN } from "./script.js";
import { LEVELS } from "../levels/levels.js";
import { zetWereldfase } from "../wereldfase.js";
import { femto } from "../beweging/femto.js";

const TUSSENDOOR_ELKE = 3;

export class Regie {
  constructor(scene) {
    this.scene = scene;
    this.gezegd = new Set();
    this.gelukt = 0;
    this.vorige = null;
    this.level = scene.level;
    this.klaar = {};
    zetRig(scene.puntje.rig);
    zetMuziek(scene.muziek);
    laadKrabbelStem();
    zetAntwoorder((antwoord) => this.antwoord(antwoord));
    scene.events.once("shutdown", () => {
      zetAntwoorder(null);
      zetMuziek(null);
      zwijg();
    });
  }

  // De Krabbel(s) antwoorden Puntje met gebrabbel, elk met een eigen stemhoogte; bij twee spelers net na elkaar.
  async antwoord({ tekst, stemming }) {
    const krabbels = this.scene.krabbels ?? [];
    await Promise.all(
      krabbels.map(async (krabbel, i) => {
        await new Promise((r) => setTimeout(r, i * 180));
        const stem = brabbel(tekst, {
          toon: toonVoor(krabbel.soort, krabbel.speler),
          stemming,
        });
        krabbel.puls = stem.puls;
        await stem.klaar;
        if (krabbel.puls === stem.puls) krabbel.puls = null;
      }),
    );
  }

  eenmaal(naam, na, bijZin) {
    if (this.gezegd.has(naam)) return this.klaar[naam] === true;
    this.gezegd.add(naam);
    zeg(naam, bijZin).then(() => {
      this.klaar[naam] = true;
      na?.();
    });
    return false;
  }

  // 2A: de aankomst. true = klaar, daarna volgt de vraag van wie de Krabbel is (handvraag.js).
  intro() {
    // Bij a2 begint Puntje over Krabbelland: dan gaat het tweede scherm aan.
    const bijZin = (id) => {
      if (id === "a2") zetWereldfase("krabbelland");
    };
    return this.eenmaal("aankomst", null, bijZin);
  }

  // 2A+, enkel als er iemand voor de camera staat: "Wacht, eerst teken ik jou erbij!".
  // true = klaar, het silhouet mag getekend worden.
  voorSilhouet() {
    const iemand = femto.spelers.some(Boolean);
    if (!iemand && !this.gezegd.has("silhouetVoor")) return true;
    return this.eenmaal("silhouetVoor");
  }

  // Na het silhouet: "Kijk, dat ben jij!", "Zwaai eens…", dan "Wil je er heen?".
  // Zonder silhouet (niemand in beeld) enkel "Wil je er heen?". true = klaar, op weg.
  naSilhouet(af) {
    if (this.gezegd.has("zonderSilhouet"))
      return this.klaar.zonderSilhouet === true;
    return this.eenmaal(af ? "silhouetNa" : "zonderSilhouet", () => zetWereldfase("zwart"));
  }

  update(obstakel, wacht) {
    const { scene } = this;
    if (this.vorige && this.vorige !== obstakel && this.vorige.klaar) {
      this.reageer(this.vorige);
    }
    this.vorige = obstakel ?? null;

    if (wacht && obstakel && !obstakel.klaar) {
      // De lange brug in het intro (twee spelers) is het eerste gat: zelfde uitleg.
      const eersteGat =
        obstakel.soort === "gat" || (obstakel.soort === "samenbrug" && obstakel.level < 1);
      const groep = eersteGat ? "eersteGat" : obstakel.soort;
      const bestaat = GROEPEN[groep];
      if (bestaat && !this.gezegd.has(groep) && !verteller.bezig) this.eenmaal(groep);
    }

    if (scene.level !== this.level) {
      this.level = scene.level;
      zetWereldfase("zwart");
      if (this.level === LEVELS.length - 1) zeg("t4");
      if (this.level === LEVELS.length) this.eenmaal("deur");
    }
  }

  reageer(obstakel) {
    const reactie = `r_${obstakel.soort}`;
    if (ZINNEN[reactie] && !this.gezegd.has(reactie)) {
      this.gezegd.add(reactie);
      zeg(reactie);
      return;
    }
    this.gelukt += 1;
    if (this.gelukt % TUSSENDOOR_ELKE === 0 && !verteller.bezig) {
      const lijst = ["t1", "t2", "t3"];
      zeg(lijst[Math.floor(Math.random() * lijst.length)]);
    }
  }

  gevallen() {
    if (!verteller.bezig) zeg("t_fout");
  }

  overgang() {
    const laatste = GROEPEN.overgang.at(-1);
    const klaar = this.eenmaal("overgang", null, (id) => {
      if (id === laatste) this.springMag = true;
    });
    return klaar || this.springMag === true;
  }

  overgangKlaar() {
    return this.klaar.overgang === true;
  }

  aftellen() {
    zeg("aftellen");
  }
}
