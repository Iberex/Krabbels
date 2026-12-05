export const GEBAAR = {
  armenWijd: 1.4,
  armenRecht: 55,
  ladderHoek: 50,
  bukIn: 0.45,
  bukUit: 0.38,
  bukTijd: 550,
  landTijd: 900,
  springIn: 0.14,
  springUit: 0.07,
  leerTijd: 1000,
  volgSnel: 0.04,
  volgTraag: 0.004,
  maxSprong: 900,
  maxBuk: 6000,
  stilMarge: 0.1,
  voordoenTijd: 4000,
  ballonTijd: 10000,
};

export const gebaren = {
  armen: null,
  ladder: false,
  bukt: false,
  springt: false,
  springAt: -Infinity,
  luchtAt: -Infinity,
  hoogte: 0,
  normaal: null,
  gezienSinds: 0,
  buktSinds: 0,
  laagSinds: null,
  anker: null,
  stilSinds: null,
};

const graden = (radialen) => (radialen * 180) / Math.PI;
const afstand = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function hoekTussen(u, v) {
  const cos = (u.x * v.x + u.y * v.y) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y) || 1);
  return graden(Math.acos(Math.max(-1, Math.min(1, cos))));
}

export function leesGebaren(speler, nu) {
  if (!speler) {
    Object.assign(gebaren, { armen: null, ladder: false, bukt: false, springt: false, normaal: null, laagSinds: null, anker: null, stilSinds: null });
    return;
  }

  const punt = (naam) => ({ x: speler.gewrichten[naam][0], y: speler.gewrichten[naam][1] });
  const hoofd = punt("hoofd");
  const schouderL = punt("schouder_links");
  const schouderR = punt("schouder_rechts");
  const polsL = punt("pols_links");
  const polsR = punt("pols_rechts");

  const breedte = Math.max(1, afstand(schouderL, schouderR));
  const schouders = (schouderL.y + schouderR.y) / 2;

  const gewrichten = Object.values(speler.gewrichten);
  const beweegt =
    gebaren.anker?.length !== gewrichten.length ||
    gewrichten.reduce(
      (som, [x, y], i) =>
        som + Math.hypot(x - gebaren.anker[i][0], y - gebaren.anker[i][1]),
      0,
    ) /
      gewrichten.length >
      GEBAAR.stilMarge * breedte;
  if (beweegt) {
    gebaren.anker = gewrichten;
    gebaren.stilSinds = nu;
  }

  if (gebaren.normaal === null) {
    gebaren.normaal = schouders;
    gebaren.gezienSinds = nu;
  }
  if (nu - gebaren.gezienSinds < GEBAAR.leerTijd) {
    gebaren.normaal += (schouders - gebaren.normaal) * 0.25;
  }
  gebaren.hoogte = (gebaren.normaal - schouders) / breedte;

  const laag =
    gebaren.hoogte < -GEBAAR.bukIn && nu - gebaren.luchtAt > GEBAAR.landTijd;
  gebaren.laagSinds = laag ? (gebaren.laagSinds ?? nu) : null;

  if (!gebaren.bukt && laag && nu - gebaren.laagSinds >= GEBAAR.bukTijd) {
    gebaren.bukt = true;
    gebaren.buktSinds = nu;
  } else if (gebaren.bukt && gebaren.hoogte > -GEBAAR.bukUit) {
    gebaren.bukt = false;
  }

  const armenOmhoog = polsL.y < hoofd.y && polsR.y < hoofd.y;
  if (!gebaren.springt && gebaren.hoogte > GEBAAR.springIn && !armenOmhoog) {
    gebaren.springt = true;
    gebaren.springAt = nu;
  } else if (gebaren.springt && gebaren.hoogte < GEBAAR.springUit) {
    gebaren.springt = false;
  }

  if (gebaren.springt) {
    gebaren.luchtAt = nu;
    gebaren.bukt = false;
    gebaren.laagSinds = null;
  }

  if (gebaren.springt && nu - gebaren.springAt > GEBAAR.maxSprong) {
    gebaren.springt = false;
    gebaren.normaal = schouders;
  }
  if (gebaren.bukt && nu - gebaren.buktSinds > GEBAAR.maxBuk) {
    gebaren.bukt = false;
    gebaren.normaal = schouders;
  }

  const gewoon = !gebaren.bukt && !gebaren.springt && Math.abs(gebaren.hoogte) < GEBAAR.springUit;
  if (!gebaren.bukt && gebaren.laagSinds === null) {
    const volg = gewoon ? GEBAAR.volgSnel : GEBAAR.volgTraag;
    gebaren.normaal += (schouders - gebaren.normaal) * volg;
  }

  gebaren.ladder = isLadder(hoofd, [schouderL, polsL], [schouderR, polsR]);
  gebaren.armen = gebaren.ladder ? null : armenHoek(breedte, [schouderL, polsL], [schouderR, polsR]);
}

function isLadder(hoofd, ...armen) {
  return armen.every(([schouder, pols]) => {
    const omhoog = schouder.y - pols.y;
    const hoek = graden(Math.atan2(omhoog, Math.abs(pols.x - schouder.x)));
    return pols.y < hoofd.y && hoek > GEBAAR.ladderHoek;
  });
}

function armenHoek(breedte, armA, armB) {
  const [links, rechts] = armA[1].x < armB[1].x ? [armA, armB] : [armB, armA];
  const [schouderL, polsL] = links;
  const [schouderR, polsR] = rechts;

  if (afstand(polsL, polsR) < GEBAAR.armenWijd * breedte) return null;

  const lijn = { x: polsR.x - polsL.x, y: polsR.y - polsL.y };
  const armR = { x: polsR.x - schouderR.x, y: polsR.y - schouderR.y };
  const armL = { x: polsL.x - schouderL.x, y: polsL.y - schouderL.y };
  if (hoekTussen(armR, lijn) > GEBAAR.armenRecht) return null;
  if (hoekTussen(armL, { x: -lijn.x, y: -lijn.y }) > GEBAAR.armenRecht) return null;

  return graden(Math.atan2(-lijn.y, lijn.x));
}
