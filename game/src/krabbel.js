import { RESOLUTION, KRABBEL_MAAT } from "./config.js";
import { BENEN, tekenBenen, EENHEID } from "../Ipad/src/benen.js";

export function maakKrabbel(scene, naam, tekening) {
  const lijf = scene.add.image(0, 0, `krabbel${naam}`);
  const soort = BENEN[tekening.benen] ? tekening.benen : "kort";
  const been = BENEN[soort];
  const [mx, my] = tekening.midden ?? [lijf.width / 2, lijf.height / 2];
  lijf.setOrigin(mx / lijf.width, my / lijf.height);

  const links = Math.min(-0.75, -mx / EENHEID);
  const rechts = Math.max(0.75, (lijf.width - mx) / EENHEID);
  const boven = Math.min(-1, -my / EENHEID);
  const onder = Math.max(1 + been.hoogte, (lijf.height - my) / EENHEID);
  const maat = Math.max(rechts - links, onder - boven);
  const passen = Math.max(0.75, Math.min(1, 3 / maat));
  const eenheid = (KRABBEL_MAAT * passen) / (2 + been.hoogte);

  const pixels = eenheid * RESOLUTION * 1.2;
  const sleutel = `benen${naam}`;
  if (scene.textures.exists(sleutel)) scene.textures.remove(sleutel);
  const doek = scene.textures.createCanvas(
    sleutel,
    Math.ceil(2.4 * pixels),
    Math.ceil((been.hoogte + 0.8) * pixels),
  );
  const benen = scene.add
    .image(0, 0, sleutel)
    .setOrigin(0.5, 1 - (0.15 * pixels) / doek.height)
    .setScale(1 / RESOLUTION);
  return { lijf, benen, doek, soort, eenheid, tempo: 1, verschuiving: 0 };
}

export function tekenKrabbel(krabbel, plek, seconden, loopt) {
  const { lijf, benen, doek, soort, eenheid } = krabbel;
  const been = BENEN[soort];
  const fase = loopt
    ? seconden * been.stappen * krabbel.tempo * Math.PI * 2 +
      krabbel.verschuiving
    : 0;
  const wip = loopt ? -Math.abs(Math.sin(fase)) * been.wip : 0;
  const rek = loopt ? 1 + Math.cos(fase * 2) * been.plet : 1;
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
  tekenBenen(ctx, soort, fase, loopt ? 1 : 0, wip);
  doek.refresh();
  benen.setPosition(plek.x, plek.y);

  lijf.setPosition(plek.x, plek.y + (-been.hoogte - 1 + wip) * ry);
  lijf.setScale(rx / EENHEID, ry / EENHEID);
}
