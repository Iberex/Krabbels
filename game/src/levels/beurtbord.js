import { RESOLUTION } from "../config.js";
import { figuurKlaar, tekenFiguur } from "../silhouet/figuur.js";
import { STAND } from "../silhouet/pose.js";
import {
  SPELERS,
  SAMEN_KLEUR,
  INKT,
  PAPIER,
  spelerVan,
  alsGetal,
} from "../silhouet/spelers.js";
import {
  voordoenPose,
  voordoenWoord,
  wieIsAanDeBeurt,
  moetSamen,
  isAlleen,
  meng,
} from "../silhouet/voordoen.js";

const LETTER = "Schabo, sans-serif";
const BREED = 150;
const HOOG = 112;
const BAND = 24;
const BOCHT = 10;
const RAND = 3;
const BORD_Y = 104;
const BORD_LINKS = 60;
const BORD_MARGE = 82;
const DIEPTE = 3;
const MERK_DIEPTE = 0.5;
const MERK_STRAAL = 10;
const FIGUUR = { breed: 72, hoog: 70, voet: 67, schaal: 0.092 };
const POSE_DUUR = 1200;
const BEELDEN_PER_SECONDE = 15;
const KLAAR_WACHT = 700;
const VERVAAG = 600;
const POP = 260;
const PUNT_STREEP = 5;

function tekst(scene, x, y, inhoud, grootte, kleur = INKT) {
  return scene.add
    .text(x, y, inhoud, {
      fontFamily: LETTER,
      fontSize: `${grootte}px`,
      color: kleur,
      align: "center",
      lineSpacing: -4,
    })
    .setOrigin(0.5)
    .setResolution(RESOLUTION * 2);
}

function vinkje(g, x, y, grootte, kleur) {
  g.fillStyle(alsGetal(PAPIER)).fillCircle(x, y, grootte);
  g.lineStyle(2, alsGetal(INKT)).strokeCircle(x, y, grootte);
  g.lineStyle(3, alsGetal(kleur));
  g.beginPath();
  g.moveTo(x - grootte * 0.5, y);
  g.lineTo(x - grootte * 0.1, y + grootte * 0.45);
  g.lineTo(x + grootte * 0.55, y - grootte * 0.45);
  g.strokePath();
}

class Figuurtje {
  constructor(scene, sleutel) {
    this.schaal = RESOLUTION * 1.5;
    if (scene.textures.exists(sleutel)) scene.textures.remove(sleutel);
    this.doek = scene.textures.createCanvas(
      sleutel,
      Math.ceil(FIGUUR.breed * this.schaal),
      Math.ceil(FIGUUR.hoog * this.schaal),
    );
    this.beeld = scene.add.image(0, 0, sleutel).setScale(1 / this.schaal);
  }

  teken(pose, kleur) {
    if (!figuurKlaar()) return;
    const ctx = this.doek.getContext();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.doek.width, this.doek.height);
    ctx.setTransform(this.schaal, 0, 0, this.schaal, 0, 0);
    tekenFiguur(ctx, pose, FIGUUR.breed / 2, FIGUUR.voet, FIGUUR.schaal, kleur);
    this.doek.refresh();
  }
}

export class Beurtbord {
  constructor(scene) {
    this.scene = scene;
    this.merken = [];
    this.inhoud = null;
    this.stap = null;

    this.bord = scene.add.container(0, 0).setDepth(DIEPTE).setVisible(false);
    this.achter = scene.add.graphics();
    this.kop = tekst(scene, 0, -HOOG / 2 + BAND / 2 + 1, "", 16);
    this.woord = tekst(scene, 30, 2, "", 21);
    this.onder = tekst(scene, 0, HOOG / 2 - 13, "", 15);
    this.figuren = [0, 1].map((s) => new Figuurtje(scene, `beurtbord_${s}`));
    this.vinkjes = scene.add.graphics();
    this.bord.add([
      this.achter,
      ...this.figuren.map((f) => f.beeld),
      this.vinkjes,
      this.kop,
      this.woord,
      this.onder,
    ]);
    this.wijzer = scene.add.graphics().setDepth(DIEPTE - 0.1);

    document.fonts
      ?.load(`16px ${LETTER}`)
      .then(() => [this.kop, this.woord, this.onder].forEach((t) => t.updateText()))
      .catch(() => {});
  }

  voegToe(obstakel) {
    const alleen = isAlleen(obstakel);
    const plekken =
      obstakel.soort === "samenbrug"
        ? [
            ...obstakel.brug.delen.map((deel) => ({
              ...deel.merk,
              wie: [alleen ? null : deel.speler],
              deel,
            })),
            ...(alleen ? [] : [{ ...obstakel.merk, wie: [0, 1] }]),
          ]
        : [{ ...obstakel.merk, wie: alleen ? [null] : wieIsAanDeBeurt(obstakel) }];
    plekken.forEach((plek) => this.merken.push(this.maakMerk(obstakel, plek)));
  }

  maakMerk(obstakel, { x, y, wie, deel }) {
    const g = this.scene.add.graphics();
    const samen = wie.length > 1;
    const kleur = samen ? SAMEN_KLEUR.kleur : spelerVan(wie[0]).kleur;
    g.fillStyle(alsGetal(kleur)).fillCircle(0, 0, MERK_STRAAL);
    g.lineStyle(2, alsGetal(INKT)).strokeCircle(0, 0, MERK_STRAAL);
    const label = samen ? "1+2" : wie[0] === null ? "" : spelerVan(wie[0]).nummer;
    const nummer = tekst(this.scene, 0, 1, label, samen ? 11 : 15);
    const merk = this.scene.add.container(x, y, [g, nummer]).setDepth(MERK_DIEPTE);
    const klaar = () => (deel ? deel.klaar : obstakel.klaar);
    return { merk, g, obstakel, klaar, wie, gezien: false, kleur };
  }

  markeerKlaar(m) {
    m.gezien = true;
    m.merk.list[1].setText("");
    vinkje(m.g, 0, 0, MERK_STRAAL, m.kleur);
    this.scene.tweens.add({ targets: m.merk, scale: 1.5, duration: 180, yoyo: true });
    this.scene.tweens.add({
      targets: m.merk,
      alpha: 0,
      delay: KLAAR_WACHT,
      duration: VERVAAG,
    });
  }

  werkMerkenBij(actief) {
    const puls = 1 + 0.15 * Math.sin(this.scene.time.now / 160);
    this.merken.forEach((m) => {
      if (m.klaar() && !m.gezien) this.markeerKlaar(m);
      if (m.gezien) return;
      const aanDeBeurt =
        m.obstakel === actief &&
        (m.wie.length > 1 ? moetSamen(actief) : wieIsAanDeBeurt(actief).includes(m.wie[0] ?? 0));
      m.merk.setScale(aanDeBeurt ? puls : 1);
    });
  }

  verberg() {
    this.bord.setVisible(false);
    this.wijzer.clear();
    this.inhoud = null;
  }

  update(obstakel, { dichtbij, inBeeld, houdt }) {
    this.werkMerkenBij(obstakel);
    if (!obstakel || !dichtbij || obstakel.klaar) return this.verberg();

    const wie = wieIsAanDeBeurt(obstakel);
    const samen = moetSamen(obstakel) && wie.length > 1;
    const alleen = isAlleen(obstakel);
    const sleutel = `${this.merken.indexOf(this.merkVan(obstakel))}-${samen}-${wie.join()}`;
    if (sleutel !== this.inhoud) this.wissel(sleutel, obstakel, samen, alleen, wie);

    this.tekenFiguren(obstakel, samen, alleen, wie, inBeeld);
    this.tekenVinkjes(samen, wie, houdt);
    this.tekenWijzer(obstakel);
  }

  merkVan(obstakel) {
    return this.merken.find((m) => m.obstakel === obstakel && !m.gezien);
  }

  plaats(obstakel) {
    const pagina = Math.floor(obstakel.links / 800) * 800;
    const doel = obstakel.merk.x - (obstakel.soort === "samenbrug" ? 0 : BORD_LINKS);
    const x = Math.min(pagina + 800 - BORD_MARGE, Math.max(pagina + BORD_MARGE, doel));
    return { x, y: BORD_Y };
  }

  wissel(sleutel, obstakel, samen, alleen, wie) {
    this.inhoud = sleutel;
    const speler = spelerVan(wie[0]);
    const band = samen ? SAMEN_KLEUR.kleur : speler.kleur;
    const kop = samen
      ? "SAMEN! SPELER 1 + 2"
      : alleen
        ? "JOUW BEURT"
        : `${speler.naam} – JOUW BEURT`;

    this.achter.clear();
    this.achter.fillStyle(alsGetal(PAPIER)).fillRoundedRect(-BREED / 2, -HOOG / 2, BREED, HOOG, BOCHT);
    this.achter
      .fillStyle(alsGetal(band))
      .fillRoundedRect(-BREED / 2, -HOOG / 2, BREED, BAND, { tl: BOCHT, tr: BOCHT, bl: 0, br: 0 });
    this.achter
      .lineStyle(RAND, alsGetal(INKT))
      .strokeRoundedRect(-BREED / 2, -HOOG / 2, BREED, HOOG, BOCHT)
      .lineBetween(-BREED / 2, -HOOG / 2 + BAND, BREED / 2, -HOOG / 2 + BAND);

    this.kop.setText(kop);
    this.woord.setVisible(!samen).setText(voordoenWoord(obstakel, wie[0]).replace(" ", "\n"));
    this.onder.setVisible(samen).setText("HOUD SAMEN VAST!");

    const { x, y } = this.plaats(obstakel);
    this.bord.setPosition(x, y).setVisible(true).setScale(0.8);
    this.scene.tweens.killTweensOf(this.bord);
    this.scene.tweens.add({ targets: this.bord, scale: 1, duration: POP, ease: "Back.easeOut" });
  }

  tekenFiguren(obstakel, samen, alleen, wie, inBeeld) {
    const stap = Math.floor((this.scene.time.now / 1000) * BEELDEN_PER_SECONDE);
    const zichtbaar = samen ? [0, 1] : [alleen ? 0 : wie[0]];
    this.figuren.forEach((figuur, s) => {
      const toon = zichtbaar.includes(s);
      figuur.beeld.setVisible(toon);
      if (!toon) return;
      figuur.beeld.setPosition(samen ? (s === 0 ? -36 : 36) : -40, samen ? 2 : 10);
      const weg = !alleen && inBeeld[s] === false;
      figuur.beeld.setAlpha(weg ? 0.3 : 1);
      if (stap === this.stap) return;
      const tijd = this.scene.time.now / POSE_DUUR;
      const deel = Math.min(1, 1.6 * ((1 - Math.cos(tijd * Math.PI * 2)) / 2));
      const kleur = alleen ? SPELERS[0].kleur : SPELERS[s].kleur;
      figuur.teken(meng(STAND, voordoenPose(obstakel, s), deel), kleur);
    });
    this.stap = stap;
    const weg = alleen ? undefined : wie.find((s) => inBeeld[s] === false);
    if (weg !== undefined && !samen) this.woord.setText("KOM IN\nBEELD!");
    else if (!samen) this.woord.setText(voordoenWoord(obstakel, wie[0]).replace(" ", "\n"));
    if (samen) {
      this.onder.setText(weg !== undefined ? `${SPELERS[weg].naam}: KOM IN BEELD!` : "HOUD SAMEN VAST!");
    }
  }

  tekenVinkjes(samen, wie, houdt) {
    this.vinkjes.clear();
    if (!samen) return;
    wie.forEach((s) => {
      if (houdt[s]) vinkje(this.vinkjes, s === 0 ? -14 : 58, -14, 8, SPELERS[s].kleur);
    });
  }

  tekenWijzer(obstakel) {
    const merk = this.merkVan(obstakel);
    this.wijzer.clear();
    if (!merk) return;
    const van = { x: this.bord.x, y: this.bord.y + HOOG / 2 };
    const naar = { x: merk.merk.x, y: merk.merk.y - MERK_STRAAL - 2 };
    const lengte = Math.hypot(naar.x - van.x, naar.y - van.y);
    if (lengte < PUNT_STREEP * 2) return;
    this.wijzer.lineStyle(2, alsGetal(INKT), 0.6);
    const stukken = Math.floor(lengte / PUNT_STREEP);
    for (let i = 0; i < stukken; i += 2) {
      const a = i / stukken;
      const b = Math.min(1, (i + 1) / stukken);
      this.wijzer.lineBetween(
        van.x + (naar.x - van.x) * a,
        van.y + (naar.y - van.y) * a,
        van.x + (naar.x - van.x) * b,
        van.y + (naar.y - van.y) * b,
      );
    }
  }
}
