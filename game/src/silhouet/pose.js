export const maakPose = (waarden) => ({
  b: 0,
  n: 0,
  sR: 0,
  eR: 0,
  sL: 0,
  eL: 0,
  hR: 0,
  kR: 0,
  hL: 0,
  kL: 0,
  lift: 0,
  ...waarden,
});

export const STAND = maakPose({
  sR: -65,
  eR: -10,
  sL: 65,
  eL: 10,
  hR: 10,
  hL: -10,
});

const GRADEN = 180 / Math.PI;
const MAX_LEUN = 30;
const DODE_ZONE = 0.05;
const ZONE_ARMEN = 0.25;
const ZONE_BUK = 0.15;
const SPRING_KRACHT = 450;
const MAX_LIFT = 220;
const VOL_BUKKEN = 0.7;
const BUK_KRIMP = 0.18;
const BUK = { hR: 60, kR: -115, hL: -60, kL: 115 };
const NODIG = ["schouder", "elleboog", "pols", "heup", "knie", "enkel"];

const hoekVerschil = (a, b) => ((((a - b) % 360) + 540) % 360) - 180;
const begrens = (v, min, max) => Math.max(min, Math.min(max, v));
const armRechts = (a, b) => Math.atan2(-(b.y - a.y), b.x - a.x) * GRADEN;
const armLinks = (a, b) => Math.atan2(b.y - a.y, -(b.x - a.x)) * GRADEN;
const been = (a, b) => Math.atan2(b.x - a.x, b.y - a.y) * GRADEN;

function lichaamsKant(gewrichten, kant) {
  return Object.fromEntries(
    NODIG.map((naam) => {
      const [x, y] = gewrichten[`${naam}_${kant}`];
      return [naam, { x, y }];
    }),
  );
}

export function uitLichaam(gewrichten) {
  const compleet = NODIG.every(
    (naam) => gewrichten[`${naam}_links`] && gewrichten[`${naam}_rechts`],
  );
  if (!compleet) return null;

  const [links, rechts] = ["links", "rechts"]
    .map((kant) => lichaamsKant(gewrichten, kant))
    .sort((a, b) => a.schouder.x - b.schouder.x);
  const heup = {
    x: (links.heup.x + rechts.heup.x) / 2,
    y: (links.heup.y + rechts.heup.y) / 2,
  };
  const borst = {
    x: (links.schouder.x + rechts.schouder.x) / 2,
    y: (links.schouder.y + rechts.schouder.y) / 2,
  };
  const leun = -Math.atan2(borst.x - heup.x, heup.y - borst.y) * GRADEN;

  const sR = armRechts(rechts.schouder, rechts.elleboog);
  const sL = armLinks(links.schouder, links.elleboog);
  const hR = been(rechts.heup, rechts.knie);
  const hL = been(links.heup, links.knie);

  return maakPose({
    b: begrens(leun, -MAX_LEUN, MAX_LEUN),
    sR,
    eR: hoekVerschil(armRechts(rechts.elleboog, rechts.pols), sR),
    sL,
    eL: hoekVerschil(armLinks(links.elleboog, links.pols), sL),
    hR,
    kR: hoekVerschil(been(rechts.knie, rechts.enkel), hR),
    hL,
    kL: hoekVerschil(been(links.knie, links.enkel), hL),
  });
}

export function metHoogte(pose, hoogte, armenOmhoog) {
  const omhoog = Math.max(0, hoogte - (armenOmhoog ? ZONE_ARMEN : DODE_ZONE));
  const diep = begrens((-hoogte - ZONE_BUK) / VOL_BUKKEN, 0, 1);
  const gebukt = {
    ...pose,
    lift: Math.min(MAX_LIFT, omhoog * SPRING_KRACHT),
    stretch: -BUK_KRIMP * diep,
  };
  for (const [naam, doel] of Object.entries(BUK)) {
    gebukt[naam] = pose[naam] + hoekVerschil(doel, pose[naam]) * diep;
  }
  return gebukt;
}
