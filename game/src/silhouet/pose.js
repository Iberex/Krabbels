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
const ZONE_BUK = 0.25;
const SPRING_KRACHT = 450;
const MAX_LIFT = 220;
const VOL_BUKKEN = 0.7;
const BUK_KRIMP = 0.18;
const BUK = { hR: 60, kR: -115, hL: -60, kL: 115 };
// Hoe snel het silhouet de speler volgt (per seconde, exponentieel). 18 = na 55 ms
// tweederde van de weg, na 170 ms zo goed als daar. Hoger voelt directer maar
// laat het trillen van de camera meer zien.
const SNELHEID = 18;
const SNELHEID_SPRONG = 28;
const NA_SNELHEID = 13;
const NAZWAAI = 0.35;
const HOOFD_NAZWAAI = 0.3;
const MAX_HOOFD = 14;
const REK_PER_SNELHEID = 0.00008;
const MAX_REK = 0.08;
const MAX_HOOFD_KANTEL = 25;
const BUK_SNELHEID = 10;
const BEEN_SNELHEID = 14;
const BENEN = ["hR", "kR", "hL", "kL"];
const NODIG = ["schouder", "elleboog", "pols", "heup", "knie", "enkel"];

const hoekVerschil = (a, b) => ((((a - b) % 360) + 540) % 360) - 180;
const begrens = (v, min, max) => Math.max(min, Math.min(max, v));
const armRechts = (a, b) => Math.atan2(-(b.y - a.y), b.x - a.x) * GRADEN;
const armLinks = (a, b) => Math.atan2(b.y - a.y, -(b.x - a.x)) * GRADEN;
const been = (a, b) => Math.atan2(b.x - a.x, b.y - a.y) * GRADEN;
const kanteling = (onder, boven) =>
  -Math.atan2(boven.x - onder.x, onder.y - boven.y) * GRADEN;
const midden = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

function lichaamsKant(gewrichten, kant, onzeker) {
  const punten = Object.fromEntries(
    NODIG.map((naam) => {
      const [x, y] = gewrichten[`${naam}_${kant}`];
      return [naam, { x, y }];
    }),
  );
  const zeker = (...namen) =>
    namen.every((naam) => !onzeker.includes(`${naam}_${kant}`));
  return { ...punten, zeker };
}

function punt(gewrichten, naam) {
  const p = gewrichten[naam];
  return p ? { x: p[0], y: p[1] } : null;
}

export function uitLichaam(gewrichten, onzeker = []) {
  const compleet = NODIG.every(
    (naam) => gewrichten[`${naam}_links`] && gewrichten[`${naam}_rechts`],
  );
  if (!compleet) return null;

  const [links, rechts] = ["links", "rechts"]
    .map((kant) => lichaamsKant(gewrichten, kant, onzeker))
    .sort((a, b) => a.schouder.x - b.schouder.x);
  const goed = (naam) => !onzeker.includes(naam);
  const bekken = goed("bekken") ? punt(gewrichten, "bekken") : null;
  const nek = goed("nek") ? punt(gewrichten, "nek") : null;
  const hoofd = goed("hoofd") ? punt(gewrichten, "hoofd") : null;
  const leun = kanteling(
    bekken ?? midden(links.heup, rechts.heup),
    nek ?? midden(links.schouder, rechts.schouder),
  );

  const houding = { b: begrens(leun, -MAX_LEUN, MAX_LEUN) };
  if (nek && hoofd) {
    houding.n = begrens(
      hoekVerschil(kanteling(nek, hoofd), leun),
      -MAX_HOOFD_KANTEL,
      MAX_HOOFD_KANTEL,
    );
  }
  if (rechts.zeker("schouder", "elleboog")) {
    houding.sR = armRechts(rechts.schouder, rechts.elleboog);
    if (rechts.zeker("pols")) {
      houding.eR = hoekVerschil(
        armRechts(rechts.elleboog, rechts.pols),
        houding.sR,
      );
    }
  }
  if (links.zeker("schouder", "elleboog")) {
    houding.sL = armLinks(links.schouder, links.elleboog);
    if (links.zeker("pols")) {
      houding.eL = hoekVerschil(armLinks(links.elleboog, links.pols), houding.sL);
    }
  }
  if (rechts.zeker("heup", "knie")) {
    houding.hR = been(rechts.heup, rechts.knie);
    if (rechts.zeker("enkel")) {
      houding.kR = hoekVerschil(been(rechts.knie, rechts.enkel), houding.hR);
    }
  }
  if (links.zeker("heup", "knie")) {
    houding.hL = been(links.heup, links.knie);
    if (links.zeker("enkel")) {
      houding.kL = hoekVerschil(been(links.knie, links.enkel), houding.hL);
    }
  }
  return houding;
}

export function metHoogte(houding, hoogte, armenOmhoog, vrij) {
  const pose = { ...houding };
  const omhoog = Math.max(0, hoogte - (armenOmhoog ? ZONE_ARMEN : DODE_ZONE));
  if (!vrij || omhoog > 0) for (const naam of BENEN) pose[naam] = STAND[naam];
  const diep =
    vrij && omhoog === 0
      ? begrens((-hoogte - ZONE_BUK) / VOL_BUKKEN, 0, 1)
      : 0;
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

export function maakBeweging() {
  let nu = null;
  let na = null;
  let rek = 0;

  function volg(doel, dt) {
    const streef = { stretch: 0, ...doel };
    if (nu === null) {
      nu = { ...streef };
      na = { ...streef };
    }
    const vorigeLift = nu.lift;
    for (const k of Object.keys(streef)) {
      const lineair = k === "lift" || k === "stretch";
      const verschil = (a, b) => (lineair ? a - b : hoekVerschil(a, b));
      const snel =
        k === "lift"
          ? SNELHEID_SPRONG
          : k === "stretch"
            ? BUK_SNELHEID
            : BENEN.includes(k)
              ? BEEN_SNELHEID
              : SNELHEID;
      nu[k] += verschil(streef[k], nu[k]) * (1 - Math.exp(-dt * snel));
      na[k] += verschil(nu[k], na[k]) * (1 - Math.exp(-dt * NA_SNELHEID));
    }
    const vaart = Math.abs(nu.lift - vorigeLift) / Math.max(dt, 0.001);
    const doelRek = Math.min(MAX_REK, vaart * REK_PER_SNELHEID);
    rek += (doelRek - rek) * Math.min(1, dt * 12);
  }

  function pose() {
    return {
      ...nu,
      eR: na.eR + hoekVerschil(na.sR, nu.sR) * NAZWAAI,
      eL: na.eL + hoekVerschil(na.sL, nu.sL) * NAZWAAI,
      head: begrens((nu.lift - na.lift) * HOOFD_NAZWAAI, -MAX_HOOFD, MAX_HOOFD),
      stretch: nu.stretch + rek,
    };
  }

  function vergeet() {
    nu = null;
  }

  return { volg, pose, vergeet };
}
