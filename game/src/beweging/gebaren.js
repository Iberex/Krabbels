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
  voordoenTijd: 3000,
  ballonTijd: 6000,
};

export function maakGebaren() {
  return {
    armen: null,
    ladder: false,
    hand: false,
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
}

export const gebaren = [maakGebaren(), maakGebaren()];

const graden = (radialen) => (radialen * 180) / Math.PI;
const afstand = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function hoekTussen(u, v) {
  const cos = (u.x * v.x + u.y * v.y) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y) || 1);
  return graden(Math.acos(Math.max(-1, Math.min(1, cos))));
}

export function leesGebaren(staat, speler, nu) {
  if (!speler) {
    Object.assign(staat, { armen: null, ladder: false, hand: false, bukt: false, springt: false, normaal: null, laagSinds: null, anker: null, stilSinds: null });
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
    staat.anker?.length !== gewrichten.length ||
    gewrichten.reduce(
      (som, [x, y], i) =>
        som + Math.hypot(x - staat.anker[i][0], y - staat.anker[i][1]),
      0,
    ) /
      gewrichten.length >
      GEBAAR.stilMarge * breedte;
  if (beweegt) {
    staat.anker = gewrichten;
    staat.stilSinds = nu;
  }

  if (staat.normaal === null) {
    staat.normaal = schouders;
    staat.gezienSinds = nu;
  }
  if (nu - staat.gezienSinds < GEBAAR.leerTijd) {
    staat.normaal += (schouders - staat.normaal) * 0.25;
  }
  staat.hoogte = (staat.normaal - schouders) / breedte;

  const laag =
    staat.hoogte < -GEBAAR.bukIn && nu - staat.luchtAt > GEBAAR.landTijd;
  staat.laagSinds = laag ? (staat.laagSinds ?? nu) : null;

  if (!staat.bukt && laag && nu - staat.laagSinds >= GEBAAR.bukTijd) {
    staat.bukt = true;
    staat.buktSinds = nu;
  } else if (staat.bukt && staat.hoogte > -GEBAAR.bukUit) {
    staat.bukt = false;
  }

  const armenOmhoog = polsL.y < hoofd.y && polsR.y < hoofd.y;
  if (!staat.springt && staat.hoogte > GEBAAR.springIn && !armenOmhoog) {
    staat.springt = true;
    staat.springAt = nu;
  } else if (staat.springt && staat.hoogte < GEBAAR.springUit) {
    staat.springt = false;
  }

  if (staat.springt) {
    staat.luchtAt = nu;
    staat.bukt = false;
    staat.laagSinds = null;
  }

  if (staat.springt && nu - staat.springAt > GEBAAR.maxSprong) {
    staat.springt = false;
    staat.normaal = schouders;
  }
  if (staat.bukt && nu - staat.buktSinds > GEBAAR.maxBuk) {
    staat.bukt = false;
    staat.normaal = schouders;
  }

  const gewoon = !staat.bukt && !staat.springt && Math.abs(staat.hoogte) < GEBAAR.springUit;
  if (!staat.bukt && staat.laagSinds === null) {
    const volg = gewoon ? GEBAAR.volgSnel : GEBAAR.volgTraag;
    staat.normaal += (schouders - staat.normaal) * volg;
  }

  staat.hand = polsL.y < hoofd.y || polsR.y < hoofd.y;
  staat.ladder = isLadder(hoofd, [schouderL, polsL], [schouderR, polsR]);
  staat.armen = staat.ladder ? null : armenHoek(breedte, [schouderL, polsL], [schouderR, polsR]);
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
