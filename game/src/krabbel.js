import { RESOLUTION, KRABBEL_MAAT } from "./config.js";
import { BENEN, tekenBenen, EENHEID } from "../Ipad/src/benen.js";

const KOOK = 0.12;

export function maakKrabbel(scene, naam, tekening) {
  const sleutel = `krabbel${naam}`;
  const lijf = scene.add.image(0, 0, sleutel);
  const beelden = tekening.beelden > 1 ? tekening.beelden : 1;
  if (beelden > 1) {
    const textuur = scene.textures.get(sleutel);
    const { width, height } = textuur.getSourceImage();
    const w = width / beelden;
    for (let i = 0; i < beelden; i++) {
      if (!textuur.has(`b${i}`)) textuur.add(`b${i}`, 0, i * w, 0, w, height);
    }
    lijf.setFrame("b0");
  }
  const soort = BENEN[tekening.benen] ? tekening.benen : "kort";
  const been = BENEN[soort];
  const [mx, my] = tekening.midden ?? [lijf.width / 2, lijf.height / 2];
  lijf.setOrigin(mx / lijf.width, my / lijf.height);

  const rand = tekening.rand ?? 0;
  const links = Math.min(-0.75, (rand - mx) / EENHEID);
  const rechts = Math.max(0.75, (lijf.width - rand - mx) / EENHEID);
  const boven = Math.min(-1, (rand - my) / EENHEID);
  const onder = Math.max(1 + been.hoogte, (lijf.height - rand - my) / EENHEID);
  const maat = Math.max(rechts - links, onder - boven);
  const passen = Math.max(0.75, Math.min(1, 3 / maat));
  const eenheid = (KRABBEL_MAAT * passen) / (2 + been.hoogte);

  const pixels = eenheid * RESOLUTION * 1.2;
  const benenSleutel = `benen${naam}`;
  if (scene.textures.exists(benenSleutel)) scene.textures.remove(benenSleutel);
  const doek = scene.textures.createCanvas(
    benenSleutel,
    Math.ceil(2.4 * pixels),
    Math.ceil((been.hoogte + 0.8) * pixels),
  );
  const benen = scene.add
    .image(0, 0, benenSleutel)
    .setOrigin(0.5, 1 - (0.15 * pixels) / doek.height)
    .setScale(1 / RESOLUTION);
  // puls: als de Krabbel brabbelt, een functie die 0..1 geeft op het ritme van zijn lettergrepen (zie krabbelstem.js)
  return {
    lijf,
    benen,
    doek,
    soort,
    eenheid,
    beelden,
    speler: naam,
    tempo: 1,
    verschuiving: 0,
    puls: null,
  };
}

export function tekenKrabbel(krabbel, plek, seconden, loopt) {
  const { lijf, benen, doek, soort, eenheid, beelden } = krabbel;
  if (beelden > 1) {
    lijf.setFrame(`b${Math.floor(seconden / KOOK) % beelden}`, false, false);
  }
  const been = BENEN[soort];
  const fase = loopt
    ? seconden * been.stappen * krabbel.tempo * Math.PI * 2 +
      krabbel.verschuiving
    : 0;
  // praten: bij elke lettergreep rekt hij zich een beetje uit en komt hij even omhoog
  const praat = krabbel.puls?.() ?? 0;
  const wip = (loopt ? -Math.abs(Math.sin(fase)) * been.wip : 0) - praat * 0.18;
  const rek = (loopt ? 1 + Math.cos(fase * 2) * been.plet : 1) + praat * 0.14;
  const rx = eenheid * (2 - rek);
  const ry = eenheid * rek * (plek.crouch ? 0.65 : 1);

  const ctx = doek.getContext();
  const voetY = doek.height * (1 - benen.originY);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, doek.width, doek.height);
  ctx.setTransform(
    rx * RESOLUTION,
    0,
    0,
    ry * RESOLUTION,
    doek.width / 2,
    doek.height - voetY,
  );
  ctx.translate(0, -been.hoogte);
  tekenBenen(ctx, soort, fase, loopt ? 1 : 0, wip, "#24367e");
  doek.refresh();
  benen.setPosition(plek.x, plek.y);

  lijf.setPosition(plek.x, plek.y + (-been.hoogte - 1 + wip) * ry);
  lijf.setScale(rx / EENHEID, ry / EENHEID);
}
